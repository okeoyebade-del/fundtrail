# FundTrail — Detailed Design

> Status: **Draft v2** · Read [ARCHITECTURE.md](./ARCHITECTURE.md) first. Visual identity and motion live in [UI-DESIGN.md](./UI-DESIGN.md).
>
> This document covers the domain model, database schema, state machines, matching and verification algorithms, API contract, and the UI/UX design of the dashboard and console.

---

## 1. Domain model

```mermaid
erDiagram
    ORGANIZATION ||--o{ ORG_MEMBER : has
    USER ||--o{ ORG_MEMBER : is
    ORGANIZATION ||--o{ RECEIVING_ACCOUNT : owns
    ORGANIZATION ||--o{ CAMPAIGN : runs
    RECEIVING_ACCOUNT ||--o{ CAMPAIGN : "receives for"
    CAMPAIGN ||--o{ CONTRIBUTION : "credited with"
    CAMPAIGN ||--o{ DISBURSEMENT : "spends via"
    RECEIVING_ACCOUNT ||--o{ CHAIN_OPERATION : "observed on"
    CHAIN_OPERATION |o--o| CONTRIBUTION : backs
    CHAIN_OPERATION |o--o| DISBURSEMENT : backs
    CONTRIBUTION ||--o| DONOR_DETAILS : "private PII"
    CAMPAIGN ||--o{ AUDIT_LOG : "history"
```

| Entity | Meaning |
|--------|---------|
| **Organization** | The nonprofit or initiative. Owns campaigns and receiving accounts. |
| **ReceivingAccount** | A Stellar `G…` address the org controls. Several campaigns of the same org may share one account; memos tell them apart. |
| **Campaign** | A fundraising effort: title, description, purpose, target, status, `ref_code`. |
| **ChainOperation** | An **immutable** copy of one Stellar payment-type operation as Horizon reported it (inbound or outbound). This is the evidence. |
| **Contribution** | FundTrail's reading of an inbound payment (or a pending claim of one). It has a status and, once matched, a campaign. |
| **DonorDetails** | Optional off-chain PII linked to a contribution. Encrypted; never public. |
| **Disbursement** | A record of funds spent. Either backed by a ChainOperation (on-chain) or manual. |
| **AuditLog** | Append-only history of organizer actions. |

---

## 2. Database schema (PostgreSQL)

Money columns are `bigint` **units** (1 USDC = 10⁷ units). All IDs are UUIDv7 (time-sortable) unless noted.

