"use server";

import { createHash, randomBytes } from "node:crypto";
import { Keypair, StrKey } from "@stellar/stellar-sdk";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb, hasDatabase } from "@/db/client";
import { campaigns, contributions, disbursements, organizations, receiving_accounts } from "@/db/schema";
import { requireSession } from "@/lib/auth/current";
import { signToken, verifyToken } from "@/lib/auth/tokens";
import { COVER_BY_CATEGORY } from "@/lib/data/db";
import { parseAmount } from "@/lib/money";
import { generateRefCode } from "@/lib/refcode";
import { accountInfo, checkDisbursementTx, latestCursor, syncAccount, syncAllAccounts } from "@/lib/stellar/ledger";

/**
 * Organizer actions. Every one re-checks the session and that the record belongs to the organizer's
 * organization. FundTrail never receives or stores a private key: ownership is proven by a signature.
 */

type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

async function orgSession() {
  const s = await requireSession();
  if (!hasDatabase()) throw new Error("A database is required for this action.");
  return s;
}

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "campaign";

/* ---------- receiving account: live checks + ownership challenge ---------- */

const ownershipMessage = (publicKey: string, nonce: string) => `FundTrail ownership proof\nAccount: ${publicKey}\nNonce: ${nonce}`;

export async function checkAccountAction(publicKey: string): Promise<Result<{ exists: boolean; trustline: boolean; message: string; token: string }>> {
  const s = await orgSession();
  const pk = publicKey.trim().toUpperCase();
  if (!StrKey.isValidEd25519PublicKey(pk)) return { ok: false, error: "That isn't a valid Stellar public key." };
  const [taken] = await getDb().select({ org: receiving_accounts.org_id }).from(receiving_accounts).where(eq(receiving_accounts.public_key, pk));
  if (taken && taken.org !== s.o) return { ok: false, error: "This account is already registered by another organization." };
  const info = await accountInfo(pk);
  const nonce = randomBytes(12).toString("base64url");
  const token = signToken({ k: pk, o: s.o, n: nonce, x: Date.now() + 15 * 60 * 1000 });
  return { ok: true, exists: !!info?.exists, trustline: !!info?.trustline, message: ownershipMessage(pk, nonce), token };
}

/** Accepts a raw ed25519 signature of the message, or a SEP-53 wallet signature (Freighter "Sign message"). */
function signatureValid(publicKey: string, message: string, signatureB64: string): boolean {
  try {
    const sig = Buffer.from(signatureB64.trim(), "base64");
    if (sig.length !== 64) return false;
    const kp = Keypair.fromPublicKey(publicKey);
    const sep53 = createHash("sha256").update(Buffer.concat([Buffer.from("Stellar Signed Message:\n"), Buffer.from(message)])).digest();
    return kp.verify(Buffer.from(message), sig) || kp.verify(sep53, sig);
  } catch {
    return false;
  }
}

/* ---------- create a campaign ---------- */

const CampaignInput = z.object({
  id: z.uuid(),
  refCode: z.string().regex(/^FT-[0-9A-HJKMNP-TV-Z]{8}$/),
  title: z.string().trim().min(3).max(120),
  purpose: z.string().trim().min(10).max(240),
  story: z.string().trim().max(4000),
  cause: z.enum(["Water", "Education", "Health", "Relief", "Community"]),
  location: z.string().trim().max(120),
  target: z.string(),
  endsAt: z.string(),
  account: z.discriminatedUnion("mode", [
    z.object({ mode: z.literal("existing"), id: z.uuid() }),
    z.object({ mode: z.literal("new"), publicKey: z.string(), label: z.string().trim().max(80), token: z.string(), signature: z.string() }),
  ]),
});

export async function createCampaignAction(raw: z.input<typeof CampaignInput>): Promise<Result<{ id: string; refCode: string; slug: string }>> {
  try {
    return await createCampaign(raw);
  } catch (err) {
    console.error("[campaign] create failed:", err instanceof Error ? err.message : (err as { message?: string })?.message ?? String(err));
    return { ok: false, error: "We couldn't save the campaign just now. Please try again." };
  }
}

