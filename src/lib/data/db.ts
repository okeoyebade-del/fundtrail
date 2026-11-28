import "server-only";
import { and, desc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { campaigns, contributions, disbursements, organizations, outflows, receiving_accounts } from "@/db/schema";
import { formatUsdc, toUnits } from "@/lib/money";
import { ingestTransaction } from "@/lib/stellar/ledger";
import type { ActivityEvent, Campaign, CampaignSummary, Contribution, ContributionStatus, Disbursement, Organization, Outflow, ReceivingAccount, VerificationCheck } from "@/lib/types";
import { computeFinancials } from "./financials";

/**
 * Postgres (Neon) implementation of the data layer: real campaigns, contributions verified against
 * Stellar, and disbursements. Same signatures as the sample-data version in ./index.ts.
 */

type CampaignRow = typeof campaigns.$inferSelect;
type OrgRow = typeof organizations.$inferSelect;
type ContributionRow = typeof contributions.$inferSelect;
type DisbursementRow = typeof disbursements.$inferSelect;
type AccountRow = typeof receiving_accounts.$inferSelect;

const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

export const COVER_BY_CATEGORY: Record<string, string> = {
  Water: "/images/water.jpg",
  Education: "/images/library.jpg",
  Health: "/images/solar.jpg",
  Relief: "/images/flood.jpg",
  Community: "/images/meals.jpg",
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "FT";

function toOrg(o: OrgRow, cover = "/images/well.jpg"): Organization {
  return { id: o.id, slug: o.slug ?? o.id, name: o.name, initials: initials(o.name), about: o.about, location: o.location, joined: o.created_at.toISOString(), cover };
}

function toCampaign(c: CampaignRow): Campaign {
  return {
    id: c.id,
    slug: c.slug,
    refCode: c.ref_code,
    orgId: c.org_id,
    title: c.title,
    purpose: c.purpose,
    story: c.story,
    category: (c.category as Campaign["category"]) ?? "Community",
    location: c.location,
    target: c.target_units.toString(),
    status: c.status as Campaign["status"],
    receivingAccountId: c.receiving_account_id,
    cover: c.cover,
    coverAlt: `${c.title}`,
    createdAt: c.created_at.toISOString(),
    endsAt: c.ends_at?.toISOString() ?? null,
  };
}

function contributionChecks(r: ContributionRow): VerificationCheck[] {
  return [
    { label: "Confirmed on the Stellar network", ok: r.status_reason !== "TX_FAILED" },
    { label: "Sent to this campaign's receiving account", ok: true },
    { label: "USDC from the accepted issuer", ok: r.status_reason !== "ASSET_NOT_ACCEPTED" && r.status_reason !== "TX_FAILED" },
    { label: "Amount greater than zero", ok: (r.amount_units ?? 0n) > 0n },
    { label: "Memo matches the campaign", ok: r.status === "verified" && r.attribution === "memo" },
    { label: "Not counted anywhere else", ok: true },
  ];
}

function toContribution(r: ContributionRow): Contribution {
  return {
    id: r.id,
    campaignId: r.campaign_id,
    receivingAccountId: r.receiving_account_id,
    txHash: r.tx_hash,
    operationId: r.operation_id,
    status: r.status as ContributionStatus,
    statusReason: r.status_reason,
    attribution: r.attribution as Contribution["attribution"],
    sourceAccount: r.source_account,
    amount: r.amount_units?.toString() ?? null,
    displayName: null, // donor names are never stored
    memo: r.memo,
    assetIssuer: r.asset_issuer ?? "",
    ledger: r.ledger,
    closedAt: r.closed_at.toISOString(),
    checks: contributionChecks(r),
  };
}

function toDisbursement(d: DisbursementRow): Disbursement {
  const onchain = d.evidence_type === "onchain";
  return {
    id: d.id,
    campaignId: d.campaign_id,
    amount: d.amount_units.toString(),
    purpose: d.purpose,
    recipientReference: d.recipient_reference,
    recipientAccount: d.recipient_account,
    disbursedOn: d.disbursed_on.toISOString(),
    evidenceType: d.evidence_type as Disbursement["evidenceType"],
    txHash: d.tx_hash,
    verification: d.verification as Disbursement["verification"],
    verificationReason: d.verification_reason,
    onchainAmount: d.onchain_amount_units?.toString() ?? null,
    ledger: d.ledger,
    closedAt: d.closed_at?.toISOString() ?? null,
    checks: onchain
      ? [
          { label: "Confirmed on the Stellar network", ok: d.verification !== "failed" || d.verification_reason === "AMOUNT_MISMATCH" },
          { label: "Sent from this campaign's account", ok: d.verification === "verified" || d.verification_reason === "AMOUNT_MISMATCH" },
          { label: "USDC from the accepted issuer", ok: d.verification === "verified" || d.verification_reason === "AMOUNT_MISMATCH" },
          { label: "Amount matches the record", ok: d.verification === "verified" },
        ]
      : [],
    editCount: 0,
  };
}

function toAccount(a: AccountRow): ReceivingAccount {
  return {
    id: a.id,
    orgId: a.org_id,
    publicKey: a.public_key,
    label: a.label,
    trustlineOk: a.trustline_ok,
    ownershipVerified: !!a.ownership_verified_at,
    onchainBalance: a.usdc_balance_units.toString(),
    lastSyncedAt: (a.last_synced_at ?? a.created_at).toISOString(),
  };
}

async function summarize(rows: CampaignRow[]): Promise<CampaignSummary[]> {
  if (!rows.length) return [];
  const db = getDb();
  const ids = rows.map((r) => r.id);
  const [orgs, cons, disbs] = await Promise.all([
    db.select().from(organizations).where(inArray(organizations.id, [...new Set(rows.map((r) => r.org_id))])),
    db.select().from(contributions).where(inArray(contributions.campaign_id, ids)),
    db.select().from(disbursements).where(inArray(disbursements.campaign_id, ids)),
  ]);
  return rows.map((r) => {
    const c = toCampaign(r);
    const org = orgs.find((o) => o.id === r.org_id)!;
    return {
      ...c,
      org: toOrg(org, c.cover),
      financials: computeFinancials(c.target, cons.filter((x) => x.campaign_id === r.id).map(toContribution), disbs.filter((d) => d.campaign_id === r.id).map(toDisbursement)),
    };
  });
}

const publicStatus = inArray(campaigns.status, ["active", "paused", "closed"]);

export async function listCampaigns(opts: { status?: Campaign["status"]; category?: string; q?: string } = {}) {
  const q = opts.q?.trim();
  const rows = await getDb()
    .select({ c: campaigns })
    .from(campaigns)
    .innerJoin(organizations, eq(organizations.id, campaigns.org_id))
    .where(
      and(
        publicStatus,
        opts.status ? eq(campaigns.status, opts.status) : undefined,
        opts.category ? eq(campaigns.category, opts.category) : undefined,
        q ? or(ilike(campaigns.title, `%${q}%`), ilike(campaigns.purpose, `%${q}%`), ilike(campaigns.ref_code, `%${q}%`), ilike(organizations.name, `%${q}%`), ilike(campaigns.location, `%${q}%`)) : undefined,
      ),
    )
    .orderBy(desc(campaigns.created_at));
  return summarize(rows.map((r) => r.c));
}

export async function getCampaign(slug: string) {
  const [row] = await getDb().select().from(campaigns).where(and(eq(campaigns.slug, slug), publicStatus));
  return row ? (await summarize([row]))[0]! : null;
}

export async function getCampaignById(id: string) {
  if (!isUuid(id)) return null;
  const [row] = await getDb().select().from(campaigns).where(eq(campaigns.id, id));
  return row ? (await summarize([row]))[0]! : null;
}

export async function listContributions(campaignId: string, status?: ContributionStatus) {
  if (!isUuid(campaignId)) return [];
  const rows = await getDb()
    .select()
    .from(contributions)
    .where(and(eq(contributions.campaign_id, campaignId), status ? eq(contributions.status, status) : undefined))
    .orderBy(desc(contributions.closed_at));
  return rows.map(toContribution);
}

export async function listDisbursements(campaignId: string) {
  if (!isUuid(campaignId)) return [];
  const rows = await getDb().select().from(disbursements).where(eq(disbursements.campaign_id, campaignId)).orderBy(disbursements.disbursed_on);
  return rows.map(toDisbursement);
}

export async function listActivity(campaignId: string, limit = 8): Promise<ActivityEvent[]> {
  const [cons, disbs, camp] = await Promise.all([listContributions(campaignId, "verified"), listDisbursements(campaignId), getCampaignById(campaignId)]);
  const events: ActivityEvent[] = [
    ...cons.slice(0, 5).map((c) => ({ id: `a_${c.id}`, campaignId, kind: "donation" as const, text: `Donation verified · ${formatUsdc(c.amount!)} USDC`, at: c.closedAt })),
    ...disbs.map((d) => ({
      id: `a_${d.id}`,
      campaignId,
      kind: (d.evidenceType === "manual" ? "self_reported" : "payout") as ActivityEvent["kind"],
      text:
        d.evidenceType === "manual"
          ? `Self-reported spending added · ${d.purpose} · ${formatUsdc(d.amount)} USDC`
          : d.verification === "verified"
            ? `Payout verified on Stellar · ${formatUsdc(d.amount)} USDC to ${d.recipientReference.split(" · ")[0]}`
            : `Payout failed verification · ${d.purpose}`,
      at: d.closedAt ?? d.disbursedOn,
    })),
  ];
  if (camp) events.push({ id: `a_created_${camp.id}`, campaignId, kind: "status", text: `Campaign went live · memo ${camp.refCode}`, at: camp.createdAt });
  return events.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, limit);
}

export async function getOrganization(slug: string) {
  const db = getDb();
  const [org] = await db.select().from(organizations).where(isUuid(slug) ? or(eq(organizations.slug, slug), eq(organizations.id, slug)) : eq(organizations.slug, slug));
  if (!org) return null;
  const [camps, accts] = await Promise.all([
    db.select().from(campaigns).where(and(eq(campaigns.org_id, org.id), publicStatus)).orderBy(desc(campaigns.created_at)),
    db.select().from(receiving_accounts).where(eq(receiving_accounts.org_id, org.id)),
  ]);
  const summaries = await summarize(camps);
  return { org: toOrg(org, summaries[0]?.cover), campaigns: summaries, accounts: accts.map(toAccount) };
}

export async function getReceivingAccount(id: string) {
  if (!isUuid(id)) return null;
  const [a] = await getDb().select().from(receiving_accounts).where(eq(receiving_accounts.id, id));
  return a ? toAccount(a) : null;
}

export type TxLookup =
  | { kind: "contribution"; record: Contribution; campaign: CampaignSummary | null; account: ReceivingAccount }
  | { kind: "disbursement"; record: Disbursement; campaign: CampaignSummary; account: ReceivingAccount };

async function findTx(needle: string): Promise<TxLookup | null> {
  const db = getDb();
  const hashMatch = (col: typeof contributions.tx_hash | typeof disbursements.tx_hash) => (needle.length === 64 ? eq(col, needle) : sql`${col} like ${needle + "%"}`);
  const [c] = await db
    .select()
    .from(contributions)
    .where(isUuid(needle) ? eq(contributions.id, needle) : hashMatch(contributions.tx_hash))
    .orderBy(contributions.operation_id)
    .limit(1);
  if (c) {
    const [acct] = await db.select().from(receiving_accounts).where(eq(receiving_accounts.id, c.receiving_account_id));
    const camp = c.campaign_id ? await getCampaignById(c.campaign_id) : null;
    return { kind: "contribution", record: toContribution(c), campaign: camp, account: toAccount(acct!) };
  }
  const [d] = await db
    .select()
    .from(disbursements)
    .where(isUuid(needle) ? eq(disbursements.id, needle) : hashMatch(disbursements.tx_hash))
    .limit(1);
  if (d) {
    const camp = (await getCampaignById(d.campaign_id))!;
    const [acct] = await db.select().from(receiving_accounts).where(eq(receiving_accounts.id, camp.receivingAccountId));
    return { kind: "disbursement", record: toDisbursement(d), campaign: camp, account: toAccount(acct!) };
  }
  return null;
}

export async function lookupTransaction(hashOrId: string): Promise<TxLookup | null> {
  const needle = hashOrId.trim().toLowerCase();
  if (needle.length < 8) return null;
  const found = await findTx(needle);
  if (found || needle.length !== 64) return found;
  // Not seen yet: a donor may be checking a gift before the next sync. Read it from Stellar now.
  await ingestTransaction(getDb(), needle).catch((err) => console.error("[tx] ingest failed", err));
  return findTx(needle);
}

export async function platformStats() {
  const all = await listCampaigns();
  const sum = (f: (c: CampaignSummary) => string) => all.reduce((acc, c) => acc + toUnits(f(c)), 0n).toString();
  return {
    campaignCount: all.length,
    verifiedIn: sum((c) => c.financials.verifiedIn),
    verifiedOut: sum((c) => c.financials.verifiedOut),
    selfReportedOut: sum((c) => c.financials.selfReportedOut),
    donationCount: all.reduce((n, c) => n + c.financials.verifiedInCount, 0),
  };
}

export async function recentVerified(limit = 8) {
  const rows = await getDb()
    .select({ c: contributions, camp: campaigns })
    .from(contributions)
    .innerJoin(campaigns, eq(campaigns.id, contributions.campaign_id))
    .where(and(eq(contributions.status, "verified"), publicStatus))
    .orderBy(desc(contributions.closed_at))
    .limit(limit);
  return rows.map((r) => ({ contribution: toContribution(r.c), campaign: toCampaign(r.camp) }));
}

/* ---------- organizer console ---------- */

export async function consoleOverview(orgId: string, fallbackOrgName = "Your organization") {
  const db = getDb();
  const emptyOrg: Organization = { id: orgId, slug: "", name: fallbackOrgName, initials: initials(fallbackOrgName), about: "", location: "", joined: new Date(0).toISOString(), cover: "/images/wall-w5.jpg" };
  if (!isUuid(orgId)) return { org: emptyOrg, campaigns: [] as CampaignSummary[], accounts: [] as ReceivingAccount[], unmatched: [] as Contribution[], outflows: [] as Outflow[], failedDisbursements: [] as Disbursement[] };
  const [orgRow] = await db.select().from(organizations).where(eq(organizations.id, orgId));
  const [campRows, acctRows] = await Promise.all([
    db.select().from(campaigns).where(eq(campaigns.org_id, orgId)).orderBy(desc(campaigns.created_at)),
    db.select().from(receiving_accounts).where(eq(receiving_accounts.org_id, orgId)),
  ]);
  const camps = await summarize(campRows);
  const accountIds = acctRows.map((a) => a.id);
  const [unmatchedRows, outRows, failedRows] = await Promise.all([
    accountIds.length ? db.select().from(contributions).where(and(inArray(contributions.receiving_account_id, accountIds), eq(contributions.status, "unmatched"), isNull(contributions.campaign_id))).orderBy(desc(contributions.closed_at)) : [],
    accountIds.length ? unrecordedOutflows(accountIds) : [],
    campRows.length ? db.select().from(disbursements).where(and(inArray(disbursements.campaign_id, campRows.map((c) => c.id)), eq(disbursements.verification, "failed"))) : [],
  ]);
  return {
    org: orgRow ? { ...toOrg(orgRow, camps[0]?.cover), slug: orgRow.slug ?? "" } : emptyOrg,
    campaigns: camps,
    accounts: acctRows.map(toAccount),
    unmatched: unmatchedRows.map(toContribution),
    outflows: outRows,
    failedDisbursements: failedRows.map(toDisbursement),
  };
}

/** USDC that left an account with no verified disbursement pointing at its transaction. */
async function unrecordedOutflows(accountIds: string[]): Promise<Outflow[]> {
  const rows = await getDb()
    .select({ o: outflows })
    .from(outflows)
    .leftJoin(disbursements, and(eq(disbursements.tx_hash, outflows.tx_hash), eq(disbursements.verification, "verified")))
    .where(and(inArray(outflows.receiving_account_id, accountIds), isNull(disbursements.id)))
    .orderBy(desc(outflows.closed_at));
  return rows.map(({ o }) => ({ id: o.id, receivingAccountId: o.receiving_account_id, txHash: o.tx_hash, to: o.to_account, amount: o.amount_units.toString(), closedAt: o.closed_at.toISOString() }));
}

export async function accountActivity(accountId: string) {
  if (!isUuid(accountId)) return null;
  const db = getDb();
  const [a] = await db.select().from(receiving_accounts).where(eq(receiving_accounts.id, accountId));
  if (!a) return null;
  const [unmatchedRows, outs, campRows] = await Promise.all([
    db.select().from(contributions).where(and(eq(contributions.receiving_account_id, accountId), eq(contributions.status, "unmatched"), isNull(contributions.campaign_id))).orderBy(desc(contributions.closed_at)),
    unrecordedOutflows([accountId]),
    db.select().from(campaigns).where(eq(campaigns.receiving_account_id, accountId)),
  ]);
  return { account: toAccount(a), unmatched: unmatchedRows.map(toContribution), outflows: outs, campaigns: campRows.map(toCampaign) };
}