```sql
-- ── Organizations & users ──────────────────────────────────────────────
CREATE TABLE organizations (
  id            uuid PRIMARY KEY,
  name          text NOT NULL,
  slug          text NOT NULL UNIQUE,
  website       text,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id             uuid PRIMARY KEY,
  email          citext NOT NULL UNIQUE,
  password_hash  text NOT NULL,            -- scrypt (N=2^17, r=8, p=1)
  email_verified_at timestamptz,
  display_name   text,
  created_at     timestamptz NOT NULL DEFAULT now()
);

-- One row per emailed code: stores only an HMAC of the code; enforces attempts + rate limits across instances
CREATE TABLE auth_challenges (
  nonce       text PRIMARY KEY,
  email       citext NOT NULL,
  purpose     text NOT NULL CHECK (purpose IN ('signin','signup')),
  code_hmac   text NOT NULL,
  attempts    int  NOT NULL DEFAULT 0,
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX auth_challenges_email_recent ON auth_challenges (email, created_at DESC);

CREATE TYPE org_role AS ENUM ('owner','editor','viewer');
CREATE TABLE org_members (
  org_id   uuid REFERENCES organizations(id) ON DELETE CASCADE,
  user_id  uuid REFERENCES users(id) ON DELETE CASCADE,
  role     org_role NOT NULL,
  PRIMARY KEY (org_id, user_id)
);

-- ── Receiving accounts ────────────────────────────────────────────────
CREATE TABLE receiving_accounts (
  id                     uuid PRIMARY KEY,
  org_id                 uuid NOT NULL REFERENCES organizations(id),
  public_key             char(56) NOT NULL UNIQUE,      -- G… (StrKey-validated)
  label                  text NOT NULL,
  network                text NOT NULL DEFAULT 'testnet',
  trustline_verified_at  timestamptz,                   -- USDC trustline w/ configured issuer
  ownership_nonce        text,
  ownership_verified_at  timestamptz,                   -- signed-message proof
  attached_at_ledger     bigint,                        -- payments before this are ignored
  horizon_cursor         text,                          -- last processed paging_token
  last_synced_at         timestamptz,
  sync_lease_until       timestamptz,                   -- /api/sync lease (works over Neon pooled connections)
  created_at             timestamptz NOT NULL DEFAULT now()
);

-- ── Campaigns ─────────────────────────────────────────────────────────
CREATE TYPE campaign_status AS ENUM ('draft','active','paused','closed','archived');
CREATE TABLE campaigns (
  id                    uuid PRIMARY KEY,              -- public "Campaign ID"
  org_id                uuid NOT NULL REFERENCES organizations(id),
  ref_code              varchar(11) NOT NULL UNIQUE,   -- 'FT-' + 8 Crockford base32, used as memo
  slug                  text NOT NULL UNIQUE,
  title                 text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 120),
  description           text NOT NULL,                 -- markdown, sanitized on render
  purpose               text NOT NULL,                 -- intended use of funds
  target_units          bigint NOT NULL CHECK (target_units > 0),
  asset_code            text NOT NULL DEFAULT 'USDC',
  receiving_account_id  uuid REFERENCES receiving_accounts(id),
  status                campaign_status NOT NULL DEFAULT 'draft',
  starts_at             timestamptz,
  ends_at               timestamptz,
  activated_at          timestamptz,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  CHECK (status = 'draft' OR receiving_account_id IS NOT NULL)
);

-- ── Chain evidence (immutable) ────────────────────────────────────────
-- Stored once per operation. Direction is derived, not stored: inbound for a monitored
-- account when to_account = its key, outbound when from_account = its key. An op between
-- two of an org's own accounts is therefore both, and it is still one row.
CREATE TABLE chain_operations (
  id                  text PRIMARY KEY,           -- Horizon operation id (globally unique)
  tx_hash             char(64) NOT NULL,
  op_index            int NOT NULL,
  type                text NOT NULL,              -- payment | path_payment_strict_send | path_payment_strict_receive
  from_account        char(56) NOT NULL,
  to_account          char(56) NOT NULL,
  asset_type          text NOT NULL,
  asset_code          text,
  asset_issuer        char(56),
  amount_units        bigint NOT NULL,
  memo_type           text,
  memo                text,
  tx_successful       boolean NOT NULL,
  ledger              bigint NOT NULL,
  closed_at           timestamptz NOT NULL,
  paging_token        text NOT NULL,
  raw_operation       jsonb NOT NULL,             -- verbatim Horizon JSON
  raw_transaction     jsonb NOT NULL,
  first_seen_at       timestamptz NOT NULL DEFAULT now(),
  first_seen_via      text NOT NULL,              -- sync | wallet_submit | claim | pending_pass | disbursement_verify
  UNIQUE (tx_hash, op_index)
);
CREATE INDEX chain_ops_to   ON chain_operations (to_account, ledger);
CREATE INDEX chain_ops_from ON chain_operations (from_account, ledger);
-- Immutability: block UPDATE/DELETE via trigger (except by migration role).

-- ── Contributions ─────────────────────────────────────────────────────
CREATE TYPE contribution_status AS ENUM ('pending','verified','failed','unmatched');
CREATE TYPE attribution_method AS ENUM ('memo','account_exclusive','organizer_manual');
CREATE TABLE contributions (
  id                  uuid PRIMARY KEY,
  campaign_id         uuid REFERENCES campaigns(id),       -- NULL while unmatched
  receiving_account_id uuid NOT NULL REFERENCES receiving_accounts(id),
  tx_hash             char(64) NOT NULL,
  operation_id        text UNIQUE REFERENCES chain_operations(id),  -- NULL while pending
  status              contribution_status NOT NULL,
  status_reason       text,                                -- reason code, see §4.3
  attribution         attribution_method,
  source_account      char(56),
  amount_units        bigint,                              -- from chain; NULL while pending
  expected_units      bigint,                              -- what the wallet flow intended (informational)
  verification_checks jsonb,                               -- {"tx_successful":true,"dest_ok":true,...}
  received_while      campaign_status,                     -- campaign status at closed_at
  detected_via        text NOT NULL,
  verified_at         timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  CHECK (status <> 'verified' OR (campaign_id IS NOT NULL AND operation_id IS NOT NULL AND amount_units > 0))
);
CREATE UNIQUE INDEX one_pending_per_hash
  ON contributions (tx_hash) WHERE operation_id IS NULL;
CREATE INDEX contributions_campaign_status ON contributions (campaign_id, status);

CREATE TABLE donor_details (
  contribution_id  uuid PRIMARY KEY REFERENCES contributions(id) ON DELETE CASCADE,
  show_name        boolean NOT NULL DEFAULT false,
  display_name     text,               -- shown publicly only if show_name
  email_enc        bytea,              -- AES-256-GCM, app-level key (KMS/env)
  phone_enc        bytea,
  message_enc      bytea,
  created_at       timestamptz NOT NULL DEFAULT now()
);

-- ── Disbursements ─────────────────────────────────────────────────────
CREATE TYPE evidence_type AS ENUM ('onchain','manual');
CREATE TYPE disb_verification AS ENUM ('not_applicable','pending','verified','failed');
CREATE TABLE disbursements (
  id                   uuid PRIMARY KEY,
  campaign_id          uuid NOT NULL REFERENCES campaigns(id),
  amount_units         bigint NOT NULL CHECK (amount_units > 0),   -- as entered
  purpose              text NOT NULL,
  recipient_reference  text NOT NULL,       -- e.g. "Acme Water Ltd – INV-2291"
  recipient_account    char(56),            -- optional G… if paid on-chain
  disbursed_on         date NOT NULL,       -- as entered
  evidence_type        evidence_type NOT NULL,
  tx_hash              char(64),
  operation_id         text UNIQUE REFERENCES chain_operations(id),
  verification_status  disb_verification NOT NULL,
  verification_reason  text,
  verification_checks  jsonb,
  verified_at          timestamptz,
  attachment_url       text,                -- optional invoice/receipt (off-chain doc)
  created_by           uuid NOT NULL REFERENCES users(id),
  created_at           timestamptz NOT NULL DEFAULT now(),
  CHECK (evidence_type = 'manual'  OR tx_hash IS NOT NULL),
  CHECK (evidence_type = 'onchain' OR (tx_hash IS NULL AND verification_status = 'not_applicable')),
  CHECK (verification_status <> 'verified' OR operation_id IS NOT NULL)
);
CREATE UNIQUE INDEX one_disbursement_per_hash ON disbursements (tx_hash) WHERE tx_hash IS NOT NULL
  AND verification_status IN ('pending','verified');

-- An operation may back a contribution OR a disbursement, never both.
-- Enforced by trigger on both tables checking the other table.

-- ── Audit ─────────────────────────────────────────────────────────────
CREATE TABLE audit_log (
  id          bigserial PRIMARY KEY,
  org_id      uuid NOT NULL,
  campaign_id uuid,
  actor_id    uuid,                 -- NULL = system (/api/sync)
  action      text NOT NULL,        -- campaign.created, campaign.status_changed, contribution.attributed, ...
  before      jsonb,
  after       jsonb,
  is_public   boolean NOT NULL DEFAULT true,
  at          timestamptz NOT NULL DEFAULT now()
);
```

