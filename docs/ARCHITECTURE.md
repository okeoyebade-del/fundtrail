# FundTrail — Architecture

> Status: **Draft v2** · Network: **Stellar Testnet only** · Stack: **Next.js only (no separate backend) + Neon Postgres, no smart contracts** · Last updated: 2026-11-28
>
> Companion docs: [DESIGN.md](./DESIGN.md) (data model, state machines, algorithms, API) · [UI-DESIGN.md](./UI-DESIGN.md) (visual identity, page redesigns, motion system) · [PLAN.md](./PLAN.md) (milestones, test & demo plan)

---

## 1. What we are building

FundTrail lets nonprofits, community initiatives and fundraising campaigns:

1. **Create campaigns** with a title, description, purpose, target and status. Each campaign gets a unique ID and has a designated Stellar Testnet receiving account.
2. **Receive Testnet USDC** through a wallet flow or through plain donation instructions (address + memo + SEP-7 link/QR).
3. **Detect and verify every incoming payment on-chain.** The system checks the recipient, the asset (code **and issuer**), the amount and the transaction result, then matches the payment to a campaign. A campaign total only goes up for verified payments.
4. **Record disbursements.** A disbursement is either **verified on-chain** (backed by a Stellar transaction hash that we check ourselves) or **manual** (self-reported, with no chain evidence). The two are never mixed.
5. **Publish a transparency dashboard** where anyone can review campaigns, every contribution and disbursement, their statuses and hashes, and Stellar Expert links. Reviewers can check every claim themselves.

### 1.1 Guiding principles

| # | Principle | What it means in practice |
|---|-----------|---------------------------|
| P1 | **The chain is the source of truth for money** | Contribution amounts, senders, dates and statuses come from Horizon data and are never typed in by users. Contribution rows cannot be edited. |
| P2 | **Verified ≠ recorded** | Every financial figure says what backs it. "Verified on-chain" and "self-reported" values are stored, summed and displayed separately and are never added together silently. |
| P3 | **Count once, exactly** | Each Stellar operation can back at most one contribution or one disbursement. This is enforced by a database unique constraint, not just by app logic. |
| P4 | **Non-custodial** | FundTrail never holds or asks for secret keys. Organizers and donors sign in their own wallets. FundTrail only builds unsigned transactions and reads the chain. |
| P5 | **Minimum data on-chain** | The only thing FundTrail writes on-chain is an opaque campaign reference memo (e.g. `FT-7K3Q9XQ2`). Donor names, emails and phone numbers stay off-chain in a separate encrypted table. |
| P6 | **Verifiable by outsiders** | Every verified record links to Stellar Expert and to the raw Horizon JSON, and shows the checks that passed, so a reviewer does not have to trust FundTrail. |
| P7 | **Idempotent and resumable ingestion** | A sync run can time out, overlap another run or replay history without double-counting, because cursors are persisted and every write is an upsert. |

---

## 2. System context

```mermaid
flowchart LR
    Donor([Donor<br/>browser + Stellar wallet])
    Org([Organizer<br/>browser + Stellar wallet])
    Reviewer([External reviewer<br/>browser, no login])

    subgraph FundTrail
        Web[Next.js app<br/>UI + API routes + /api/sync]
        DB[(Neon Postgres)]
    end
    Cron[[External scheduler<br/>cron-job.org / GitHub Actions]]

    Horizon[[Stellar Horizon<br/>Testnet]]
    Explorer[[Stellar Expert<br/>Testnet explorer]]
    Wallet[[Wallet extension<br/>Freighter / xBull / Albedo / Lobstr]]
    Faucets[[Friendbot + Circle USDC faucet]]

    Donor --> Web
    Org --> Web
    Reviewer --> Web
    Donor -. signs tx .-> Wallet
    Org -. signs tx .-> Wallet
    Web <--> DB
    Cron -- every 15 min: GET /api/sync --> Web
    Web -- submit tx / lookup hash / poll payments --> Horizon
    Reviewer -. independent check .-> Explorer
    Donor -. test funds .-> Faucets
```

---

## 3. Technology choices