async function createCampaign(raw: z.input<typeof CampaignInput>): Promise<Result<{ id: string; refCode: string; slug: string }>> {
  const s = await orgSession();
  const parsed = CampaignInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the campaign details." };
  const input = parsed.data;
  let target: bigint;
  try {
    target = parseAmount(input.target);
  } catch {
    return { ok: false, error: "Enter the target as a USDC amount." };
  }
  if (target <= 0n) return { ok: false, error: "The target must be more than zero." };
  const db = getDb();

  // Resolve the receiving account
  let accountId: string;
  if (input.account.mode === "existing") {
    const [a] = await db.select().from(receiving_accounts).where(and(eq(receiving_accounts.id, input.account.id), eq(receiving_accounts.org_id, s.o)));
    if (!a) return { ok: false, error: "That receiving account isn't yours." };
    accountId = a.id;
  } else {
    const { publicKey, token, signature, label } = input.account;
    const challenge = verifyToken<{ k: string; o: string; n: string; x: number }>(token);
    if (!challenge || challenge.k !== publicKey || challenge.o !== s.o) return { ok: false, error: "The ownership check expired. Check the account again." };
    if (!signatureValid(publicKey, ownershipMessage(publicKey, challenge.n), signature)) return { ok: false, error: "That signature doesn't match this account. Sign the exact message shown." };
    const info = await accountInfo(publicKey);
    if (!info?.exists) return { ok: false, error: "This account isn't active on Stellar yet." };
    if (!info.trustline) return { ok: false, error: "Enable USDC on this account first, or donations will bounce." };
    const [existing] = await db.select().from(receiving_accounts).where(eq(receiving_accounts.public_key, publicKey));
    if (existing && existing.org_id !== s.o) return { ok: false, error: "This account is already registered by another organization." };
    if (existing) accountId = existing.id;
    else {
      const [a] = await db
        .insert(receiving_accounts)
        .values({ org_id: s.o, label: label || "Main fund", public_key: publicKey, ownership_verified_at: new Date(), trustline_ok: true, usdc_balance_units: info.usdcUnits, cursor: await latestCursor(publicKey) })
        .returning();
      accountId = a!.id;
    }
  }

  // Unique memo and slug (the proposed ones are kept unless already taken)
  let refCode = input.refCode;
  for (let i = 0; i < 5; i++) {
    const [clash] = await db.select({ id: campaigns.id }).from(campaigns).where(eq(campaigns.ref_code, refCode));
    if (!clash) break;
    refCode = generateRefCode();
  }
  let slug = slugify(input.title);
  const [slugClash] = await db.select({ id: campaigns.id }).from(campaigns).where(eq(campaigns.slug, slug));
  if (slugClash) slug = `${slug}-${refCode.slice(3).toLowerCase()}`;

  const [row] = await db
    .insert(campaigns)
    .values({
      id: input.id,
      org_id: s.o,
      receiving_account_id: accountId,
      slug,
      ref_code: refCode,
      title: input.title,
      purpose: input.purpose,
      story: input.story,
      category: input.cause,
      location: input.location,
      cover: COVER_BY_CATEGORY[input.cause] ?? "/images/wall-w5.jpg",
      target_units: target,
      status: "active",
      ends_at: input.endsAt ? new Date(input.endsAt) : null,
    })
    .onConflictDoNothing({ target: campaigns.id })
    .returning();
  if (!row) return { ok: false, error: "This campaign was already created." };

  // Give the organization a public profile URL the first time it publishes
  const [org] = await db.select().from(organizations).where(eq(organizations.id, s.o));
  if (org && !org.slug) {
    const base = slugify(org.name);
    const [clash] = await db.select({ id: organizations.id }).from(organizations).where(eq(organizations.slug, base));
    await db.update(organizations).set({ slug: clash ? `${base}-${org.id.slice(0, 4)}` : base, location: org.location || input.location }).where(eq(organizations.id, org.id));
  }
  return { ok: true, id: row.id, refCode: row.ref_code, slug: row.slug };
}

/* ---------- sync now ---------- */

export async function syncNowAction(): Promise<Result<{ summary: string }>> {
  const s = await orgSession();
  const r = await syncAllAccounts(getDb(), s.o);
  const parts = [`${r.verified} verified`, `${r.unmatched} unmatched`, `${r.outflows} outgoing`];
  return { ok: true, summary: r.inserted || r.outflows ? `New on Stellar: ${parts.join(" · ")}` : "Up to date. Nothing new on Stellar." };
}

/* ---------- campaign status ---------- */

export async function setCampaignStatusAction(campaignId: string, status: "active" | "paused" | "closed"): Promise<Result<object>> {
  const s = await orgSession();
  if (!["active", "paused", "closed"].includes(status)) return { ok: false, error: "Unknown status." };
  const updated = await getDb().update(campaigns).set({ status }).where(and(eq(campaigns.id, campaignId), eq(campaigns.org_id, s.o))).returning({ id: campaigns.id });
  return updated.length ? { ok: true } : { ok: false, error: "Campaign not found." };
}

/* ---------- disbursements ---------- */

const DisbursementInput = z.object({
  campaignId: z.uuid(),
  amount: z.string(),
  date: z.string().min(8),
  purpose: z.string().trim().min(3).max(160),
  recipientReference: z.string().trim().min(2).max(160),
  evidence: z.enum(["onchain", "manual"]),
  txHash: z.string().trim().toLowerCase().optional(),
});