### 2.1 Financial summary view

```sql
CREATE VIEW campaign_financials AS
SELECT
  c.id AS campaign_id,
  c.target_units,
  COALESCE(SUM(k.amount_units) FILTER (WHERE k.status='verified'), 0)              AS verified_in_units,
  COUNT(*)                    FILTER (WHERE k.status='verified')                    AS verified_in_count,
  COUNT(*)                    FILTER (WHERE k.status='pending')                     AS pending_count,
  COALESCE(d.verified_out_units, 0)                                                AS verified_out_units,
  COALESCE(d.verified_out_count, 0)                                                AS verified_out_count,
  COALESCE(d.manual_out_units, 0)                                                  AS manual_out_units,
  COALESCE(d.manual_out_count, 0)                                                  AS manual_out_count,
  COALESCE(SUM(k.amount_units) FILTER (WHERE k.status='verified'), 0)
    - COALESCE(d.verified_out_units, 0)                                            AS verified_balance_units
FROM campaigns c
LEFT JOIN contributions k ON k.campaign_id = c.id
LEFT JOIN LATERAL (
  SELECT
    SUM(amount_units) FILTER (WHERE evidence_type='onchain' AND verification_status='verified') AS verified_out_units,
    COUNT(*)          FILTER (WHERE evidence_type='onchain' AND verification_status='verified') AS verified_out_count,
    SUM(amount_units) FILTER (WHERE evidence_type='manual')                                     AS manual_out_units,
    COUNT(*)          FILTER (WHERE evidence_type='manual')                                     AS manual_out_count
  FROM disbursements WHERE campaign_id = c.id
) d ON true
GROUP BY c.id, c.target_units, d.verified_out_units, d.verified_out_count, d.manual_out_units, d.manual_out_count;
```

Unmatched unattributed operations are reported per **receiving account**, never folded into a campaign.

---

## 3. Identifiers

| ID | Format | Example | Notes |
|----|--------|---------|-------|
| Campaign ID | UUIDv7 | `0193a4e2-7c1d-7b9a-9f1e-5c2d8a1b3e40` | The canonical unique ID, shown on the page and in the API. |
| Ref code / memo | `FT-` + 8 chars Crockford base32 (no I/L/O/U) | `FT-7K3Q9XQ2` | 11 bytes, well under the 28-byte `MEMO_TEXT` limit. About 1.1×10¹² values; uniqueness enforced by DB with retry on collision. Parsing is case-insensitive and ignores surrounding whitespace. |
| Slug | kebab-case title + 4 random chars | `clean-water-borehole-x7k2` | URL only. |

---

## 4. Contribution pipeline

### 4.1 State machine

```mermaid
stateDiagram-v2
    [*] --> pending: wallet submit / hash claim<br/>(hash known, op not yet seen)
    [*] --> verified: /api/sync sees op<br/>& all checks pass
    [*] --> unmatched: /api/sync sees op<br/>but cannot attribute / asset not accepted
    pending --> verified: op found & checks pass
    pending --> failed: TX_FAILED / NOT_FOUND / DEST_MISMATCH / ASSET_NOT_ACCEPTED
    pending --> unmatched: op valid on monitored account but memo unknown
    unmatched --> verified: organizer attributes (attribution=organizer_manual)<br/>only if asset accepted
    verified --> [*]
    failed --> [*]
```

**Terminal states are final.** A `verified` contribution can never go back to another state. A wrong attribution is fixed by an audited "re-attribute" action between campaigns on the same receiving account, which keeps the status `verified`.

### 4.2 `ingestOperation(op, tx, via)` — the single write path

```text
BEGIN
  1. INSERT INTO chain_operations ... ON CONFLICT (id) DO NOTHING
  2. If op.to_account is not the monitored account being processed (i.e. it is outbound)
     → stop here (it shows up in the "unrecorded outflows" queue)
  3. verdict := core.evaluateInbound(op, tx, ctx)       -- pure function, §4.3
  4. existing := SELECT * FROM contributions
                 WHERE operation_id = op.id
                    OR (tx_hash = op.tx_hash AND operation_id IS NULL)
                 FOR UPDATE
  5. If existing.status in (verified, failed)  → no-op (idempotent), return existing
  6. If existing (pending/unmatched) → UPDATE with verdict, operation_id, amounts
     Else                             → INSERT new contribution with verdict
  7. UPDATE receiving_accounts SET horizon_cursor = op.paging_token  (/api/sync only)
  8. INSERT audit_log (system) if status changed to verified/unmatched
COMMIT
→ bump campaigns.updated_at so polling clients pick up the change (§9.9)
```

If a transaction has **several payment ops** to the same receiving account, each op becomes its own contribution. The first one adopts the pending row; the rest are inserted.

### 4.3 Verification and matching rules — `evaluateInbound`

