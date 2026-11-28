/**
 * Stellar ⇄ FundTrail: reads payments from Horizon and records them, exactly once.
 *
 * Shared by the Next.js app ("Sync now", donors checking a transaction) and the `sync` Neon Function
 * (every 15 minutes), so it uses relative imports and takes the database as an argument.
 *
 * Rules (docs/DESIGN.md):
 *   • A contribution is VERIFIED only if the transaction succeeded, it paid USDC from the accepted issuer
 *     into the campaign's receiving account, and the text memo is that campaign's reference code.
 *   • Every payment is stored under its Stellar operation ID (UNIQUE), so re-reading it never counts it twice.
 *   • Nothing about donors beyond what is already public on Stellar (their account, the amount) is stored.
 */
import { eq, inArray } from "drizzle-orm";
import type { PgDatabase } from "drizzle-orm/pg-core";
import { campaigns, contributions, outflows, receiving_accounts } from "../../db/schema";
import { parseRefCode } from "../refcode";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyDb = PgDatabase<any, any, any>;

export const HORIZON = process.env.NEXT_PUBLIC_HORIZON_URL ?? process.env.HORIZON_URL ?? "https://horizon-testnet.stellar.org";
export const USDC_ISSUER = process.env.NEXT_PUBLIC_USDC_ASSET_ISSUER ?? "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";
const PAYMENT_TYPES = new Set(["payment", "path_payment_strict_receive", "path_payment_strict_send"]);

/** Stellar amounts have exactly 7 decimals, the same as FundTrail units: "12.5000000" → 125000000n. */
export function amountToUnits(amount: string): bigint {
  const [whole, frac = ""] = amount.split(".");
  return BigInt(whole) * 10_000_000n + BigInt((frac + "0000000").slice(0, 7));
}

