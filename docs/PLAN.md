# FundTrail — Implementation & Test Plan

> Status: **Draft v2** · Builds what [ARCHITECTURE.md](./ARCHITECTURE.md), [DESIGN.md](./DESIGN.md) and [UI-DESIGN.md](./UI-DESIGN.md) describe. Stack: one Next.js app (UI + API routes) + Neon Postgres + Stellar Testnet. No separate backend, no smart contracts.
>
> Approach: build the **safety-critical core first** (money, matching, verification, dedupe) as pure, fixture-tested code. Then add the chain adapter, the write path, the `/api/sync` route, and finally the UI and motion system. Each milestone has a demoable exit criterion.

---

## 1. Milestones at a glance

```mermaid
flowchart LR
    M0[M0<br/>Foundations] --> M1[M1<br/>Domain core]
    M1 --> M2[M2<br/>Stellar adapter]
    M1 --> M3[M3<br/>Campaigns + accounts]
    M2 --> M4[M4<br/>Donations + sync]
    M3 --> M4
    M4 --> M5[M5<br/>Disbursements]
    M4 --> M6[M6<br/>Transparency dashboard]
    M5 --> M6
    M6 --> M7[M7<br/>Testnet demo + docs]
```

| # | Milestone | Size | Exit criterion (demo) |
|---|-----------|------|-----------------------|
| M0 | Foundations | S | `pnpm i && pnpm dev` runs the Next.js app against the Neon `dev` branch; migrations apply; CI green |
| M1 | Domain core (`src/lib/core`) | M | 100% branch coverage on verifier/matcher/money with Horizon fixtures |
| M2 | Stellar adapter (`src/lib/stellar`) | M | Script can look up a real testnet tx, page through an account's payments by cursor, and build and validate payment XDR |
| M3 | Campaigns, orgs, receiving accounts | M | Organizer creates a campaign, attaches an account (trustline + ownership checks), activates it; sees Campaign ID + memo |
| M4 | Donations + sync | L | Donor pays via wallet (verified in seconds) **and** via raw instructions (verified on the next `/api/sync`); resetting the cursor and re-syncing doesn't change totals |
| M5 | Disbursements | M | Manual, link-hash and pay-&-record disbursements, with correct statuses and verification failure reasons |
| M6 | Transparency dashboard + motion | L | Redesigned public pages per UI-DESIGN §4, evidence drawer, polling live updates + browser ledger/payment streams, CSV/JSON export, trust badges, signature animations, reduced-motion pass |
| M7 | Testnet demo, evidence & docs | M | End-to-end demo script runs; `EVIDENCE.md` lists ≥3 independently verifiable donation hashes |

---

## 2. Milestone detail

### M0 — Foundations
- [ ] `create-next-app` (App Router, TS, Tailwind, `src/`), layout per ARCHITECTURE §7
- [ ] TypeScript strict, ESLint, Prettier, Vitest config shared
- [ ] Neon project `fundtrail`: branches `main` (demo) + `dev`; compute 0.25 CU; copy pooled + direct URLs into `.env.local` (git-ignored) and commit `.env.example`
- [ ] `src/lib/config.ts`: zod-validated env (DESIGN §11), **refuses non-testnet**
- [ ] Prisma with `url = DATABASE_URL` (pooled) and `directUrl = DIRECT_URL`
- [ ] Motion foundation: `motion`, fonts (Bricolage Grotesque / Inter / JetBrains Mono), colour tokens, `MotionProvider`, `template.tsx` (UI-DESIGN §5)
- [ ] Prisma init + first migration (orgs, users, members)
- [ ] GitHub Actions: lint, typecheck, unit, integration (Postgres service container, or a Neon branch per run via `neondatabase/create-branch-action`)
- [ ] `README.md` quickstart