Checks run in order. Every check's result goes into `verification_checks`.

| # | Check | Pass condition | Failure → status / reason |
|---|-------|---------------|---------------------------|
| 1 | Network | Data came from the configured testnet Horizon (network passphrase pinned) | — (config error, not stored) |
| 2 | Tx result | `tx.successful === true` | `failed / TX_FAILED` |
| 3 | Op type | `payment`, `path_payment_strict_send`, `path_payment_strict_receive` | ignored (not ingested) |
| 4 | Recipient | `op.to` (or `to_muxed` base G) equals a monitored receiving account | `failed / DEST_MISMATCH` (only possible for claimed hashes) |
| 5 | After attach | `tx.ledger ≥ receiving_account.attached_at_ledger` | `unmatched / BEFORE_ATTACHMENT` |
| 6 | Asset | `asset_type` is `credit_alphanum4`, `asset_code == 'USDC'`, `asset_issuer == USDC_ASSET_ISSUER` | `unmatched / ASSET_NOT_ACCEPTED` (never attributable) |
| 7 | Amount | `amount_units > 0` (destination amount for path payments) | `failed / ZERO_AMOUNT` |
| 8 | Attribution | a) memo parses to `ref_code` of a campaign **on this receiving account** → `memo`  b) otherwise, if exactly one non-draft campaign uses this account → `account_exclusive`  c) otherwise unattributable | `unmatched / MEMO_MISSING` or `MEMO_UNKNOWN` or `MEMO_OTHER_ACCOUNT` |
| 9 | Duplicate | `op.id` not already linked to a contribution or disbursement | no-op (returns existing row) |

All pass → **`verified`**, `amount_units` = on-chain amount (not `expected_units`). If they differ, the UI shows a small note: "Wallet flow intended 25.00; 20.00 received on-chain."

`received_while` records the campaign status at `closed_at`. Contributions that arrived while paused or closed still count (ADR-06) and carry a visible flag.

### 4.4 Pending-row resolution

| Trigger | Action |
|---------|--------|
| Submit returns success | Immediate `GET /transactions/{hash}/payments` → ingest |
| Submit returns `tx_failed` | `failed / TX_FAILED` with Horizon `result_codes` saved |
| Submit times out (504) | Keep `pending`. The next `/api/sync` pending pass retries (page refresh ≤15 s, cron ≤15 min). |
| Pending pass finds it is still missing after `max(timebounds.max_time, created_at + 30 min)` | `failed / NOT_FOUND` |

---

## 5. Disbursement design

### 5.1 Creation modes

| Mode | Organizer provides | Initial state |
|------|-------------------|--------------|
| **Manual** | amount, purpose, recipient reference, date, optional attachment | `evidence_type=manual`, `verification_status=not_applicable` |
| **Link existing tx** | the above + tx hash (+ optional recipient G…) | `onchain`, `pending` → verifier runs right away |
| **Pay & record** | the above + recipient G… ; the app builds the payout XDR, the organizer signs in their wallet, the app submits | `onchain`, `pending` → verifier runs on the submit result |

### 5.2 `evaluateDisbursement` rules

| # | Check | Pass condition | Failure reason |
|---|-------|---------------|----------------|
| 1 | Tx exists | Horizon returns the tx | `NOT_FOUND` (retried up to 30 min, then failed) |
| 2 | Tx result | `successful` | `TX_FAILED` |
| 3 | Source | A payment op whose `from` == campaign's receiving account | `SOURCE_MISMATCH` |
| 4 | Asset | USDC with the configured issuer | `ASSET_MISMATCH` |
| 5 | Recipient | If `recipient_account` was given, `op.to` equals it | `RECIPIENT_MISMATCH` |
| 6 | Amount | `op.amount_units == amount_units` exactly | `AMOUNT_MISMATCH` (UI offers "use on-chain amount 120.00") |
| 7 | Uniqueness | The op is not already claimed by another disbursement or a contribution | `ALREADY_CLAIMED` |
| 8 | Date | Shown side by side: entered `disbursed_on` vs chain `closed_at` | Not a failure; flagged "date differs" if more than 1 day apart |

If several ops in the tx match checks 3–5, the organizer picks one (UI step). The rest stay available for other disbursement records.

**Overspend warning:** if `verified_out + new > verified_in`, the form warns "This exceeds verified contributions by X". The record is still allowed (money may have come from elsewhere), and the dashboard shows a "spending exceeds verified contributions" note.

### 5.3 Editing rules

- Manual disbursements can be edited. Every edit is audit-logged and public ("edited 2× — view history").
- On-chain verified disbursements: amount, hash and date are **locked**. Purpose and reference can be edited (audited).
- A manual record can be **upgraded** by attaching a hash. It then moves to `onchain/pending`, and the history keeps "originally recorded manually on …".
- Nothing is hard-deleted. A "void" action keeps the row, shows it struck through with the reason, and removes it from totals.

---

## 6. Trust vocabulary (used consistently in UI, API and exports)

This vocabulary is the core of the product. Every amount on screen carries one of these labels.

