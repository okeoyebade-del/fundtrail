import "server-only";
import { createRealtime, type SealedLiveQuery } from "@neon/realtime/server";
import { drizzleAdapter } from "@neon/realtime-drizzle";
import { desc } from "drizzle-orm";
import { databaseName, getDb } from "@/db/client";
import { sync_runs, type SyncRun } from "@/db/schema";

/** Realtime is on when the branch has it and the app has the secret (`neon env pull`). */
export const hasRealtime = () => Boolean(process.env.NEON_REALTIME_SECRET && process.env.NEON_REALTIME_URL && process.env.DATABASE_URL);

const makeRealtime = () =>
  createRealtime({
    secret: process.env.NEON_REALTIME_SECRET!,
    db: databaseName(),
    adapter: drizzleAdapter(),
  });
const g = globalThis as unknown as { __ftRealtime?: ReturnType<typeof makeRealtime> };

/** NEON_REALTIME_SECRET stays on the server: anyone holding it can seal any query. */
export function getRealtime() {
  return (g.__ftRealtime ??= makeRealtime());
}

/** Newest Stellar sync run. Public data (it powers the site footer). Keys match column names for the Drizzle adapter. */
export const latestSyncQuery = () =>
  getDb()
    .select({ id: sync_runs.id, ledger: sync_runs.ledger, ledger_closed_at: sync_runs.ledger_closed_at, source: sync_runs.source, ran_at: sync_runs.ran_at })
    .from(sync_runs)
    .orderBy(desc(sync_runs.id))
    .limit(1);

export type LatestSync = Pick<SyncRun, "id" | "ledger" | "ledger_closed_at" | "source" | "ran_at">;

/** Runs the query for SSR and seals the same query for the browser, in parallel. */
export async function loadLatestSync(): Promise<{ initialData: LatestSync[]; sealedQuery: SealedLiveQuery<LatestSync> }> {
  const query = latestSyncQuery();
  const [initialData, sealedQuery] = await Promise.all([query, getRealtime().seal({ query })]);
  return { initialData, sealedQuery: sealedQuery as SealedLiveQuery<LatestSync> };
}
