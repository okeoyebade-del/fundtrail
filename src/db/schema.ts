/**
 * Drizzle schema (Lakebase Postgres on Neon). First slice of docs/DESIGN.md §2:
 * organizer accounts and the Stellar sync heartbeat. Campaign, contribution and disbursement
 * tables follow in the backend phase.
 *
 * Keys are snake_case on purpose: the Neon Realtime Drizzle adapter needs each selected key to
 * match its column name.
 */
import { index, integer, pgTable, serial, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(), // stored lower-cased
  name: text("name").notNull(),
  org_id: uuid("org_id")
    .notNull()
    .references(() => organizations.id),
  password_hash: text("password_hash").notNull(), // scrypt
  email_verified_at: timestamp("email_verified_at", { withTimezone: true }),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * One row per emailed sign-in / sign-up code. The code itself never touches the database: the signed
 * `ft_verify` cookie carries HMAC(nonce|email|code), and this row (keyed by that nonce) holds the shared
 * state every server instance must agree on: wrong-attempt count, one-time use, and the send rate limit.
 * Sign-up details wait here until the code is confirmed, so an unconfirmed email never owns an account.
 */
export const auth_challenges = pgTable(
  "auth_challenges",
  {
    id: text("id").primaryKey(), // the challenge nonce
    email: text("email").notNull(),
    purpose: text("purpose").notNull(), // "signin" | "signup"
    attempts: integer("attempts").notNull().default(0),
    consumed_at: timestamp("consumed_at", { withTimezone: true }),
    expires_at: timestamp("expires_at", { withTimezone: true }).notNull(),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    // Sign-up only, cleared when the code is used
    pending_name: text("pending_name"),
    pending_org_name: text("pending_org_name"),
    pending_password_hash: text("pending_password_hash"),
  },
  (t) => [index("auth_challenges_email_created_idx").on(t.email, t.created_at), index("auth_challenges_expires_idx").on(t.expires_at)],
);

/**
 * One row per Stellar sync run, written by the `sync` Neon Function (cron + manual).
 * The site footer subscribes to the newest row through Neon Realtime.
 * Integer (int4) columns on purpose: int8 arrives as a string on the live side.
 */
export const sync_runs = pgTable(
  "sync_runs",
  {
    id: serial("id").primaryKey(),
    ledger: integer("ledger").notNull(),
    ledger_closed_at: timestamp("ledger_closed_at", { withTimezone: true }).notNull(),
    source: text("source").notNull(), // "schedule" | "manual"
    ran_at: timestamp("ran_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sync_runs_ran_at_idx").on(t.ran_at)],
);

export type SyncRun = typeof sync_runs.$inferSelect;
export type UserRow = typeof users.$inferSelect;