| Label (UI) | API value | Visual | Meaning | Counts toward |
|-----------|-----------|--------|---------|---------------|
| **Verified on-chain** | `verified` | Solid green badge, ✓ shield icon, explorer link | FundTrail checked this Stellar transaction itself | Verified totals |
| **Pending** | `pending` | Amber badge, spinner/clock icon | Transaction submitted or claimed; not yet confirmed | Nothing |
| **Failed** | `failed` | Red badge, ✕ icon, reason text | Failed on-chain or did not meet the rules | Nothing |
| **Unmatched** | `unmatched` | Purple/neutral badge, ? icon | A real on-chain payment that couldn't be tied to a campaign | Nothing (until attributed) |
| **Verified · attributed by organizer** | `verified` + `attribution=organizer_manual` | Green badge + small "organizer-attributed" chip | Payment verified on-chain; the organizer chose which campaign it belongs to | Verified totals |
| **Self-reported** | `manual` | **Grey, dashed-outline** badge, pencil icon, no explorer link | Entered by the organizer; **no on-chain evidence** | Only "self-reported" totals |
| **Verification failed** | disbursement `failed` | Red outline | A hash was given but did not match the claim | Nothing |

Rules:
- Never use the word "verified" for anything without an `operation_id`.
- Colour is never the only signal: every badge has an icon and text (WCAG 1.4.1).
- Self-reported amounts are shown in a **separate column or line**, never added into a verified number.

---

## 7. API (REST, `/api/v1`, JSON)

Amounts in responses are **decimal strings** (`"25.0000000"`) plus `amountUnits` (string bigint). All list endpoints use cursor pagination (`?cursor=&limit=`).

### 7.1 Public (no auth)

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/campaigns?status=active` | List campaigns + financial summary |
| GET | `/campaigns/{id}` | Campaign detail + `financials` + `receivingAccount` + `syncStatus` |
| GET | `/campaigns/{id}/instructions` | Donation instructions: address, asset (code+issuer), memo, SEP-7 URI, QR PNG URL, steps |
| GET | `/campaigns/{id}/contributions?status=` | Contribution records (no PII except opted-in display name) |
| GET | `/campaigns/{id}/disbursements?evidence=` | Disbursement records |
| GET | `/campaigns/{id}/activity` | Merged chronological ledger (in + out + audit events) |
| GET | `/campaigns/{id}/export.{csv,json}` | Reviewer export with hashes and explorer URLs |
| GET | `/transactions/{hash}` | All FundTrail records tied to a hash, the checks run, raw-evidence links |
| POST | `/donations/prepare` | `{campaignId, sourceAccount, amount}` → `{xdr, networkPassphrase, expiresAt}` |
| POST | `/donations/submit` | `{campaignId, signedXdr, donor?:{displayName,showName,email,message}}` → contribution |
| POST | `/contributions/claim` | `{campaignId, txHash}` → contribution (pending/verified/failed/unmatched) |
| GET | `/campaigns/{id}/updates?since={iso}` | Contributions, disbursements and financials changed since `since` (polled by open pages, §9.9) |
| POST | `/campaigns/{id}/refresh` | Non-blocking sync of this campaign's receiving account if last sync is older than 15 s (rate-limited) |

Example `GET /campaigns/{id}` response (abridged):

```json
{
  "id": "0193a4e2-7c1d-7b9a-9f1e-5c2d8a1b3e40",
  "refCode": "FT-7K3Q9XQ2",
  "title": "Clean Water Borehole — Ikorodu",
  "purpose": "Drill and equip one borehole serving ~400 households",
  "status": "active",
  "target": "5000.0000000",
  "receivingAccount": {
    "publicKey": "GCF…Q7XK",
    "explorerUrl": "https://stellar.expert/explorer/testnet/account/GCF…Q7XK",
    "ownershipVerified": true
  },
  "financials": {
    "verifiedIn":  { "amount": "1240.0000000", "count": 37 },
    "pending":     { "count": 1 },
    "verifiedOut": { "amount": "800.0000000",  "count": 2 },
    "selfReportedOut": { "amount": "150.0000000", "count": 1 },
    "verifiedBalance": "440.0000000",
    "balanceAfterSelfReported": "290.0000000",
    "progressPct": 24.8
  },
  "syncStatus": { "lastLedger": 1234567, "lagSeconds": 6 }
}
```

### 7.2 Organizer (session auth, org-scoped)

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/orgs` · `/orgs/{id}/members` | Org setup |
| POST | `/receiving-accounts` | `{publicKey,label}` → validates StrKey, existence, trustline; returns ownership nonce |
| POST | `/receiving-accounts/{id}/ownership` | `{signature}` → verifies the signed nonce |
| POST | `/campaigns` | Create (draft) |
| PATCH | `/campaigns/{id}` | Edit fields (audited) |
| POST | `/campaigns/{id}/status` | `{to:'active'|'paused'|'closed'|'archived', reason?}` with transition guards |
| GET | `/receiving-accounts/{id}/unmatched` | Unmatched inbound queue |
| POST | `/contributions/{id}/attribute` | `{campaignId, note}` → verified (organizer_manual) |
| GET | `/receiving-accounts/{id}/outflows?unrecorded=true` | Outbound ops not yet linked to a disbursement |
| POST | `/campaigns/{id}/disbursements` | Create manual or link-hash disbursement |
| POST | `/campaigns/{id}/disbursements/prepare-payout` | `{to, amount}` → unsigned XDR |
| POST | `/disbursements/{id}/submit-payout` | `{signedXdr}` → submits, then verifies |
| POST | `/disbursements/{id}/verify` | Re-run verification |
| POST | `/disbursements/{id}/void` | `{reason}` |

### 7.3 Campaign status transitions

```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> active: requires receiving account<br/>(trustline + ownership OK)
    active --> paused
    paused --> active
    active --> closed
    paused --> closed
    closed --> archived
```

