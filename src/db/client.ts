import "server-only";
import { neonConfig, Pool as NeonPool } from "@neondatabase/serverless";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { Pool as PgPool } from "pg";
import * as schema from "./schema";

/**
 * Lakebase Postgres (Neon).
 *
 * Default driver: node-postgres (`pg`) on the pooled URL, attached with `attachDatabasePool`
 * (Neon's guidance for Next.js on Vercel Fluid compute).
 *
 * DATABASE_DRIVER=neon-ws: Neon's serverless driver over WebSockets (port 443), same Pool API.
 * For networks that block outbound Postgres on 5432 (set in .env.local on such machines only).
 */
export const hasDatabase = () => Boolean(process.env.DATABASE_URL);

type Db = ReturnType<typeof drizzlePg<typeof schema>>;
const g = globalThis as unknown as { __ftDb?: Db };

export function getDb(): Db {
  if (g.__ftDb) return g.__ftDb;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");

  if (process.env.DATABASE_DRIVER === "neon-ws") {
    neonConfig.webSocketConstructor ??= globalThis.WebSocket;
    // Drop idle sockets before Neon does (scale-to-zero closes them), so a query never lands on a dead one.
    const pool = new NeonPool({ connectionString: url, max: 10, idleTimeoutMillis: 15_000, connectionTimeoutMillis: 15_000 });
    pool.on("error", (err: Error) => console.error("[db] idle client error", err));
    // A WebSocket that fails to open surfaces as an ErrorEvent; retry those once (the query never ran).
    const query = pool.query.bind(pool) as (...args: unknown[]) => Promise<unknown>;
    const isSocketError = (e: unknown) => typeof e === "object" && e !== null && (e as { constructor?: { name?: string } }).constructor?.name === "ErrorEvent";
    (pool as unknown as { query: typeof query }).query = async (...args: unknown[]) => {
      try {
        return await query(...args);
      } catch (e) {
        if (!isSocketError(e)) throw e;
        await new Promise((r) => setTimeout(r, 400));
        return query(...args);
      }
    };
    // Same query-builder API as node-postgres; cast keeps one Db type across drivers.
    g.__ftDb = drizzleNeon(pool, { schema }) as unknown as Db;
  } else {
    // Neon URLs say sslmode=require; verify-full keeps the same checks and avoids pg's warning.
    const pool = new PgPool({ connectionString: url.replace("sslmode=require", "sslmode=verify-full"), max: 10, idleTimeoutMillis: 15_000, connectionTimeoutMillis: 15_000 });
    attachDatabasePool(pool);
    pool.on("error", (err) => console.error("[db] idle client error", err));
    g.__ftDb = drizzlePg(pool, { schema });
  }
  return g.__ftDb;
}

/** Database name from DATABASE_URL (Realtime needs it). */
export function databaseName(): string {
  const url = process.env.DATABASE_URL;
  return url ? new URL(url).pathname.replace(/^\//, "") || "neondb" : "neondb";
}