| Concern | Choice | Why |
|--------|--------|-----|
| Language | **TypeScript** everywhere | One language across UI, API and shared domain logic. `@stellar/stellar-sdk` is first-class in TS. |
| Web framework + backend | **Next.js (App Router)** + React Server Components + **Route Handlers as the only backend** | One deployable. Public pages render on the server. All business logic lives in `src/lib` and is called from API routes. No separate server and no smart contracts (ADR-02, ADR-08). |
| UI | Tailwind CSS + shadcn/ui (Radix) + **Motion** (`motion`, formerly Framer Motion) | Accessible primitives for badges, drawers and tables. Motion powers the animation system in [UI-DESIGN.md](./UI-DESIGN.md). |
| Database | **Neon** (serverless PostgreSQL 16) | Partial unique indexes, transactional upserts, `jsonb` for raw chain evidence, `bigint` money. Scales to zero when idle and wakes itself on the next query (unlike Supabase free, which pauses the project after 7 idle days and needs a manual restore). **Branches** give separate `main` (demo), `dev` and CI databases. |
| ORM / migrations | **Prisma** (raw SQL for partial indexes, triggers and views) | Typed queries and migration history. `DATABASE_URL` = Neon **pooled** URL (app runtime). `DIRECT_URL` = Neon **direct** URL (migrations only). |
| Stellar SDK | `@stellar/stellar-sdk` | Builds transactions, uses the Horizon client, StrKey validation and asset types. |
| Wallets | **Stellar Wallets Kit** (`@creit.tech/stellar-wallets-kit`) | One integration covers Freighter, xBull, Albedo, Lobstr, Rabet, Hana and WalletConnect. |
| Chain data | **Horizon Testnet** (`https://horizon-testnet.stellar.org`) behind a `ChainClient` interface | Horizon has the account-scoped, cursor-paginated payment history this app needs. It is nearing end-of-life, so all chain access goes through one adapter that can later be swapped for Stellar RPC or an indexer. |
| Auth (organizers) | **Email + password, then a 6-digit code emailed every sign-in** (and to confirm the address at sign-up). Passwords hashed with scrypt (Node built-in). Sessions and code challenges are HMAC-signed, httpOnly cookies. `src/proxy.ts` guards `/console`, and pages re-check the session server-side. Email via **Resend**, with **SMTP** as the fallback. | Two steps (password + inbox) without third-party auth. The code is never stored, only an HMAC of it. Max 5 tries per code, 10-minute expiry, 5 codes per 15 min per email. Attempt and rate counters move to Neon (`auth_challenges`) so they hold across serverless instances. |
| Chain sync | **`/api/sync` route** (cursor polling). Triggered by (a) an external scheduler every 15 min, (b) a non-blocking refresh when someone views a campaign page and the last sync is older than 15 s, (c) donation submit/claim | Serverless functions can't hold open streams. Cursor polling plus idempotent ingest is just as correct, and it lets Neon sleep between runs (§8.1). Wallet-flow donations are verified immediately inside the submit request. |
| Validation | Zod | One schema shared by forms and API handlers. |
| Testing | Vitest (unit), Testcontainers-Postgres locally / a Neon branch per CI run (integration), Playwright (E2E), testnet scripts (live) | See PLAN.md §4. |
| Logging | pino (JSON) | Structured logs for sync lag and verification decisions. |

### 3.1 Testnet constants (configurable via env, never hard-coded in logic)