export async function horizon<T>(path: string): Promise<T | null> {
  const res = await fetch(`${HORIZON}${path}`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(15_000) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Horizon ${res.status} for ${path}`);
  return (await res.json()) as T;
}

export interface HorizonPayment {
  id: string;
  paging_token: string;
  type: string;
  transaction_hash: string;
  transaction_successful: boolean;
  created_at: string;
  from?: string;
  to?: string;
  amount?: string;
  asset_type?: string;
  asset_code?: string;
  asset_issuer?: string;
  transaction?: { memo?: string; memo_type?: string; ledger?: number };
}
interface Page<T> {
  _embedded: { records: T[] };
}

type Account = typeof receiving_accounts.$inferSelect;
export interface IngestResult {
  scanned: number;
  inserted: number;
  duplicates: number;
  verified: number;
  unmatched: number;
  outflows: number;
}

/** Decide what an incoming payment is, given the campaigns that use this account (memo → campaign). */
export function classify(p: HorizonPayment, campaignByMemo: Map<string, { id: string; status: string }>) {
  const rawMemo = p.transaction?.memo_type === "text" ? (p.transaction.memo ?? "").trim() : "";
  const memo = rawMemo ? (parseRefCode(rawMemo) ?? rawMemo.toUpperCase()) : null;
  const isUsdc = p.asset_type !== "native" && p.asset_code === "USDC" && p.asset_issuer === USDC_ISSUER;
  if (!p.transaction_successful) return { status: "failed", reason: "TX_FAILED", campaignId: null, attribution: null };
  if (!isUsdc) return { status: "unmatched", reason: "ASSET_NOT_ACCEPTED", campaignId: null, attribution: null };
  if (!memo) return { status: "unmatched", reason: "MEMO_MISSING", campaignId: null, attribution: null };
  const campaign = campaignByMemo.get(memo);
  if (!campaign) return { status: "unmatched", reason: "MEMO_UNKNOWN", campaignId: null, attribution: null };
  if (campaign.status === "closed") return { status: "unmatched", reason: "CAMPAIGN_NOT_ACTIVE", campaignId: null, attribution: null };
  return { status: "verified", reason: null, campaignId: campaign.id, attribution: "memo" };
}

async function memoMap(db: AnyDb, accountId: string) {
  const rows = await db.select({ id: campaigns.id, ref: campaigns.ref_code, status: campaigns.status }).from(campaigns).where(eq(campaigns.receiving_account_id, accountId));
  return new Map(rows.map((r) => [r.ref.toUpperCase(), { id: r.id, status: r.status }]));
}

/** Records one Horizon payment record for `account`. Returns what happened. */
async function recordPayment(db: AnyDb, account: Account, p: HorizonPayment, memos: Map<string, { id: string; status: string }>, out: IngestResult) {
  if (!PAYMENT_TYPES.has(p.type)) return;
  out.scanned++;
  if (p.to === account.public_key && p.from !== account.public_key) {
    const c = classify(p, memos);
    const inserted = await db
      .insert(contributions)
      .values({
        receiving_account_id: account.id,
        campaign_id: c.campaignId,
        operation_id: p.id,
        tx_hash: p.transaction_hash,
        source_account: p.from ?? "",
        amount_units: p.amount ? amountToUnits(p.amount) : null,
        asset_code: p.asset_type === "native" ? "XLM" : (p.asset_code ?? null),
        asset_issuer: p.asset_issuer ?? null,
        memo: p.transaction?.memo ?? null,
        status: c.status,
        status_reason: c.reason,
        attribution: c.attribution,
        ledger: p.transaction?.ledger ?? null,
        closed_at: new Date(p.created_at),
      })
      .onConflictDoNothing({ target: contributions.operation_id })
      .returning({ id: contributions.id });
    if (inserted.length) {
      out.inserted++;
      if (c.status === "verified") out.verified++;
      else if (c.status === "unmatched") out.unmatched++;
    } else out.duplicates++;
  } else if (p.from === account.public_key && p.transaction_successful && p.asset_code === "USDC" && p.asset_issuer === USDC_ISSUER && p.amount) {
    const inserted = await db
      .insert(outflows)
      .values({ receiving_account_id: account.id, operation_id: p.id, tx_hash: p.transaction_hash, to_account: p.to ?? "", amount_units: amountToUnits(p.amount), closed_at: new Date(p.created_at) })
      .onConflictDoNothing({ target: outflows.operation_id })
      .returning({ id: outflows.id });
    if (inserted.length) out.outflows++;
    else out.duplicates++;
  }
}

/** Reads every payment to/from the account since its cursor and records it. Safe to run any number of times. */
export async function syncAccount(db: AnyDb, account: Account, opts: { fromStart?: boolean } = {}): Promise<IngestResult> {
  const out: IngestResult = { scanned: 0, inserted: 0, duplicates: 0, verified: 0, unmatched: 0, outflows: 0 };
  const memos = await memoMap(db, account.id);
  let cursor = opts.fromStart ? "0" : account.cursor;
  for (let pageNo = 0; pageNo < 20; pageNo++) {
    const page = await horizon<Page<HorizonPayment>>(`/accounts/${account.public_key}/payments?cursor=${cursor}&order=asc&limit=200&join=transactions&include_failed=true`);
    const records = page?._embedded.records ?? [];
    for (const p of records) await recordPayment(db, account, p, memos, out);
    if (records.length === 0) break;
    cursor = records[records.length - 1].paging_token;
    if (records.length < 200) break;
  }
  const info = await accountInfo(account.public_key);
  await db
    .update(receiving_accounts)
    .set({ cursor: opts.fromStart && cursor === "0" ? account.cursor : cursor, last_synced_at: new Date(), trustline_ok: info?.trustline ?? account.trustline_ok, usdc_balance_units: info?.usdcUnits ?? account.usdc_balance_units })
    .where(eq(receiving_accounts.id, account.id));
  return out;
}

export async function syncAllAccounts(db: AnyDb, orgId?: string) {
  const accounts = await db.select().from(receiving_accounts).where(orgId ? eq(receiving_accounts.org_id, orgId) : undefined);
  const total: IngestResult = { scanned: 0, inserted: 0, duplicates: 0, verified: 0, unmatched: 0, outflows: 0 };
  for (const a of accounts) {
    const r = await syncAccount(db, a);
    for (const k of Object.keys(total) as (keyof IngestResult)[]) total[k] += r[k];
  }
  return { accounts: accounts.length, ...total };
}

/** A donor pasted a hash: record its payments if they went to an account FundTrail watches. */
export async function ingestTransaction(db: AnyDb, hash: string): Promise<IngestResult | null> {
  if (!/^[a-f0-9]{64}$/.test(hash)) return null;
  const page = await horizon<Page<HorizonPayment>>(`/transactions/${hash}/payments?limit=200&join=transactions&include_failed=true`);
  if (!page) return null;
  const keys = [...new Set(page._embedded.records.flatMap((p) => [p.to, p.from]).filter((k): k is string => !!k))];
  if (!keys.length) return null;
  const accounts = await db.select().from(receiving_accounts).where(inArray(receiving_accounts.public_key, keys));
  const out: IngestResult = { scanned: 0, inserted: 0, duplicates: 0, verified: 0, unmatched: 0, outflows: 0 };
  for (const a of accounts) {
    const memos = await memoMap(db, a.id);
    for (const p of page._embedded.records) if (p.to === a.public_key || p.from === a.public_key) await recordPayment(db, a, p, memos, out);
  }
  return out;
}

/** Live account facts from Horizon: does it exist, can it hold USDC, how much USDC does it hold. */
export async function accountInfo(publicKey: string): Promise<{ exists: boolean; trustline: boolean; usdcUnits: bigint } | null> {
  const acct = await horizon<{ balances: { asset_type: string; asset_code?: string; asset_issuer?: string; balance: string }[] }>(`/accounts/${publicKey}`);
  if (!acct) return { exists: false, trustline: false, usdcUnits: 0n };
  const usdc = acct.balances.find((b) => b.asset_code === "USDC" && b.asset_issuer === USDC_ISSUER);
  return { exists: true, trustline: !!usdc, usdcUnits: usdc ? amountToUnits(usdc.balance) : 0n };
}

export type DisbursementCheck =
  | { ok: true; amountUnits: bigint; to: string; ledger: number; closedAt: Date }
  | { ok: false; reason: string; amountUnits?: bigint; to?: string; ledger?: number; closedAt?: Date };

/** Checks that `hash` is a successful USDC payment of exactly `amountUnits` from the campaign account. */
export async function checkDisbursementTx(hash: string, fromAccount: string, amountUnits: bigint): Promise<DisbursementCheck> {
  if (!/^[a-f0-9]{64}$/.test(hash)) return { ok: false, reason: "Not a Stellar transaction hash (64 hex characters)." };
  const tx = await horizon<{ successful: boolean; ledger: number; created_at: string }>(`/transactions/${hash}`);
  if (!tx) return { ok: false, reason: "Transaction not found on Stellar." };
  if (!tx.successful) return { ok: false, reason: "The transaction failed on Stellar." };
  const page = await horizon<Page<HorizonPayment>>(`/transactions/${hash}/payments?limit=200`);
  const pays = (page?._embedded.records ?? []).filter((p) => PAYMENT_TYPES.has(p.type) && p.from === fromAccount);
  if (!pays.length) return { ok: false, reason: "No payment from the campaign's receiving account in this transaction." };
  const usdc = pays.filter((p) => p.asset_code === "USDC" && p.asset_issuer === USDC_ISSUER);
  if (!usdc.length) return { ok: false, reason: "The payment isn't USDC from the accepted issuer." };
  const exact = usdc.find((p) => amountToUnits(p.amount ?? "0") === amountUnits);
  const base = { ledger: tx.ledger, closedAt: new Date(tx.created_at) };
  if (!exact) return { ok: false, reason: "AMOUNT_MISMATCH", amountUnits: amountToUnits(usdc[0].amount ?? "0"), to: usdc[0].to, ...base };
  return { ok: true, amountUnits, to: exact.to ?? "", ...base };
}

/** Paging token of the newest payment, so a newly added account only counts payments from now on. */
export async function latestCursor(publicKey: string): Promise<string> {
  const page = await horizon<Page<HorizonPayment>>(`/accounts/${publicKey}/payments?order=desc&limit=1`);
  return page?._embedded.records[0]?.paging_token ?? "0";
}

