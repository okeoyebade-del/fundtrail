/**
 * Neon Function `sync`: the Stellar sync job, running next to the database.
 *
 * Each run: (1) reads new payments for every receiving account from Stellar and records them exactly once
 * (contributions, unmatched payments, outgoing USDC), then (2) records the latest ledger, the heartbeat the
 * site footer shows live via Neon Realtime.
 *
 * Routes
 *   GET  /      health check (no data)
 *   POST /cron/<CRON_TOKEN>  Neon schedule trigger. Triggers can't send headers, so the secret is the
 *                            path itself (set in neon.ts); the body is checked with parseTriggerInvocation.
 *   POST /run                manual run: Authorization: Bearer <SYNC_SECRET>
 *
 * Runs closer than MIN_GAP_MS to the previous one return that run instead of writing a new row, so
 * even a leaked secret can't flood sync_runs or burn compute.
 */
import { timingSafeEqual } from "node:crypto";
import { attachDatabasePool } from "@neon/functions";
import { parseTriggerInvocation } from "@neon/functions/triggers";
import { desc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { sync_runs } from "../src/db/schema";
import { syncAllAccounts } from "../src/lib/stellar/ledger";

// Module-scope pool: reused across requests on this isolate. DATABASE_URL (pooled) is injected by Neon.
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
attachDatabasePool(pool);
const db = drizzle(pool);

const HORIZON = process.env.HORIZON_URL ?? "https://horizon-testnet.stellar.org";
const HORIZON_TIMEOUT_MS = 10_000;
const MIN_GAP_MS = 60_000;

interface HorizonLedgerPage {
  _embedded: { records: { sequence: number; closed_at: string }[] };
}

async function runSync(source: "schedule" | "manual") {
  const [previous] = await db.select().from(sync_runs).orderBy(desc(sync_runs.id)).limit(1);
  if (previous && Date.now() - previous.ran_at.getTime() < MIN_GAP_MS) return { ...previous, skipped: true as const };

  const accounts = await syncAllAccounts(db).catch((err) => {
    console.error("[sync] account sync failed", err);
    return null;
  });

  const res = await fetch(`${HORIZON}/ledgers?order=desc&limit=1`, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(HORIZON_TIMEOUT_MS), // a hung Horizon fails fast instead of eating the run
  });
  if (!res.ok) throw new Error(`Horizon responded ${res.status}`);
  const page = (await res.json()) as HorizonLedgerPage;
  const latest = page._embedded.records[0];
  if (!latest) throw new Error("Horizon returned no ledgers");
  const [row] = await db
    .insert(sync_runs)
    .values({ ledger: latest.sequence, ledger_closed_at: new Date(latest.closed_at), source })
    .returning();
  return { ...row, accounts };
}

function secretMatches(given: string | undefined, secret: string | undefined): boolean {
  if (!secret || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

const bearer = (header: string | null) => (header?.startsWith("Bearer ") ? header.slice(7) : undefined);

async function respond(source: "schedule" | "manual") {
  try {
    return Response.json({ ok: true, run: await runSync(source) });
  } catch (err) {
    console.error("[sync] failed", err);
    return Response.json({ ok: false, error: "sync failed" }, { status: 502 });
  }
}

const handler = {
  async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);

    if (request.method === "GET" && pathname === "/") {
      return Response.json({ ok: true, service: "fundtrail-sync" });
    }

    if (request.method === "POST" && pathname.startsWith("/cron/")) {
      if (!secretMatches(pathname.slice("/cron/".length), process.env.CRON_TOKEN)) return new Response("Not found", { status: 404 });
      const parsed = await parseTriggerInvocation(request); // schedule deliveries only
      if (!parsed.ok) return new Response(parsed.error, { status: parsed.error === "invalid_body" ? 400 : 401 });
      return respond("schedule");
    }

    if (request.method === "POST" && pathname === "/run") {
      if (!secretMatches(bearer(request.headers.get("authorization")), process.env.SYNC_SECRET)) {
        return new Response("Unauthorized", { status: 401 });
      }
      return respond("manual");
    }

    return new Response("Not found", { status: 404 });
  },
};

export default handler;
