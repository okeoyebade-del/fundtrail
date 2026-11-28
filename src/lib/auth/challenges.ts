import "server-only";
import { and, count, eq, gt, isNull, lt, max, sql } from "drizzle-orm";
import { getDb, hasDatabase } from "@/db/client";
import { auth_challenges } from "@/db/schema";
import type { Purpose } from "./session";

/**
 * Shared state for emailed codes (table `auth_challenges`), so the limits hold across every
 * serverless instance: max wrong attempts, one-time use, and how often codes can be sent.
 * Without DATABASE_URL (local sample-data mode) the same rules run in memory.
 */
export const MAX_ATTEMPTS = 5;
export const SENDS_PER_WINDOW = 5;
export const SEND_WINDOW_MS = 15 * 60 * 1000;
export const RESEND_AFTER_MS = 30 * 1000;

export interface PendingSignup {
  name: string;
  orgName: string;
  passwordHash: string;
}

export type StartResult = "ok" | "too_many" | "too_soon";
export type UseResult = { ok: true; pending: PendingSignup | null } | { ok: false; reason: "wrong" | "locked" | "expired" };

interface MemRow {
  email: string;
  purpose: Purpose;
  attempts: number;
  consumedAt: number | null;
  expiresAt: number;
  createdAt: number;
  pending: PendingSignup | null;
}
const g = globalThis as unknown as { __ftChallenges?: Map<string, MemRow> };
const mem = (g.__ftChallenges ??= new Map<string, MemRow>());

/** Records a new challenge if this email is allowed another code right now. */
export async function startChallenge(input: { nonce: string; email: string; purpose: Purpose; expiresAt: Date; pending?: PendingSignup | null }): Promise<StartResult> {
  const now = Date.now();
  const pending = input.pending ?? null;

  if (!hasDatabase()) {
    for (const [k, r] of mem) if (r.expiresAt < now - SEND_WINDOW_MS) mem.delete(k); // prune
    const recent = [...mem.values()].filter((r) => r.email === input.email && now - r.createdAt < SEND_WINDOW_MS);
    if (recent.length >= SENDS_PER_WINDOW) return "too_many";
    if (recent.some((r) => now - r.createdAt < RESEND_AFTER_MS)) return "too_soon";
    mem.set(input.nonce, { email: input.email, purpose: input.purpose, attempts: 0, consumedAt: null, expiresAt: input.expiresAt.getTime(), createdAt: now, pending });
    return "ok";
  }

  const db = getDb();
  const [stats] = await db
    .select({ sent: count(), last: max(auth_challenges.created_at) })
    .from(auth_challenges)
    .where(and(eq(auth_challenges.email, input.email), gt(auth_challenges.created_at, new Date(now - SEND_WINDOW_MS))));
  if ((stats?.sent ?? 0) >= SENDS_PER_WINDOW) return "too_many";
  if (stats?.last && now - new Date(stats.last).getTime() < RESEND_AFTER_MS) return "too_soon";

  await db.insert(auth_challenges).values({
    id: input.nonce,
    email: input.email,
    purpose: input.purpose,
    expires_at: input.expiresAt,
    pending_name: pending?.name,
    pending_org_name: pending?.orgName,
    pending_password_hash: pending?.passwordHash,
  });
  // Housekeeping: old rows only matter for the send window, so drop anything a day past expiry.
  await db.delete(auth_challenges).where(lt(auth_challenges.expires_at, new Date(now - 24 * 60 * 60 * 1000)));
  return "ok";
}

/**
 * Applies one code attempt to the challenge. `matches` comes from the signed cookie check.
 * A correct code consumes the challenge atomically, so it works once, on one instance, ever.
 */
export async function consumeChallenge(nonce: string, matches: boolean): Promise<UseResult> {
  if (!hasDatabase()) {
    const r = mem.get(nonce);
    if (!r || r.consumedAt || r.expiresAt < Date.now()) return { ok: false, reason: "expired" };
    if (r.attempts >= MAX_ATTEMPTS) return { ok: false, reason: "locked" };
    if (!matches) {
      r.attempts++;
      return { ok: false, reason: r.attempts >= MAX_ATTEMPTS ? "locked" : "wrong" };
    }
    r.consumedAt = Date.now();
    const pending = r.pending;
    r.pending = null;
    return { ok: true, pending };
  }

  const db = getDb();
  const live = and(eq(auth_challenges.id, nonce), isNull(auth_challenges.consumed_at), gt(auth_challenges.expires_at, new Date()), lt(auth_challenges.attempts, MAX_ATTEMPTS));

  if (!matches) {
    const [row] = await db
      .update(auth_challenges)
      .set({ attempts: sql`${auth_challenges.attempts} + 1` })
      .where(live)
      .returning({ attempts: auth_challenges.attempts });
    if (row) return { ok: false, reason: row.attempts >= MAX_ATTEMPTS ? "locked" : "wrong" };
    return { ok: false, reason: await deadReason(nonce) };
  }

  // Consume and clear the pending sign-up details in one statement, returning the values they had.
  const res = await db.execute<{ name: string | null; org_name: string | null; password_hash: string | null }>(sql`
    update ${auth_challenges} as c
       set consumed_at = now(), pending_name = null, pending_org_name = null, pending_password_hash = null
      from (select id, pending_name, pending_org_name, pending_password_hash
              from ${auth_challenges}
             where id = ${nonce} and consumed_at is null and expires_at > now() and attempts < ${MAX_ATTEMPTS}
             for update) as old
     where c.id = old.id
 returning old.pending_name as name, old.pending_org_name as org_name, old.pending_password_hash as password_hash`);
  const row = res.rows[0];
  if (!row) return { ok: false, reason: await deadReason(nonce) };
  const pending = row.name && row.org_name && row.password_hash ? { name: row.name, orgName: row.org_name, passwordHash: row.password_hash } : null;
  return { ok: true, pending };
}

async function deadReason(nonce: string): Promise<"locked" | "expired"> {
  const [row] = await getDb()
    .select({ attempts: auth_challenges.attempts, consumed: auth_challenges.consumed_at, expires: auth_challenges.expires_at })
    .from(auth_challenges)
    .where(eq(auth_challenges.id, nonce));
  return row && !row.consumed && row.expires > new Date() && row.attempts >= MAX_ATTEMPTS ? "locked" : "expired";
}

/** Sign-up details waiting on a challenge (used when re-sending a sign-up code). */
export async function pendingFor(nonce: string): Promise<PendingSignup | null> {
  if (!hasDatabase()) return mem.get(nonce)?.pending ?? null;
  const [row] = await getDb()
    .select({ name: auth_challenges.pending_name, orgName: auth_challenges.pending_org_name, passwordHash: auth_challenges.pending_password_hash })
    .from(auth_challenges)
    .where(and(eq(auth_challenges.id, nonce), isNull(auth_challenges.consumed_at)));
  return row?.name && row.orgName && row.passwordHash ? { name: row.name, orgName: row.orgName, passwordHash: row.passwordHash } : null;
}