| Name | Value |
|------|-------|
| `STELLAR_NETWORK_PASSPHRASE` | `Test SDF Network ; September 2015` |
| `HORIZON_URL` | `https://horizon-testnet.stellar.org` |
| `USDC_ASSET_CODE` | `USDC` |
| `USDC_ASSET_ISSUER` | `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5` (Circle testnet issuer — re-check against Circle's *USDC contract addresses* page before each demo) |
| `EXPLORER_BASE` | `https://stellar.expert/explorer/testnet` → `/tx/{hash}`, `/account/{G…}` |
| `FRIENDBOT_URL` | `https://friendbot.stellar.org` |

> ⚠️ Anyone can issue an asset called `USDC`. **Verification must always compare the issuer**, not just the code. A "USDC" from any other issuer is recorded as `unmatched / ASSET_NOT_ACCEPTED` and never counted.

---

## 4. Logical architecture

```mermaid
flowchart TB
    subgraph ui [src/app — pages + client components]
        PublicUI[Public dashboard pages]
        OrgUI[Organizer console]
        WalletClient[Wallet client<br/>Stellar Wallets Kit]
        MotionUI[Motion system<br/>src/components/motion]
    end

    subgraph routes [src/app/api — Route Handlers = the backend]
        API[/api/v1/* REST]
        Sync[/api/sync<br/>cursor backfill per account + pending pass]
    end

    subgraph core [src/lib/core — pure domain logic, no I/O]
        Money[money: string⇄bigint units]
        RefCode[refcode: generate + parse memo]
        Matcher[matcher: op → campaign]
        Verifier[verifier: checks → verdict]
        Financials[financials: summary rules]
    end

    subgraph stellar [src/lib/stellar — chain adapter]
        ChainClient[ChainClient interface]
        HorizonImpl[HorizonChainClient]
        TxBuilder[TxBuilder: donation / payout XDR]
        SEP7[SEP-7 URI builder]
    end

    subgraph db [src/lib/db]
        Prisma[Prisma client → Neon pooled URL]
        Ingest[ingestOperation — the single idempotent write path]
    end

    API --> Ingest
    API --> TxBuilder
    API --> ChainClient
    Sync --> ChainClient
    Sync --> Ingest
    Ingest --> Matcher
    Ingest --> Verifier
    Ingest --> Prisma
    HorizonImpl -.implements.-> ChainClient
    PublicUI --> API
    OrgUI --> API
    WalletClient --> API
```

### 4.1 Key boundaries

- **`src/lib/core` has no I/O.** Matching and verification are pure functions over plain data, e.g. `(operation, transaction, campaignContext, config) → Verdict`. That makes the most safety-critical logic fully unit-testable from recorded Horizon JSON fixtures.
- **`ingestOperation()` is the only code path that creates or changes a contribution from chain data.** The donation routes (wallet submit, "I paid, here's my hash"), disbursement verification and `/api/sync` all call it. It is idempotent: calling it 100 times with the same operation gives the same single row.
- **`ChainClient` is the only thing that talks to Stellar.** Horizon can be swapped for RPC or a third-party indexer, and tests can use a fake.

---

## 5. Key flows

### 5.1 Campaign creation and receiving-account setup

```mermaid
sequenceDiagram
    actor Org as Organizer
    participant Web as Web/API
    participant H as Horizon
    participant W as Wallet
    participant DB

    Org->>Web: Create campaign (title, description, purpose, target)
    Web->>DB: INSERT campaign (status=draft, id=UUIDv7, ref_code=FT-XXXXXXXX)
    Org->>Web: Attach receiving account G…
    Web->>H: GET /accounts/{G…}
    H-->>Web: exists? balances[] (USDC trustline w/ correct issuer?)
    Web->>Org: Sign ownership challenge
    Org->>W: signMessage(challenge)
    W-->>Web: signature
    Web->>Web: verify ed25519 signature vs G…
    Web->>DB: receiving_account (trustline_ok, ownership_verified_at)
    Org->>Web: Activate campaign
    Web->>DB: status=active, audit_log
    Note over DB: /api/sync starts polling the account on its next run; the cursor starts at the attach ledger
```

A campaign can only be **activated** if its receiving account exists on testnet, has a USDC trustline to the configured issuer, and has passed the ownership check.

### 5.2 Donation via wallet flow (main path)

```mermaid
sequenceDiagram
    actor D as Donor
    participant UI as Browser
    participant W as Wallet (via Wallets Kit)
    participant API
    participant H as Horizon
    participant DB

    D->>UI: Choose amount (+ optional name/email, off-chain)
    UI->>W: connect → donor public key
    UI->>API: POST /donations/prepare {campaignId, source, amount}
    API->>H: load donor account (sequence, USDC trustline & balance)
    API-->>UI: unsigned XDR (payment USDC → receiving acct, memo FT-…, timebounds 5 min)
    UI->>W: signTransaction(xdr)
    W-->>UI: signed XDR
    UI->>API: POST /donations/submit {signedXdr, donorDetails?}
    API->>API: decode XDR, re-check dest/asset/memo == campaign (anti-tamper)
    API->>DB: contribution(status=pending, tx_hash) + donor_details (encrypted)
    API->>H: submitTransaction
    H-->>API: result (hash, ledger) or error
    API->>H: GET /transactions/{hash}/payments
    API->>DB: ingestOperation(op) → status=verified, totals change
    API-->>UI: verified ✓ + explorer link
    Note over DB: If submit times out, the row stays pending; the next /api/sync pending pass resolves it.
```

### 5.3 Donation via instructions (any wallet, no FundTrail UI)

The donor sends USDC to the address with the memo shown on the campaign page (or scans the SEP-7 QR code). The **next `/api/sync` run** finds the payment on the receiving account, `ingestOperation` matches it by memo, and the contribution appears as verified. That's within 15 s if someone is viewing the campaign page, otherwise within 15 min. A donor can also paste their hash into "Already paid? Check my transaction" (`POST /contributions/claim`) for an immediate lookup. That endpoint goes through the same idempotent path, so a claim and a sync can race safely.

### 5.4 Sync: monitoring incoming transactions (`/api/sync`, no long-running process)

```mermaid
flowchart LR
    T[Trigger<br/>cron every 15 min ·<br/>page-view refresh ·<br/>submit / claim] --> L{Acquire lease per account<br/>sync_lease_until < now?}
    L -- no --> X[Skip: another run is syncing it]
    L -- yes --> B[GET /accounts/G/payments<br/>?cursor=saved&order=asc&limit=200&join=transactions]
    B --> F[For each record: ingestOperation<br/>+ save cursor in the same DB tx]
    F --> C{full page and<br/>under the run budget?}
    C -- yes --> B
    C -- no --> P[Pending pass: re-check pending hashes<br/>for contributions and disbursements]
    P --> R[Release lease · set last_synced_at]
```

- **Per receiving account, not per campaign.** Several campaigns can share one account and are told apart by memo.
- **Lease instead of locks.** `UPDATE receiving_accounts SET sync_lease_until = now() + interval '60 s' WHERE id = $1 AND (sync_lease_until IS NULL OR sync_lease_until < now()) RETURNING horizon_cursor`. This works over Neon's pooled (PgBouncer transaction-mode) connection, where session advisory locks would not. Overlapping runs are harmless anyway (P7); the lease just avoids wasted work.
- **Bounded runs.** At most 5 pages (1,000 payments) per account per run and about 25 s in total, so the route stays well inside serverless time limits. A backlog drains over the next runs because the cursor only moves forward.
- **The cursor is saved in the same DB transaction** as each ingested row, so a crashed or timed-out run resumes exactly where it stopped.
- **Pending pass:** for `pending` rows older than 10 s, `GET /transactions/{hash}`. Found and successful → ingest. Found and failed → `failed / TX_FAILED`. Not found after 30 min (past the tx timebounds) → `failed / NOT_FOUND`.
- **Which accounts:** every account linked to a non-draft campaign. Archived campaigns still get outflow tracking.
- **Triggers:**
  1. **External scheduler** (cron-job.org or a GitHub Actions `schedule`) calls `GET /api/sync` with `Authorization: Bearer $CRON_SECRET` **every 15 minutes**, which fits Neon's free compute budget (§8.1). Vercel's free-plan cron only runs once a day, so it is not enough on its own.
  2. **Page-view refresh:** after the campaign page mounts, the client fires `POST /api/v1/campaigns/{id}/refresh`. This syncs that one account if `last_synced_at` is older than 15 s. It never blocks rendering.
  3. **Donation submit / claim** ingests its own transaction directly, so wallet donations show as verified within seconds.
- **Outgoing payments** seen on a receiving account are also stored in `chain_operations`. The organizer console shows them as "outgoing payments not yet recorded as disbursements", so outflows cannot quietly go missing.
- **Finality:** Stellar has deterministic finality once a transaction is in a closed ledger, and Horizon only serves closed ledgers. No confirmation-depth wait is needed.
- **Upgrade path:** if FundTrail later runs on an always-on host (Railway or Fly), a Horizon SSE stream can call the same `ingestOperation` for near-instant detection. No other code changes.

### 5.5 Disbursement recording and verification

```mermaid
flowchart TD
    S[Organizer opens 'Record disbursement'] --> M{Has Stellar tx hash?}
    M -- "No" --> MAN[Save as MANUAL<br/>evidence_type=manual<br/>verification=not_applicable]
    M -- "Yes, paste hash" --> V[Fetch tx + ops from Horizon]
    M -- "Pay now with wallet" --> P[Build payout XDR → wallet signs → submit] --> V
    V --> C{All checks pass?<br/>successful · source = campaign account ·<br/>USDC issuer · amount = entered · op not used}
    C -- yes --> OK[VERIFIED ON-CHAIN<br/>link chain_operation, store raw JSON]
    C -- no --> FAIL[VERIFICATION FAILED + reason<br/>shown publicly; not in verified totals]
```

---

## 6. Cross-cutting concerns

### 6.1 Double-counting prevention (defence in depth)

1. **Database:** `chain_operations.id` (Horizon operation ID, globally unique) is the primary key. `contributions.operation_id` and `disbursements.operation_id` are each `UNIQUE`. A trigger, or a shared `operation_claims` table, makes sure one operation cannot be claimed by both a contribution and a disbursement.
2. **Pending rows:** a partial unique index on `contributions(tx_hash) WHERE operation_id IS NULL` stops two pending rows for the same hash.
3. **Write path:** `ingestOperation` does `INSERT … ON CONFLICT DO NOTHING` on `chain_operations`, then upserts the contribution under `SELECT … FOR UPDATE`.
4. **Totals are derived**, not incremented. A `campaign_financials` view sums verified rows, so there is no running counter that a retry could bump twice.

### 6.2 Money representation

- Stellar amounts are decimal strings with 7 fractional digits. We store **`bigint` base units** (1 USDC = 10,000,000 units) and parse strings exactly, never through `Number`/float.
- The UI shows 2 decimals; a tooltip shows the full 7-decimal on-chain value.

### 6.3 Privacy and data minimisation

| Data | Where it lives | Public? |
|------|----------------|---------|
| Campaign ref memo `FT-XXXXXXXX` | On-chain (memo) + DB | Yes (opaque, no meaning) |
| Donor wallet address | On-chain (inherent) + DB | Shown truncated, linked to explorer (it is already public on-chain). The donate form warns donors about this. |
| Donor display name | DB `donor_details`, only if donor opts in | Only if `show_name = true`; otherwise "Anonymous donor" |
| Donor email / phone / message | DB `donor_details`, AES-256-GCM encrypted at the application layer | **Never** public. Org owners can see it; reviewers cannot. |
| Disbursement recipient reference | DB only | Public, but the form tells organizers to use an organisation or invoice reference, not a private person's details |

FundTrail **never** puts names, emails, phone numbers or free-text donor messages into memos or any other on-chain field.

### 6.4 Security

- **No secret keys** are stored or handled anywhere (P4). Payout and donation transactions are built unsigned and signed in the user's wallet.
- **Receiving-account ownership proof:** the organizer signs a random nonce message with the account key (wallet `signMessage`). We check the ed25519 signature against the public key. This stops an organizer from attaching an account they don't control (for example one already full of USDC) to inflate a campaign's apparent balance.
- **Anti-tamper on submit:** `POST /donations/submit` decodes the signed XDR and re-checks destination, asset and memo against the campaign before submitting. This is not needed for safety (the verifier only counts what reaches the right account), but it fails fast with a clear error.
- **AuthZ:** organisation roles `owner` / `editor` / `viewer`. Every mutation is scoped by `org_id` and written to `audit_log`.
- **Rate limiting** on public POSTs (`prepare`, `submit`, `claim`), per IP plus per campaign.
- **Immutability:** contributions cannot be edited. Verified disbursements cannot have their amount, hash or date edited; they can only be annotated. Campaign target and purpose edits are recorded in the public audit trail.

### 6.5 Observability

- `GET /api/health` returns per-account `horizon_cursor`, `last_synced_at`, `last_ledger_seen` and `lag_seconds` (latest Horizon ledger vs. last seen).
- The dashboard footer shows "Synced with Stellar Testnet · ledger #N · 8 s ago", so reviewers can see how fresh the data is.
- Every verification decision is logged with its check results (`dest_ok`, `asset_ok`, `memo_ok`, …) and stored on the row (`verification_checks jsonb`).

---

## 7. Repository layout (single Next.js app)

```
fundtrail/
├─ src/
│  ├─ app/
│  │  ├─ (public)/            # /, /c/[slug], /tx/[hash], /org/[slug]
│  │  ├─ console/             # organizer console (auth)
│  │  └─ api/
│  │     ├─ v1/               # REST route handlers (DESIGN §7)
│  │     ├─ sync/route.ts     # cursor sync + pending pass (cron / refresh)
│  │     └─ health/route.ts
│  ├─ components/
│  │  ├─ ui/                  # shadcn/ui primitives
│  │  ├─ trust/               # StatusBadge, EvidenceDrawer, ChecksList
│  │  └─ motion/              # motion tokens + animated primitives (UI-DESIGN §5)
│  └─ lib/
│     ├─ core/                # pure domain: money, refcode, matcher, verifier, financials (+ fixtures)
│     ├─ stellar/             # ChainClient, HorizonChainClient, TxBuilder, SEP-7, signature verify
│     ├─ db/                  # Prisma client, ingestOperation, sync lease
│     └─ config.ts            # zod-validated env (testnet-only guard)
├─ prisma/
│  ├─ schema.prisma           # url = DATABASE_URL (pooled), directUrl = DIRECT_URL
│  └─ migrations/             # incl. raw SQL: partial indexes, triggers, campaign_financials view
├─ scripts/testnet/           # keypair setup, friendbot, trustlines, USDC distribution, demo donations
├─ tests/                     # unit/, integration/, e2e/
├─ docs/                      # ARCHITECTURE, DESIGN, UI-DESIGN, PLAN, EVIDENCE, DEMO
├─ .env.example               # committed; .env.local is git-ignored
└─ package.json
```

---

## 8. Deployment

| Component | Local | Hosted (demo) |
|-----------|-------|---------------|
| Next.js app (UI + API + sync) | `pnpm dev` | **Vercel** (or any Node host) |
| Database | Neon **`dev` branch** (or docker Postgres for offline work) | Neon **`main` branch** |
| Sync trigger | `pnpm sync` script / button in console | cron-job.org (or GitHub Actions) → `GET /api/sync` every 15 min |
| CI database | — | Neon branch created per CI run, deleted after |

### 8.1 Neon free-plan budget

- Free plan: **100 compute-hours per project per month**, 1 GB storage. Compute **suspends after 5 min idle** and wakes on the next query in a few hundred ms.
- A 1-minute cron would keep compute awake permanently: about 0.25 CU × 730 h ≈ **180 CU-hours, over budget**. A **15-minute cron** keeps each wake to about 5 min, roughly 60 CU-hours a month, which leaves headroom for real traffic.
- Set the compute size to **0.25 CU min / 0.25–0.5 CU max** on the free plan.
- On demo day you can switch the cron to every minute for a few hours, or trigger sync from the console.

### 8.2 Connection strings

```dotenv
DATABASE_URL=postgresql://USER:PASS@ep-xxxx-pooler.REGION.aws.neon.tech/fundtrail?sslmode=require   # pooled: runtime
DIRECT_URL=postgresql://USER:PASS@ep-xxxx.REGION.aws.neon.tech/fundtrail?sslmode=require            # direct: prisma migrate
```

These go in `.env.local` (git-ignored) and in the Vercel project env. They are never committed and never pasted into chats or issues.

---

## 9. Risks and mitigations

| Risk | Impact | Mitigation |
|------|--------|-----------|
| **Testnet reset** (SDF resets testnet periodically, roughly quarterly; history is wiped) | Explorer links and accounts disappear, so demo evidence vanishes | Store the raw Horizon JSON for every verified op in `chain_operations.raw`. Check SDF's reset schedule before the demo. Make the `scripts/testnet` seed fully repeatable. Record `EVIDENCE.md` with dates. |
| Horizon end-of-life / rate limits | Ingestion breaks | `ChainClient` abstraction. Respect `Retry-After`. The cursor design tolerates outages (the next run catches up). Configurable Horizon URL (e.g. a third-party provider). |
| Neon free compute exhausted | DB suspended until next month | 15-min cron, small compute size, page-view refresh throttled to 15 s per account (§8.1). Monitor usage in the Neon console. |
| Slower detection of out-of-app donations (≤15 min with no viewers) | A reviewer sees a payment late | Any campaign page view triggers a refresh; "Already paid? Check my transaction" is instant; the sync status is shown in the footer. |
| Fake "USDC" from another issuer | Inflated totals | Issuer check (§3.1), tested with fixtures. |
| Donor forgets memo | Payment can't be attributed | If the receiving account belongs to **exactly one** campaign, attribute by account and record `attribution=account_exclusive`. Otherwise mark it `unmatched` and send it to the organizer queue for manual attribution, which is flagged publicly. |
| Organizer attaches an account they don't own | Fraudulent totals | Ownership signature (§6.4). Only payments received after the account was attached are counted. |
| Circle faucet limits | Can't fund 3+ donors quickly | One "faucet wallet" is funded from the Circle faucet, then a script distributes USDC to donor keypairs. |
| Manual disbursements look like real ones | Misleading transparency | Separate status, totals, badge style and wording (see DESIGN.md §6). Covered by an E2E test. |

---

## 10. Decisions log (ADR summary)

| ID | Decision | Alternatives considered | Rationale |
|----|----------|------------------------|-----------|
| ADR-01 | Route donations by **memo text** `FT-XXXXXXXX` | Muxed accounts (M…), one account per campaign | Memo works in every wallet and lets an org reuse one wallet across campaigns. Muxed-account support in wallets is uneven. |
| ADR-02 | Classic **payment operations**, no Soroban contract | Soroban escrow / registry contract | Requirements only need payment evidence. Smallest on-chain footprint (P5). A contract could be added later to anchor disbursement-record hashes. |
| ADR-03 | **Derived totals** (SQL view) instead of counters | Increment counters on verify | Retries can't double-count. Add a cache only if needed. |
| ADR-04 | `chain_operations` as an **immutable evidence store** | Store chain fields directly on contributions | One uniqueness point across inflows and outflows. Survives testnet resets. Lets reviewers see the raw evidence. |
| ADR-05 | **Horizon** behind `ChainClient` | Stellar RPC now | RPC testnet history retention is only about 7 days and it has no account-scoped payments endpoint. Horizon fits today and stays swappable. |
| ADR-06 | Payments received while a campaign is `paused`/`closed` are **still recorded and counted** (with a flag) | Ignore them | The money really arrived. Hiding it would hurt transparency. Status only controls whether we show donation instructions. |
| ADR-07 | **Remaining balance = verified in − verified out.** Manual disbursements are shown separately ("balance after self-reported spending"). | Subtract all disbursements | Keeps the headline number fully chain-backed (P2). |
| ADR-08 | **Next.js Route Handlers are the whole backend**; chain sync by cursor polling (`/api/sync`) | Separate Node worker with Horizon SSE | One deployable, free hosting, nothing long-running to babysit. Idempotent ingest makes polling exactly as correct as streaming. SSE remains an upgrade path. |
| ADR-09 | **Neon** for Postgres | Supabase, Railway | Scales to zero and wakes automatically (Supabase free pauses after 7 idle days and needs a manual restore). Branching gives dev/CI databases. FundTrail doesn't need Supabase's auth/storage/realtime extras. |