export async function recordDisbursementAction(raw: z.input<typeof DisbursementInput>): Promise<Result<{ id: string; verification: string; reason: string | null }>> {
  const s = await orgSession();
  const parsed = DisbursementInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the disbursement details." };
  const d = parsed.data;
  let amount: bigint;
  try {
    amount = parseAmount(d.amount);
  } catch {
    return { ok: false, error: "Enter the amount as a USDC amount." };
  }
  if (amount <= 0n) return { ok: false, error: "The amount must be more than zero." };
  const db = getDb();
  const [camp] = await db.select().from(campaigns).where(and(eq(campaigns.id, d.campaignId), eq(campaigns.org_id, s.o)));
  if (!camp) return { ok: false, error: "Campaign not found." };

  if (d.evidence === "manual") {
    const [row] = await db
      .insert(disbursements)
      .values({ campaign_id: camp.id, amount_units: amount, purpose: d.purpose, recipient_reference: d.recipientReference, disbursed_on: new Date(d.date), evidence_type: "manual", verification: "not_applicable" })
      .returning();
    return { ok: true, id: row!.id, verification: "not_applicable", reason: null };
  }

  const hash = d.txHash ?? "";
  const [acct] = await db.select().from(receiving_accounts).where(eq(receiving_accounts.id, camp.receiving_account_id));
  const [used] = await db.select({ id: disbursements.id }).from(disbursements).where(eq(disbursements.tx_hash, hash));
  if (used) return { ok: false, error: "That transaction is already recorded as a disbursement. A payment can only be counted once." };
  const check = await checkDisbursementTx(hash, acct!.public_key, amount);
  if (!check.ok && check.reason !== "AMOUNT_MISMATCH") return { ok: false, error: check.reason };
  const [row] = await db
    .insert(disbursements)
    .values({
      campaign_id: camp.id,
      amount_units: amount,
      purpose: d.purpose,
      recipient_reference: d.recipientReference,
      disbursed_on: new Date(d.date),
      evidence_type: "onchain",
      tx_hash: hash,
      verification: check.ok ? "verified" : "failed",
      verification_reason: check.ok ? null : check.reason,
      onchain_amount_units: check.amountUnits ?? null,
      recipient_account: check.to ?? null,
      ledger: check.ledger ?? null,
      closed_at: check.closedAt ?? null,
    })
    .returning();
  await syncAccount(db, acct!).catch(() => undefined); // record the outflow too
  return { ok: true, id: row!.id, verification: row!.verification, reason: row!.verification_reason };
}

/* ---------- assign an unmatched payment ---------- */

export async function assignUnmatchedAction(contributionId: string, campaignId: string): Promise<Result<object>> {
  const s = await orgSession();
  const db = getDb();
  const [camp] = await db.select().from(campaigns).where(and(eq(campaigns.id, campaignId), eq(campaigns.org_id, s.o)));
  if (!camp) return { ok: false, error: "Campaign not found." };
  const updated = await db
    .update(contributions)
    .set({ campaign_id: camp.id, status: "verified", attribution: "organizer_manual", status_reason: null })
    .where(
      and(
        eq(contributions.id, contributionId),
        eq(contributions.receiving_account_id, camp.receiving_account_id),
        eq(contributions.status, "unmatched"),
        isNull(contributions.campaign_id),
        inArray(contributions.status_reason, ["MEMO_MISSING", "MEMO_UNKNOWN", "CAMPAIGN_NOT_ACTIVE"]),
      ),
    )
    .returning({ id: contributions.id });
  return updated.length ? { ok: true } : { ok: false, error: "This payment can't be assigned (wrong asset, failed, or already counted)." };
}

/** Checks an ownership signature immediately, so the wizard can show ✓ before the campaign is created. */
export async function verifyOwnershipAction(publicKey: string, token: string, signature: string): Promise<Result<object>> {
  const s = await orgSession();
  const challenge = verifyToken<{ k: string; o: string; n: string; x: number }>(token);
  if (!challenge || challenge.k !== publicKey || challenge.o !== s.o) return { ok: false, error: "The ownership check expired. Check the account again." };
  return signatureValid(publicKey, ownershipMessage(publicKey, challenge.n), signature) ? { ok: true } : { ok: false, error: "That signature doesn't match this account. Sign the exact message shown." };
}

/** Re-reads the account's whole payment history from Stellar. Already-recorded payments are skipped (UNIQUE operation ID). */
export async function rescanAccountAction(accountId: string): Promise<Result<{ summary: string }>> {
  const s = await orgSession();
  const db = getDb();
  const [a] = await db.select().from(receiving_accounts).where(and(eq(receiving_accounts.id, accountId), eq(receiving_accounts.org_id, s.o)));
  if (!a) return { ok: false, error: "Account not found." };
  const r = await syncAccount(db, a, { fromStart: true });
  return { ok: true, summary: `Re-read ${r.scanned} payments from Stellar: ${r.inserted + r.outflows} new, ${r.duplicates} already recorded (not counted again).` };
}
