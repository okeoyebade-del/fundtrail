/**
 * Drizzle schema (Lakebase Postgres on Neon). First slice of docs/DESIGN.md §2:
 * organizer accounts and the Stellar sync heartbeat. Campaign, contribution and disbursement
 * tables follow in the backend phase.
 *
 * Keys are snake_case on purpose: the Neon Realtime Drizzle adapter needs each selected key to
 * match its column name.
 */
import { sql } from "drizzle-orm";
import { bigint, boolean, index, integer, pgTable, serial, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").unique(), // public profile URL, set when the first campaign goes live
  about: text("about").notNull().default(""),
  location: text("location").notNull().default(""),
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

/* ───────────────────────── Campaign money trail ─────────────────────────
 * Amounts are bigint "units": 1 USDC = 10^7 units, the same precision Stellar uses, so they are exact.
 * Nothing personal about donors is stored; on-chain data is public anyway.
 */

/** A Stellar account an organization controls. FundTrail only watches it and never holds its key. */
export const receiving_accounts = pgTable("receiving_accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  org_id: uuid("org_id").notNull().references(() => organizations.id),
  label: text("label").notNull(),
  public_key: text("public_key").notNull().unique(),
  ownership_verified_at: timestamp("ownership_verified_at", { withTimezone: true }),
  trustline_ok: boolean("trustline_ok").notNull().default(false),
  usdc_balance_units: bigint("usdc_balance_units", { mode: "bigint" }).notNull().default(sql`0`),
  cursor: text("cursor").notNull().default("0"), // Horizon paging token of the last payment ingested
  last_synced_at: timestamp("last_synced_at", { withTimezone: true }),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const campaigns = pgTable(
  "campaigns",
  {
    id: uuid("id").primaryKey().defaultRandom(), // the campaign ID: unique and permanent
    org_id: uuid("org_id").notNull().references(() => organizations.id),
    receiving_account_id: uuid("receiving_account_id").notNull().references(() => receiving_accounts.id),
    slug: text("slug").notNull().unique(),
    ref_code: text("ref_code").notNull().unique(), // donation memo, e.g. FT-7K3Q9XQ2: the only thing donors put on-chain
    title: text("title").notNull(),
    purpose: text("purpose").notNull(),
    story: text("story").notNull().default(""),
    category: text("category").notNull().default("Community"),
    location: text("location").notNull().default(""),
    cover: text("cover").notNull().default("/images/wall-w5.jpg"),
    target_units: bigint("target_units", { mode: "bigint" }).notNull(),
    status: text("status").notNull().default("active"), // active | paused | closed
    ends_at: timestamp("ends_at", { withTimezone: true }),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("campaigns_org_idx").on(t.org_id)],
);

/**
 * One row per incoming Stellar payment operation to a receiving account.
 * operation_id is UNIQUE: re-reading the same payment (re-sync, retries, a donor re-checking a hash)
 * can never create a second row, so nothing is ever counted twice.
 */
export const contributions = pgTable(
  "contributions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    receiving_account_id: uuid("receiving_account_id").notNull().references(() => receiving_accounts.id),
    campaign_id: uuid("campaign_id").references(() => campaigns.id), // null while unmatched
    operation_id: text("operation_id").notNull().unique(),
    tx_hash: text("tx_hash").notNull(),
    source_account: text("source_account").notNull(),
    amount_units: bigint("amount_units", { mode: "bigint" }),
    asset_code: text("asset_code"),
    asset_issuer: text("asset_issuer"),
    memo: text("memo"),
    status: text("status").notNull(), // verified | unmatched | failed
    status_reason: text("status_reason"), // MEMO_MISSING | MEMO_UNKNOWN | ASSET_NOT_ACCEPTED | TX_FAILED | CAMPAIGN_NOT_ACTIVE
    attribution: text("attribution"), // memo | organizer_manual
    ledger: integer("ledger"),
    closed_at: timestamp("closed_at", { withTimezone: true }).notNull(),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("contributions_campaign_idx").on(t.campaign_id), index("contributions_tx_idx").on(t.tx_hash), index("contributions_account_idx").on(t.receiving_account_id)],
);

/** USDC leaving a receiving account. Matched against on-chain disbursement records. */
export const outflows = pgTable(
  "outflows",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    receiving_account_id: uuid("receiving_account_id").notNull().references(() => receiving_accounts.id),
    operation_id: text("operation_id").notNull().unique(),
    tx_hash: text("tx_hash").notNull(),
    to_account: text("to_account").notNull(),
    amount_units: bigint("amount_units", { mode: "bigint" }).notNull(),
    closed_at: timestamp("closed_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("outflows_tx_idx").on(t.tx_hash)],
);

/**
 * Spending records. evidence_type "onchain" must point at a real Stellar transaction that FundTrail checks;
 * "manual" is self-reported and is always shown (and summed) separately from verified money.
 */
export const disbursements = pgTable(
  "disbursements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    campaign_id: uuid("campaign_id").notNull().references(() => campaigns.id),
    amount_units: bigint("amount_units", { mode: "bigint" }).notNull(),
    purpose: text("purpose").notNull(),
    recipient_reference: text("recipient_reference").notNull(),
    disbursed_on: timestamp("disbursed_on", { withTimezone: true }).notNull(),
    evidence_type: text("evidence_type").notNull(), // onchain | manual
    tx_hash: text("tx_hash"),
    verification: text("verification").notNull(), // verified | failed | not_applicable
    verification_reason: text("verification_reason"),
    onchain_amount_units: bigint("onchain_amount_units", { mode: "bigint" }),
    recipient_account: text("recipient_account"),
    ledger: integer("ledger"),
    closed_at: timestamp("closed_at", { withTimezone: true }),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("disbursements_campaign_idx").on(t.campaign_id), uniqueIndex("disbursements_tx_unique").on(t.tx_hash)],
);