### M1 — Domain core (pure, no I/O)
- [ ] `money`: `parseAmount("25.5") → 255000000n`, `formatUnits`, reject >7 decimals, negatives, exponent notation
- [ ] `refcode`: generate `FT-XXXXXXXX` (Crockford base32, CSPRNG); `parseMemo()` is case-insensitive and trims
- [ ] `evaluateInbound(op, tx, ctx) → Verdict` implementing DESIGN §4.3 (all 9 checks, reason codes, `verification_checks`)
- [ ] `evaluateDisbursement(tx, ops, claim, ctx) → Verdict` implementing DESIGN §5.2
- [ ] `financials`: summary calculation (mirrors the SQL view; used for cross-check tests)
- [ ] **Fixtures:** record real testnet Horizon JSON for: valid payment, path payment, failed tx, wrong issuer "USDC", XLM payment, missing memo, unknown memo, multi-op tx, muxed destination
- [ ] Property tests (fast-check): money round-trip; verdict is deterministic

### M2 — Stellar adapter
- [ ] `ChainClient` interface: `getAccount`, `getTransaction`, `getPaymentsForTx`, `listPayments(account, cursor, limit)` (with `join=transactions`), `submit(xdr)`
- [ ] `HorizonChainClient` with retry/backoff, `Retry-After` handling, timeouts
- [ ] `FakeChainClient` for tests (in-memory ledger)
- [ ] `TxBuilder.donation({source, destination, amount, memo})`: payment op, `MEMO_TEXT`, 5-minute timebounds, base fee from `fee_stats`
- [ ] `TxBuilder.trustline(source)` (donor helper) and `TxBuilder.payout(...)`
- [ ] `inspectSignedXdr()`: decode and assert destination, asset and memo (anti-tamper)
- [ ] `sep7.payUri(...)` + QR rendering
- [ ] `verifySignedMessage(publicKey, nonce, signature)` for ownership proof (match the wallet's `signMessage` format; test against Freighter output)

### M3 — Campaigns, orgs, receiving accounts
- [ ] Auth.js credentials auth; org create; member roles
- [ ] Schema migrations: `receiving_accounts`, `campaigns`, `audit_log` + DB checks
- [ ] Receiving-account onboarding: StrKey validation → `getAccount` exists → USDC trustline with configured issuer → ownership nonce → signature verify → store `attached_at_ledger`
- [ ] Campaign CRUD + status transitions with guards (DESIGN §7.3), all audit-logged
- [ ] Create-campaign wizard UI (DESIGN §9.7)
- [ ] `GET /campaigns/{id}/instructions` + instructions panel + printable card

### M4 — Donations + sync (the heart of the system)
- [ ] Migrations: `chain_operations` (+ immutability trigger), `contributions` (+ partial unique), `donor_details`, cross-table single-claim trigger, `campaign_financials` view
- [ ] `ingestOperation()` exactly as DESIGN §4.2, in one DB transaction
- [ ] PII encryption helper (AES-256-GCM) + key rotation note
- [ ] API: `donations/prepare`, `donations/submit`, `contributions/claim`
- [ ] Donate modal with Stellar Wallets Kit (Freighter first, then xBull/Albedo/Lobstr); pre-flight checks (funded, trustline, balance)
- [ ] `/api/sync` (ARCHITECTURE §5.4): `CRON_SECRET` auth, per-account lease, bounded cursor backfill, pending pass, run budget
- [ ] `POST /campaigns/{id}/refresh` (throttled to 15 s per account) + `GET /campaigns/{id}/updates?since=`
- [ ] External scheduler: cron-job.org job → `GET /api/sync` every 15 min (Neon budget, ARCHITECTURE §8.1)
- [ ] `/api/health` with per-account lag
- [ ] Unmatched queue + attribution action (audited, `organizer_manual`)

### M5 — Disbursements
- [ ] Migration: `disbursements` + checks + partial unique
- [ ] Manual create, link-hash create, and pay-&-record (prepare-payout → wallet sign → submit)
- [ ] Disbursement verifier (inline on create, plus the `/api/sync` pending pass for `NOT_FOUND` up to 30 min)
- [ ] Amount-mismatch UX ("use on-chain amount"), overspend warning, upgrade manual→on-chain, void
- [ ] Outflow detection queue ("unrecorded outgoing payments")

### M6 — Transparency dashboard
- [ ] Landing page redesign (UI-DESIGN §4.1): RevealText hero, CardArc, OrbitRings + live ledger heartbeat, TrailPath coins, live ticker, odometer stats sentence, AudienceWall, HowItWorks scrollytelling
- [ ] Directory (layout-animated filters, TiltCard) + campaign page (UI-DESIGN §4.2) + org profile
- [ ] Financial summary cards (Received / Spent / Balance / Not verified) from `campaign_financials`
- [ ] Contributions and disbursements tables with filters and badges
- [ ] Evidence drawer + `/tx/{hash}` page with the checks list and raw-JSON link
- [ ] Activity timeline (in + out + public audit events)
- [ ] Live updates: polling `/updates` every 10 s + browser-side Horizon payment stream → ghost "Detected · verifying" row → refresh (UI-DESIGN §6.12); badge morph + verified stamp; `aria-live` announcements
- [ ] Money trail (Sankey) tab with solid verified vs dashed self-reported bands
- [ ] Donate modal motion: step transitions, coin flight, stamp, confetti (own donation only)
- [ ] CSV/JSON export
- [ ] Sync-status footer
- [ ] Accessibility pass (axe in Playwright), mobile layout, **reduced-motion pass** (every loop gated), Lighthouse mobile ≥ 90 perf / CLS 0

### M7 — Testnet demo, evidence & docs
- [ ] `scripts/testnet/setup.ts`: create org account + 3–5 donor keypairs, Friendbot, USDC trustlines (keys written to `.secrets/` only, git-ignored)
- [ ] `scripts/testnet/fund-donors.ts`: distribute USDC from a faucet wallet (funded manually at the Circle faucet) to donors
- [ ] `scripts/testnet/donate.ts`: send N donations with campaign memo (plus deliberate edge cases)
- [ ] `scripts/testnet/disburse.ts`: one on-chain payout from the receiving account
- [ ] `docs/EVIDENCE.md` generated by `scripts/testnet/evidence.ts` (template in §5)
- [ ] `docs/DEMO.md` walkthrough + screen recording
- [ ] Check the SDF testnet reset schedule; re-run the seed if a reset happened

---

## 3. Work order inside M4 (highest-risk area)

1. Write `ingestOperation` integration tests **first**, against Testcontainers Postgres and `FakeChainClient`:
   - same op ingested twice → 1 row
   - wallet submit + `/api/sync` race (parallel `Promise.all`) → 1 row, verified
   - two overlapping `/api/sync` runs → lease lets only one process the account; totals unchanged
   - claim with hash of a failed tx → failed
   - pending → expired → failed/NOT_FOUND
   - one tx with 2 payment ops → 2 contributions
   - op claimed by a disbursement can't become a contribution (trigger)
2. Implement until green.
3. Only then wire it to the API routes and `/api/sync`.

---

## 4. Test strategy

| Layer | Tool | What it proves |
|-------|------|----------------|
| Unit | Vitest + recorded Horizon fixtures | Every verification rule and reason code; money parsing; memo parsing |
| Property | fast-check | Amount round-trips; idempotence of the verdict |
| Integration | Vitest + Testcontainers Postgres + FakeChainClient | Dedupe constraints, triggers, the view's math, race safety, status transitions |
| API | Vitest + `next-test-api-route-handler` or supertest | AuthZ scoping, validation, error codes |
| E2E | Playwright (with a mocked wallet signer: a test keypair signs in-page) | Organizer creates and activates a campaign; donor donates; dashboard shows correct badges and totals |
| Live testnet | `scripts/testnet/*` + `pnpm test:live` (opt-in, not in CI by default) | Real Horizon, real USDC, real hashes |

### 4.1 Acceptance matrix (maps to the brief's "Testing and Documentation" list)

| # | Requirement | How we demonstrate it | Test(s) | Evidence artefact |
|---|-------------|------------------------|---------|-------------------|
| A1 | Organization can create a fundraising campaign | Wizard → draft → active | E2E `create-campaign.spec` | Screenshot / recording |
| A2 | Each campaign gets a unique campaign ID | UUIDv7 + unique `ref_code`; create 1,000 in a loop, no collisions | Integration `campaign-ids.test` | Test output |
| A3 | Designated testnet receiving account can be configured | Trustline + ownership checks pass; bad cases rejected (no account, no trustline, wrong issuer trustline, bad signature) | Unit + live `receiving-account.live` | Account explorer link |
| A4 | Donation instructions can be generated | `/instructions` returns address, asset+issuer, memo, SEP-7 URI; QR decodes to the same | Unit `sep7.test`, E2E | Printable card |
| A5 | Donor can send testnet USDC to the receiving account | Wallet flow and raw instructions | E2E (mock signer) + live `donate.ts` | Tx hashes |
| A6 | System detects and verifies incoming transactions | `/api/sync` picks up an external payment (no FundTrail UI used); verdict checks stored | Live `sync-detects.live`; integration sync test with `FakeChainClient` | Evidence drawer with checks |
| A7 | Contributions associated with the correct campaign | Two campaigns on one account, different memos → each credited correctly; missing memo → unmatched | Unit matcher; live two-campaign script | Dashboard showing both |
| A8 | Totals update from verified transactions only | Pending/failed/unmatched/wrong-issuer payments don't move totals; verified ones do | Integration `financials.test`; live edge-case donations | Before/after totals |
| A9 | Duplicates not counted twice | Re-ingest the same op; reset cursor to 0 and re-sync; claim + sync race; overlapping sync runs; reuse a hash for a disbursement | Integration `dedupe.test` (+ live "replay" command) | Totals unchanged after replay |
| A10 | Organizers can create disbursement records | Manual + hash-linked + pay-&-record | E2E `disbursement.spec` | Dashboard |
| A11 | Testnet disbursements independently verified | Payout from receiving account → verified with checks; tampered amount → `AMOUNT_MISMATCH` | Unit `evaluateDisbursement`; live `disburse.ts` | Explorer link |
| A12 | Manual disbursements clearly distinguished | Dashed "Self-reported" badge, no explorer link, separate total; never in the verified sum | E2E asserts badge, text and totals; visual snapshot | Screenshot |
| A13 | Dashboard shows accurate records | Dashboard numbers == SQL view == independent recomputation from Horizon by a script | Live `audit-recompute.ts` (recomputes totals straight from Horizon and diffs) | Diff output = 0 |
| A14 | ≥3 successful testnet donations independently verifiable | 5 demo donations from distinct donor accounts | Live `donate.ts` | `EVIDENCE.md` with Stellar Expert links |
| A15 | Full workflow demonstrable | Campaign → donation → verification → disbursement → transparency | `docs/DEMO.md` script + recording | Recording |
| A16 | PII stays off-chain | Scan all demo tx memos: only `FT-…` patterns; DB `donor_details` encrypted; exports have no PII | Unit (TxBuilder memo is only the ref code), live `pii-scan.ts` | Scan output |

### 4.2 Negative / edge cases to stage on testnet (for A7–A9)

| Case | Expected result |
|------|-----------------|
| Payment with correct memo, Circle USDC | ✓ verified |
| Payment with **no memo** to a shared account | unmatched / `MEMO_MISSING` → organizer attributes → verified (organizer-attributed) |
| Payment with memo `FT-ZZZZZZZZ` (unknown) | unmatched / `MEMO_UNKNOWN` |
| "USDC" from a self-issued fake issuer | unmatched / `ASSET_NOT_ACCEPTED`, not attributable |
| XLM payment | unmatched / `ASSET_NOT_ACCEPTED` |
| Hash claimed for a tx to a different address | failed / `DEST_MISMATCH` |
| Tx that failed on-chain (e.g. underfunded, submitted with skip-validation) | failed / `TX_FAILED` |
| Same hash claimed twice + seen by `/api/sync` | one contribution |
| Disbursement hash with amount entered wrong | failed / `AMOUNT_MISMATCH` |
| Disbursement re-using a hash already used | rejected / `ALREADY_CLAIMED` |

---

## 5. `docs/EVIDENCE.md` template (generated in M7)

```markdown
# FundTrail Testnet Evidence — generated 2026-MM-DD HH:MM UTC

Network: Stellar Testnet · Horizon: https://horizon-testnet.stellar.org
USDC issuer: GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5

## Campaign
- Campaign ID: 0193a4e2-…
- Memo / ref code: FT-7K3Q9XQ2
- Receiving account: G… — https://stellar.expert/explorer/testnet/account/G…

## Verified donations
| # | Tx hash | Amount | From | Ledger / time | Explorer |
|---|---------|--------|------|---------------|----------|
| 1 | … | 25.00 USDC | G…  | … | https://stellar.expert/explorer/testnet/tx/… |
| 2 | … |
| 3 | … |

## Disbursements
| # | Evidence | Amount | Purpose | Tx hash | Status |
|---|----------|--------|---------|---------|--------|
| 1 | on-chain | 30.00 | … | … | Verified on-chain |
| 2 | manual   | 10.00 | … | —  | Self-reported |

## Independent recomputation (audit-recompute.ts)
Horizon-derived verified total: 75.0000000 · FundTrail dashboard: 75.0000000 · Δ = 0
```

---

## 6. Demo script (≈8 minutes) — `docs/DEMO.md`

1. **Setup (pre-recorded or live):** run `scripts/testnet/setup.ts`, which funds the org receiving account and 3 donors.
2. **Organizer:** sign up → create org → "Clean Water Borehole" wizard → attach receiving account (show trustline ✓, sign ownership in Freighter ✓) → activate → show **Campaign ID** and memo `FT-…`.
3. **Donation instructions:** open the donate page, show the address/asset/memo, SEP-7 QR and printable card.
4. **Donor 1 (wallet flow):** Freighter → 25 USDC → pending ⏳ → verified ✓ live on the dashboard.
5. **Donors 2 & 3 (outside FundTrail):** run `donate.ts`, which sends payments with the memo straight to Horizon → the campaign page is open, so the browser stream shows "Detected · verifying" → refresh → verified (or trigger `/api/sync`).
6. **Edge cases:** send a no-memo payment → appears in the unmatched queue → attribute it; send a fake-issuer "USDC" → not attributable; reset the cursor to 0 and re-run `/api/sync` → totals unchanged.
7. **Disbursements:** pay-&-record 30 USDC to a vendor account → verified on-chain; add a manual 10 USDC "cash for transport" → self-reported.
8. **Reviewer view:** log out → campaign page → Received / Spent / Balance / Not verified → open the evidence drawer → "Open in Stellar Expert" → export CSV → run `audit-recompute.ts` → Δ = 0.

---

## 7. Definition of done (whole project)

- All A1–A16 rows have a passing test **and** an evidence artefact.
- `pnpm test` (unit + integration) is green in CI; `pnpm test:live` is green on testnet on the demo day.
- No secret keys in the repo; `.secrets/` is git-ignored; `PII_ENCRYPTION_KEY` comes from env.
- README: quickstart, env reference, how to get testnet XLM/USDC, how verification works (links to DESIGN §4.3 / §5.2).
- `EVIDENCE.md` and `DEMO.md` are committed and dated, with a note about testnet resets.

---

## 8. Open questions (defaults assumed — change if needed)

| # | Question | Default in this plan |
|---|----------|----------------------|
| Q1 | Can several campaigns share one receiving account? | **Yes**, routed by memo; an exclusive account also attributes memo-less payments |
| Q2 | Should a campaign stop counting payments when it is paused or closed? | **No.** Record and count them, with a visible flag (ADR-06) |
| Q3 | Is the headline balance verified-only? | **Yes**, verified in − verified out; the self-reported figure is shown separately (ADR-07) |
| Q4 | Organizer auth method | **Decided:** email + password, then a 6-digit email code on every sign-in (Resend, SMTP fallback). Wallet used only for ownership proof and payouts. |
| Q5 | Should donors be able to give from an exchange (memo required)? | Out of scope (testnet only) |
| Q6 | Allow non-USDC donations (XLM)? | **No.** Recorded as unmatched/not accepted, never counted |
| Q7 | Hosting target | **Decided:** Vercel (Next.js app) + Neon (Postgres) + cron-job.org (15-min `/api/sync`) |
| Q8 | Motion intensity | **Decided:** heavy and expressive on landing and celebratory moments; calm on data tables and anything self-reported (UI-DESIGN §2.1) |