| Status | Shown publicly | Donation instructions shown | Watcher monitors | Payments counted |
|--------|----------------|----------------------------|------------------|------------------|
| draft | No | No | No | — |
| active | Yes | Yes | Yes | Yes |
| paused | Yes ("Paused") | Hidden, with a notice | Yes | Yes (flagged) |
| closed | Yes ("Closed") | Hidden | Yes (for late payments + outflows) | Yes (flagged) |
| archived | Yes (read-only) | Hidden | Outflows only | Yes (flagged) |

### 7.4 Error format

```json
{ "error": { "code": "TRUSTLINE_MISSING", "message": "Account GCF…Q7XK has no USDC trustline for issuer GBBD…FLA5.", "details": {} } }
```

---

## 8. Donation instructions (generated)

For campaign `FT-7K3Q9XQ2`:

1. **Wallet button** — "Donate with Stellar wallet" (Wallets Kit modal) → amount → sign → done.
2. **Manual instructions** (copy buttons for each field):
   - Network: **Stellar Testnet**
   - Send to: `GCF…Q7XK` (full address, monospaced, with copy button)
   - Asset: **USDC**, issuer `GBBD47IF…FLA5`
   - Memo (text, **required**): `FT-7K3Q9XQ2`
3. **SEP-7 link + QR code:**
   `web+stellar:pay?destination=GCF…&amount=25&asset_code=USDC&asset_issuer=GBBD…&memo=FT-7K3Q9XQ2&memo_type=MEMO_TEXT&network_passphrase=Test%20SDF%20Network%20%3B%20September%202015&msg=FundTrail%20donation`
4. **Get test funds** (testnet helper panel): Friendbot for XLM → add USDC trustline → Circle faucet for USDC.
5. **Already paid?** Paste your transaction hash to check it now.
6. **Privacy note:** "Your wallet address and the amount are public on Stellar. Your name and email (if you give them) are stored privately by FundTrail and are never written to the blockchain."

The same content is available as a printable / shareable instructions card (`/c/{slug}/donate/print`).

---

## 9. UI / UX design

### 9.1 Audiences and their main questions

| Persona | Main question | Primary screens |
|---------|---------------|----------------|
| **Organizer** (nonprofit staff) | "Is my campaign set up correctly and are donations arriving?" | Console: campaigns, receiving accounts, unmatched queue, disbursements |
| **Donor** | "How do I give, and did my gift land?" | Campaign page, donate modal, confirmation |
| **External reviewer** (auditor, journalist, funder) | "Can I check every number myself?" | Campaign transparency page, transaction detail, export |

### 9.2 Sitemap

```
/                                  Campaign directory (public)
/c/{slug}                          Campaign transparency page (public)
   ├─ #overview  #contributions  #disbursements  #activity
   ├─ /donate                      Donate modal/route
   └─ /donate/print                Printable instructions card
/tx/{hash}                         Transaction evidence page (public)
/org/{orgSlug}                     Organization public profile
/console                           Organizer home (auth)
   ├─ /campaigns/new               Create-campaign wizard
   ├─ /campaigns/{id}              Manage campaign (status, edit, instructions)
   ├─ /campaigns/{id}/disbursements/new
   ├─ /accounts                    Receiving accounts (+ ownership check)
   ├─ /accounts/{id}/unmatched     Unmatched inbound queue
   └─ /accounts/{id}/outflows      Unrecorded outgoing payments
```

### 9.3 Campaign directory `/`

```
┌───────────────────────────────────────────────────────────────────────────┐
│ FundTrail                         [Campaigns] [How verification works]    │
│                                                     Testnet ● synced 6s   │
├───────────────────────────────────────────────────────────────────────────┤
│ Transparent fundraising on Stellar Testnet                                │
│ [Search campaigns…]  Status: [Active ▾]  Sort: [Most recent ▾]            │
├──────────────────────────┬──────────────────────────┬─────────────────────┤
│ Clean Water Borehole     │ School Meals Q1          │ Flood Relief Kits   │
│ by Ikorodu Water Trust   │ by FeedLagos             │ by ReliefNow   PAUSED│
│ ▓▓▓▓▓░░░░░░░░ 24.8%      │ ▓▓▓▓▓▓▓▓▓░░░ 71%         │ ▓▓▓░░░░░░░ 30%      │
│ ✓ 1,240.00 of 5,000 USDC │ ✓ 3,550.00 of 5,000 USDC │ ✓ 600.00 of 2,000   │
│ 37 verified donations    │ 112 verified donations   │ 14 verified         │
│ ↗ 800.00 spent (verified)│ ↗ 0.00 spent             │ ↗ 0.00 · ✎ 90 self- │
│                          │                          │   reported          │
└──────────────────────────┴──────────────────────────┴─────────────────────┘
```

The progress bar only ever reflects **verified** contributions.

### 9.4 Campaign transparency page `/c/{slug}`

