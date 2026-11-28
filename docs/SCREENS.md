# FundTrail — Screen Inventory

> Visual designs: [FundTrail — Screen Designs canvas](https://claude.ai/artifact/JmpskK6t7zF3BQMNzgkJkD) (private until shared). Identity and motion: [UI-DESIGN.md](./UI-DESIGN.md). Flows and rules: [DESIGN.md](./DESIGN.md).

21 screens in 4 groups. "Req" maps each screen to the brief's sections (1 Campaign & donation · 2 Stellar & disbursements · 3 Dashboard · 4 Testing/demo).

## 1 · Public site (no login)

| # | Screen | Route | Key content | Req |
|---|--------|-------|-------------|-----|
| P1 | Landing | `/` | Live ledger bar, hero + card arc + money trail, verified-donation ticker, totals sentence, audience chooser, featured grid, "How verification works", verified vs self-reported explainer | 3 |
| P2 | Campaign directory | `/campaigns` | Search, status + cause filters, cards with verified-only progress, paused state, skeleton loading | 3 |
| P3 | Campaign page | `/c/[slug]` | Title, purpose, target, status, Campaign ID + memo copy, funding panel, donate entry points, Received / Spent / Verified balance / Not verified, contributions table (verified, pending, detected-verifying, organizer-attributed, failed), disbursements table (verified, self-reported, verification failed), public activity | 1, 2, 3 |
| P4 | Money trail tab | `/c/[slug]?tab=trail` | Sankey-style flow: donors → campaign → payouts and balance; solid = verified, dashed = self-reported; reconciliation box | 3 |
| P5 | Evidence | `/tx/[hash]` | Verified receipt (all fields, 6 checks, explorer + raw Horizon JSON, stored evidence); self-reported card; failed-verification card with reason | 2, 3 |
| P6 | Organization profile | `/org/[slug]` | Org totals (verified in/out, self-reported), campaigns, receiving accounts with ownership status, public activity | 3 |

## 2 · Donate flow

| # | Screen | Key content | Req |
|---|--------|-------------|-----|
| D1 | Amount | Amount chips, optional private name/email + "show my name", connected wallet with balance and trustline status, privacy note | 1 |
| D2 | Sign & submit | Wallet → campaign trail with coin animation, tx summary (to, asset + issuer, memo, fee), live step list | 1, 2 |
| D3 | Verified | Stamp, confetti (own donation only), tx hash, total before → after, evidence + explorer links | 1, 2, 4 |
| D4 | Any-wallet instructions | Network, address, asset + issuer, required memo, SEP-7 QR + link, testnet funding help, "Already paid? Check your transaction" | 1 |
| D5 | Printable card | A4 card with QR, address, asset, memo, campaign link and ID | 1 |

## 3 · Organizer console

| # | Screen | Key content | Req |
|---|--------|-------------|-----|
| C1 | Sign in | Email + password; non-custodial promises | — |
| C2 | Console home | Needs-attention cards (unmatched, unrecorded outflow, verification failed), totals, campaigns table, sync health + "Sync now" | 1, 2 |
| C3 | New campaign · 3 Receiving account | Pick or add a G… account; checks: exists, USDC trustline, ownership signature | 1 |
| C4 | New campaign · 4 Review | Generated Campaign ID + memo, summary, instructions preview, Activate / Keep as draft | 1 |
| C5 | Manage campaign | Status control (active/paused/closed), totals, recent contributions, disbursements, share instructions, audited details edit | 1, 2 |
| C6 | Record disbursement | Amount, purpose, recipient reference, date; evidence: paste hash / pay from wallet / self-reported (warning + dashed preview) | 2 |
| C7 | Receiving account | Unmatched queue (memo missing, unknown memo, fake-issuer asset not assignable), unrecorded outflows | 1, 2 |

Wizard steps 1 (Basics) and 2 (Target) are plain forms using the same layout as C3, so they weren't drawn separately.

## 4 · Mobile

| # | Screen | Key content |
|---|--------|-------------|
| M1 | Campaign | Cover, funding card, ID/memo chips, section pills, 2×2 summary, contribution + disbursement lists, sticky Donate bar |
| M2 | Donate sheet | Bottom sheet with amount chips, private name, connected wallet, sign button, any-wallet link |
| M3 | Verified | Check, stamp, confetti, tx summary, evidence button |

## Photography

All photos are from Unsplash under the free Unsplash License (commercial use allowed, no attribution required; credit photographers where it's easy). No Unsplash+, Getty or iStock images are used. In the real app, organizers upload their own campaign cover. The generative gradient cover (UI-DESIGN §3.3) is only the fallback when they don't.

| Use | Unsplash photo id |
|-----|-------------------|
| Clean Water Borehole (main sample campaign) | `photo-1760873059715-7c7cfbe2a2c6` |
| School Meals Q1 | `photo-1617056239820-8ce90ba48193` |
| Flood Relief Kits | `photo-1592300883927-7424bae4f1d9` |
| Community Library | `photo-1632215861513-130b66fe97f4` |
| Clinic Solar Panels | `photo-1671917057421-677f9cd99721` |
| Laptops for 20 Students | `photo-1541178735493-479c1a27ed24` |
| Well Rehabilitation / org banner | `photo-1520254553641-2eed4cf2ef26` |
| Sign-in panel | `photo-1521493959102-bdd6677fdd81` |

## States covered across screens

Contribution: pending · detected-verifying · verified · organizer-attributed · failed · unmatched (memo missing / unknown memo / asset not accepted).
Disbursement: verified on-chain · self-reported · verification failed (amount mismatch) · unrecorded outflow.
Campaign: draft · active · paused · closed.
