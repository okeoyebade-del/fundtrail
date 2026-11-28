# FundTrail · Testing and evidence

Everything below happened on the **Stellar test network** with real transactions you can open yourself. Nothing here is simulated or seeded.

**Demo video:** [`demo/FundTrail-demo.mp4`](../demo/FundTrail-demo.mp4) (6 min 35 s, 1440×900, captions on screen). It's one continuous run of the app, organization sign-up through the public report.

## The demo setup

| | |
|---|---|
| Campaign | **Clean Water for Agege Primary School** (target 250.00 USDC) |
| Campaign ID | `197364ad-a073-47a8-9625-4701c6ccf708` |
| Donation memo | `FT-Z4DX1EMN` |
| Public page | `/c/clean-water-for-agege-primary-school` |
| Organization's receiving account | [`GCL4AA…P3URVO`](https://stellar.expert/explorer/testnet/account/GCL4AA4V4IPSMZTNIIOOY7X4X4EFHPD6XTNX4NAIAHPI6DG7TRP3URVO) (`GCL4AA4V4IPSMZTNIIOOY7X4X4EFHPD6XTNX4NAIAHPI6DG7TRP3URVO`) |
| Donor wallet | [`GCEAPU…6K7SW3`](https://stellar.expert/explorer/testnet/account/GCEAPUHPG7XT42A5REUFIHH4X4PNRRLGV6TSIOH7ZL7BVWKUAB6K7SW3) |
| Supplier paid by the organization | [`GAKNF7…EYT5EK`](https://stellar.expert/explorer/testnet/account/GAKNF7KBLPJAUUWCA7VSVM3KR6SBYUXISBXRBBWNXL44LX7MA3EYT5EK) |
| Asset | USDC issued by Circle on testnet, `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5` |

FundTrail never held any of these keys. The organization and donor wallets were driven by `scripts/testnet/wallet.mjs`, standing in for Freighter or Lobstr.

## Transactions (independently verifiable)

| # | What | Amount | Memo | Stellar transaction | Ledger | FundTrail recorded it as |
|---|---|---|---|---|---|---|
| 1 | Donation | 3.00 USDC | `FT-Z4DX1EMN` | [`be68d32dbbd3…5da63b`](https://stellar.expert/explorer/testnet/tx/be68d32dbbd34d6ace6e4ac3e96b596deb0d58f2ae1e6081a11baa9ddd5da63b) | 5971404 | ✓ Verified, counted toward the campaign |
| 2 | Donation | 4.00 USDC | `FT-Z4DX1EMN` | [`1a5f7edc9845…eb3f11`](https://stellar.expert/explorer/testnet/tx/1a5f7edc984555e10c7d19e31ba34d84f85005af7690926731e2628280eb3f11) | 5971406 | ✓ Verified, counted toward the campaign |
| 3 | Donation | 2.00 USDC | `FT-Z4DX1EMN` | [`898ada061bb9…9ab170`](https://stellar.expert/explorer/testnet/tx/898ada061bb9df0fd239cf49bca3d9e5ee5afa5967bc5bcfc14caf104c9ab170) | 5971408 | ✓ Verified, counted toward the campaign |
| 4 | Payment with **no memo** | 0.50 USDC | none | [`f15c6cc5fe75…2bdce3`](https://stellar.expert/explorer/testnet/tx/f15c6cc5fe7573da913d4a5a11628bbd180453ba7f23281121f008c37f2bdce3) | 5971410 | Unmatched (`MEMO_MISSING`), **not counted** |
| 5 | Disbursement paid on Stellar | 4.00 USDC | none | [`7684cdd3f5f3…8b77bc`](https://stellar.expert/explorer/testnet/tx/7684cdd3f5f39e326139caaaf78df875759e376f04e4b2af838f0ce4f88b77bc) | 5971427 | ✓ Verified disbursement: "Borehole drilling deposit", Agege Drillers Ltd · INV-0042 |
| – | Self-reported disbursement | 1.50 USDC | n/a | none (cash) | n/a | Self-reported, shown separately, never counted as verified |

Full hashes, so you can paste them into any explorer or Horizon (`https://horizon-testnet.stellar.org/transactions/<hash>`):

```
donation 1      be68d32dbbd34d6ace6e4ac3e96b596deb0d58f2ae1e6081a11baa9ddd5da63b
donation 2      1a5f7edc984555e10c7d19e31ba34d84f85005af7690926731e2628280eb3f11
donation 3      898ada061bb9df0fd239cf49bca3d9e5ee5afa5967bc5bcfc14caf104c9ab170
no-memo         f15c6cc5fe7573da913d4a5a11628bbd180453ba7f23281121f008c37f2bdce3
disbursement    7684cdd3f5f39e326139caaaf78df875759e376f04e4b2af838f0ce4f88b77bc
```

**Result on the public dashboard:**
- **Verified in:** 9.00 USDC (3 donations)
- **Verified out:** 4.00 USDC (1 payout)
- **Verified balance:** 5.00 USDC
- **Self-reported spending:** 1.50 USDC, kept apart

The receiving account's on-chain USDC balance is 5.50 USDC, because the no-memo 0.50 USDC is real money that hasn't been attributed to a campaign. FundTrail shows it in the organizer's unmatched queue rather than counting it.

## Duplicate protection

- **The rule:** every incoming payment is stored under its Stellar **operation ID**, which has a `UNIQUE` constraint (`contributions.operation_id`, see `src/db/schema.ts`). Re-reading the same payment from Stellar can never insert a second row. Disbursement transaction hashes are `UNIQUE` too, so one payout can't back two disbursement records.
- **Shown live** (video 3:55): "Re-check full history on Stellar" re-read the account's entire history:
  > Re-read 4 payments from Stellar: 0 new, 4 already recorded (not counted again).
- **Database afterwards:** 4 contribution rows, 4 distinct operation IDs, and the total is still 9.00 USDC.
- **Unit tests:** `src/lib/stellar/ledger.test.ts` covers the verification rules (fake-issuer USDC, XLM, missing or unknown memo and failed transactions are never counted). `src/lib/auth/challenges.test.ts` covers one-time login codes. All 25 tests pass (`npm test`).

## Personal information stays off-chain

- **On Stellar, a donation carries only:** the donor's wallet, the amount, and the campaign memo (`FT-Z4DX1EMN`, 11 characters, random). No names, emails or phone numbers, and the pay page tells donors not to put any in the memo.
- **FundTrail stores about a donor only** what is already public on Stellar: their account, the amount and the transaction. There's no donor name, email or phone column.
- **Organizer details** (name, email, scrypt password hash) live only in Postgres, never on-chain.
- **The only data FundTrail asks to be written on-chain** is the memo, which is the minimum needed to tie a payment to a campaign.

## Requirement checklist

| Requirement | Shown | Where in the code |
|---|---|---|
| An organization can create a fundraising campaign | Video 0:20–1:45 (sign-up with email code → 4-step wizard → *Activate*) | `src/app/console/campaigns/new/Wizard.tsx`, `createCampaignAction` in `src/app/console/actions.ts` |
| Each campaign receives a unique campaign ID | Video 1:20 · ID `197364ad-a073-47a8-9625-4701c6ccf708` | `campaigns.id` (UUID primary key) and `campaigns.ref_code` (`UNIQUE`) |
| A designated Stellar Testnet receiving account can be configured | Video 1:00–1:15: live checks (account active, USDC enabled) and an ownership signature verified against the public key | `checkAccountAction`, `verifyOwnershipAction`, `receiving_accounts` table |
| Donation instructions can be generated | Video 1:45 (`/c/clean-water-for-agege-primary-school/pay`: address, asset, memo, SEP-7 QR) | `src/app/(public)/c/[slug]/pay/page.tsx` |
| A donor can send Testnet USDC to the receiving account | Video 2:15–2:55 · transactions 1–3 above | `scripts/testnet/wallet.mjs donate` |
| The system detects and verifies incoming transactions | Video 3:05–3:20 (*Sync now*: 3 verified, 1 unmatched). The Neon Function `sync` does the same every 15 minutes. | `src/lib/stellar/ledger.ts` (`syncAccount`, `classify`), `functions/sync.ts` |
| Contributions are tied to the correct campaign | Video 3:25 · memo → campaign, account must match | `classify()` in `ledger.ts` |
| Campaign totals update from verified transactions | Video 3:25–3:35 (0.00 → 9.00) | `computeFinancials` in `src/lib/data/financials.ts` |
| Duplicate transactions are not counted twice | Video 3:55–4:25 · re-check output above | `UNIQUE(operation_id)`, `onConflictDoNothing` |
| Organizers can create disbursement records | Video 4:30–5:15 | `recordDisbursementAction` |
| On-chain disbursements can be independently verified | Video 4:45 · transaction 5 above (checked: success, sent from the campaign account, Circle USDC, exact amount, hash not used before) | `checkDisbursementTx` in `ledger.ts` |
| Manual disbursements are clearly distinguished | Video 5:00–5:40 (*Self-reported* badge, dashed style, no explorer link, separate total) | `disbursements.evidence_type`, campaign page tables |
| The transparency dashboard shows accurate records | Video 5:15–5:50 and the receipt at 6:00 | `src/app/(public)/c/[slug]/page.tsx`, `/tx/[hash]` |
| At least three successful Testnet donations are independently verifiable | Transactions 1–3 above, opened on stellar.expert at video 6:10 | |
| The complete workflow is demonstrated end to end | The whole video, 0:00–6:35 | |

## Reproducing it

1. **Create and fund the demo wallets.** Run `node scripts/testnet/setup-wallets.mjs`. It writes `.env.testnet` (git-ignored), funds the wallets with Friendbot and adds the USDC trustlines.
2. **Give the donor test USDC.** Use https://faucet.circle.com (USDC, Stellar Testnet).
3. **Create the campaign.** Sign up at `/signin?mode=signup`, create a campaign, and paste `ORG_PUBLIC` as the receiving account. Get the ownership signature with `node scripts/testnet/wallet.mjs sign "<message shown>"`.
4. **Donate.** Run `node scripts/testnet/wallet.mjs donate 3 <memo>`, then press *Sync now* in the console (or wait for the 15-minute job).
5. **Pay a supplier.** Run `node scripts/testnet/wallet.mjs payout 4`, then paste the printed hash into *Record a disbursement*.