```
┌───────────────────────────────────────────────────────────────────────────┐
│ ← All campaigns                                                           │
│ Clean Water Borehole — Ikorodu                     ● ACTIVE   [Donate →]  │
│ by Ikorodu Water Trust · Campaign ID 0193a4e2-…3e40 [copy] · Memo FT-7K3Q9XQ2│
├───────────────────────────────────────────────────────────────────────────┤
│ Purpose: Drill and equip one borehole serving ~400 households             │
│ ▓▓▓▓▓▓░░░░░░░░░░░░░░ 1,240.00 / 5,000.00 USDC verified (24.8%)            │
├──────────────┬───────────────┬───────────────┬────────────────────────────┤
│ RECEIVED     │ SPENT         │ BALANCE       │ NOT VERIFIED               │
│ ✓ 1,240.00   │ ✓ 800.00      │ ✓ 440.00      │ ✎ 150.00 self-reported     │
│ 37 donations │ 2 payments    │ verified in − │   spending (1 record)      │
│ verified     │ verified      │ verified out  │ ⏳ 1 pending donation       │
│              │ on-chain      │               │ → 290.00 after self-reported│
├──────────────┴───────────────┴───────────────┴────────────────────────────┤
│ Receiving account GCF…Q7XK ↗  ✓ ownership verified  · synced ledger #1234567│
├───────────────────────────────────────────────────────────────────────────┤
│ [Overview] [Contributions 38] [Disbursements 3] [Activity] [Export ⤓]     │
│                                                                           │
│ Contributions          Filter: [All ▾ Verified Pending Failed Unmatched]  │
│ ┌────────────┬───────────┬──────────┬──────────────┬─────────┬──────────┐ │
│ │ Date (UTC) │ Donor     │ Amount   │ Status       │ Tx hash │          │ │
│ ├────────────┼───────────┼──────────┼──────────────┼─────────┼──────────┤ │
│ │ 28 Nov 10:42│ Anonymous │ 25.00   │ ✓ Verified   │ 9f3a…c21│ ↗ Expert │ │
│ │ 28 Nov 10:40│ Ada O.    │ 50.00   │ ⏳ Pending    │ 1b7e…04d│ ↗        │ │
│ │ 27 Nov 18:03│ GDX…K2 ↗  │ 10.00   │ ✓ Verified · │ 77ac…e90│ ↗        │ │
│ │            │           │          │  org-attributed│        │          │ │
│ └────────────┴───────────┴──────────┴──────────────┴─────────┴──────────┘ │
│                                                                           │
│ Disbursements                                                             │
│ ┌────────────┬────────────────────────┬─────────┬───────────────┬───────┐ │
│ │ 20 Nov     │ Drilling deposit       │ 500.00  │ ✓ Verified    │ a1c…↗ │ │
│ │            │ Acme Drilling – INV-22 │         │   on-chain    │       │ │
│ │ 24 Nov     │ Pump & tank            │ 300.00  │ ✓ Verified    │ 5de…↗ │ │
│ │ 25 Nov     │ Site survey (cash)     │ 150.00  │ ┆✎ Self-     ┆ │  —   │ │
│ │            │ Surveyor – receipt #7  │         │ ┆  reported  ┆ │ no tx │ │
│ └────────────┴────────────────────────┴─────────┴───────────────┴───────┘ │
│ ⓘ Self-reported entries were typed in by the organizer and have no        │
│   Stellar transaction behind them. FundTrail has not verified them.       │
└───────────────────────────────────────────────────────────────────────────┘
```

Clicking any row opens the **transaction evidence drawer**.

### 9.5 Transaction evidence drawer / page `/tx/{hash}`

```
┌───────────────────────────────────────────────────────┐
│ Contribution · ✓ Verified on-chain                     │
│ 25.0000000 USDC → Clean Water Borehole                 │
│                                                       │
│ Tx hash   9f3a…c21  [copy]                             │
│ Ledger    1234560 · 28 Nov 2026 10:42:07 UTC           │
│ From      GDX…K2 ↗     To  GCF…Q7XK ↗                  │
│ Asset     USDC · issuer GBBD…FLA5 (Circle testnet) ✓   │
│ Memo      FT-7K3Q9XQ2 → matched by memo                │
│                                                       │
│ Checks FundTrail ran                                   │
│  ✓ Transaction successful on Stellar Testnet           │
│  ✓ Recipient is this campaign's receiving account      │
│  ✓ Asset is USDC from the accepted issuer              │
│  ✓ Amount > 0 (25.0000000)                             │
│  ✓ Memo matches campaign reference                     │
│  ✓ Not counted anywhere else                           │
│                                                       │
│ Verify it yourself                                     │
│  [Open in Stellar Expert ↗]  [Raw Horizon JSON ↗]      │
│  First seen 10:42:09 via wallet flow                   │
└───────────────────────────────────────────────────────┘
```

For a **self-reported** disbursement the same drawer shows: "No on-chain evidence. Entered by {member role} on {date}. FundTrail cannot verify this payment." It shows any attachment link and the edit history, and offers no explorer button.

### 9.6 Donate flow (modal, 3 steps)

```
Step 1 Amount           Step 2 Sign                 Step 3 Result
┌──────────────────┐   ┌──────────────────────┐   ┌───────────────────────────┐
│ Donate USDC      │   │ Confirm in wallet    │   │ ✓ Verified on Stellar     │
│ [10][25][50][__] │   │ To   GCF…Q7XK        │   │ 25.00 USDC received by    │
│                  │   │ Asset USDC (Circle)  │   │ Clean Water Borehole.     │
│ Name (optional)  │   │ Memo FT-7K3Q9XQ2     │   │ Tx 9f3a…c21 ↗ Expert      │
│ ☐ Show my name   │   │ Fee  ~0.00001 XLM    │   │                           │
│ Email (optional, │   │                      │   │ [Back to campaign]        │
│  private)        │   │ [Open wallet…]       │   │                           │
│ ⓘ address & amt  │   │                      │   │ (or ⏳ Pending — we'll     │
│   are public     │   │                      │   │  update this page as soon │
│ [Connect wallet] │   │                      │   │  as Stellar confirms)     │
└──────────────────┘   └──────────────────────┘   └───────────────────────────┘
```

Pre-flight errors, shown before the donor signs: "Your account has no USDC trustline → [Add trustline]" (we build that tx too), "Insufficient USDC balance (you have 4.00)", "Account not funded on testnet → [Use Friendbot]".

### 9.7 Organizer console highlights

- **Create-campaign wizard:** (1) Basics: title, description, purpose → (2) Target in USDC + optional dates → (3) Receiving account: pick existing or add new; live checks for *exists*, *USDC trustline*, *ownership signature* → (4) Review: shows the generated **Campaign ID** and **memo**, preview of the donation instructions → **Save draft** / **Activate**.
- **Unmatched queue:** a table of real payments that couldn't be attributed, with a reason chip (`Memo missing`, `Unknown memo FT-XXXX`, `Asset not accepted: USDC by GABC…`). Each attributable row has an "Assign to campaign…" action (asks for a note; result is public as *organizer-attributed*). Non-USDC rows can't be assigned.
- **Disbursement form:** amount · purpose · recipient reference (hint: "Use an organisation/invoice reference. Don't enter private individuals' personal data.") · date · evidence: ◉ *Stellar transaction (paste hash)* ○ *Pay now from wallet* ○ *No on-chain evidence (self-reported)*. Picking self-reported shows an inline warning: "This will be shown publicly as **Self-reported** and won't count toward verified spending."
- **Unrecorded outflows banner:** "2 outgoing payments from GCF…Q7XK aren't recorded as disbursements yet → Review".

### 9.8 Visual language

> The full visual identity, page redesigns and motion system are in [UI-DESIGN.md](./UI-DESIGN.md). The status tokens below are fixed there too.

| Token | Use |
|-------|-----|
| `--verified` green-700 on green-50, solid border | Verified on-chain |
| `--pending` amber-700 on amber-50 | Pending |
| `--failed` red-700 on red-50 | Failed / verification failed |
| `--unmatched` violet-700 on violet-50 | Unmatched |
| `--manual` slate-600 on white, **2px dashed** border | Self-reported |
| Mono font (JetBrains Mono / ui-monospace) | Hashes, addresses, memos, amounts in tables (tabular figures) |

- Hashes and addresses are truncated in the middle (`9f3a…c21`). The full value is available on hover, copy and in exports.
- Dates are shown in UTC with the viewer's local time in a tooltip. Exports use ISO-8601 UTC.
- Responsive: tables collapse into cards under 640 px, and the trust badge always stays visible.
- Accessibility: WCAG 2.1 AA contrast, badges with icon + text, keyboard-reachable drawers, `aria-live="polite"` on the pending→verified update.

### 9.9 Live updates

Open campaign pages poll `GET /api/v1/campaigns/{id}/updates?since=` **every 10 s while the tab is visible** (TanStack Query `refetchInterval`, paused when hidden). On mount they also fire `POST /campaigns/{id}/refresh` once. When a donation is verified, the row badge morphs from ⏳ to ✓ and the totals roll up without a reload (UI-DESIGN §6). Without JS, the server-rendered page is still correct on refresh.

For near-instant feedback while someone is watching, the page also opens a **browser-side Horizon stream** of the receiving account's payments. A new payment shows as a *"Detected on Stellar · verifying…"* ghost row (pending style) and triggers `/refresh`. It becomes ✓ only when the server-verified record arrives (UI-DESIGN §6.12).

Why polling rather than SSE or `LISTEN/NOTIFY`: Neon's pooled connections (PgBouncer, transaction mode) don't support `LISTEN`, and serverless functions can't hold long connections. Polling a cheap indexed query is simple and works everywhere.

---

## 10. Exports (for reviewers)

`export.csv` columns:
`record_type, record_id, campaign_id, status, evidence_type, attribution, amount, asset_code, asset_issuer, tx_hash, operation_id, ledger, closed_at_utc, from_account, to_account, memo, purpose, recipient_reference, entered_date, explorer_url, horizon_url, verification_reason`

The JSON export has the same fields plus `verification_checks`. Donor PII is never included. A display name appears only if the donor opted in.

---

## 11. Configuration (env)

```dotenv
DATABASE_URL=postgresql://…-pooler….neon.tech/fundtrail?sslmode=require   # Neon pooled (runtime)
DIRECT_URL=postgresql://….neon.tech/fundtrail?sslmode=require            # Neon direct (prisma migrate)
CRON_SECRET=…                        # bearer token required by GET /api/sync
STELLAR_NETWORK=testnet
STELLAR_NETWORK_PASSPHRASE="Test SDF Network ; September 2015"
HORIZON_URL=https://horizon-testnet.stellar.org
USDC_ASSET_CODE=USDC
USDC_ASSET_ISSUER=GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5
EXPLORER_BASE_URL=https://stellar.expert/explorer/testnet
PII_ENCRYPTION_KEY=base64:…          # 32 bytes
AUTH_SECRET=…                        # 32+ chars; signs session + verification cookies
RESEND_API_KEY=…                     # email codes via Resend (preferred)
EMAIL_FROM="FundTrail <no-reply@yourdomain.org>"
SMTP_URL=smtp://user:pass@host:587   # fallback when Resend isn't configured
SYNC_MAX_PAGES_PER_ACCOUNT=5
SYNC_RUN_BUDGET_MS=25000
SYNC_REFRESH_MIN_INTERVAL_S=15
PENDING_EXPIRY_MINUTES=30
DONATION_TX_TIMEOUT_SECONDS=300
```

On startup, the config loader refuses any `STELLAR_NETWORK` other than `testnet` (this build is testnet-only).
