/**
 * Deterministic sample data for building the UI before the Neon database is connected.
 * Everything here is fictional. Generated with a seeded PRNG so server and client always agree.
 * Replaced by Prisma queries in src/lib/data/db.ts once DATABASE_URL is set.
 */
import { usdc } from "@/lib/money";
import type {
  ActivityEvent,
  Campaign,
  Contribution,
  Disbursement,
  Organization,
  Outflow,
  ReceivingAccount,
  VerificationCheck,
} from "@/lib/types";

/* ---------- seeded helpers ---------- */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(20261128);
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rng() * xs.length)];
const HEX = "0123456789abcdef";
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const randFrom = (alphabet: string, n: number) => Array.from({ length: n }, () => alphabet[Math.floor(rng() * alphabet.length)]).join("");
const hash = (head = "", tail = "") => head + randFrom(HEX, 64 - head.length - tail.length) + tail;
const gkey = (head = "", tail = "") => "G" + head + randFrom(B32, 55 - head.length - tail.length) + tail;

const NOW = Date.parse("2026-11-28T10:44:00Z");
const LEDGER_NOW = 1234567;
const minutesAgo = (m: number) => new Date(NOW - m * 60_000).toISOString();
const ledgerAt = (iso: string) => LEDGER_NOW - Math.round((NOW - Date.parse(iso)) / 5500);

export const USDC_ISSUER = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";

export const VERIFIED_CHECKS: VerificationCheck[] = [
  { label: "Confirmed on the Stellar network", ok: true },
  { label: "Sent to this campaign's receiving account", ok: true },
  { label: "USDC from the accepted issuer", ok: true },
  { label: "Amount greater than zero", ok: true },
  { label: "Memo matches the campaign", ok: true },
  { label: "Not counted anywhere else", ok: true },
];

/* ---------- organizations ---------- */
export const organizations: Organization[] = [
  { id: "org_iwt", slug: "ikorodu-water-trust", name: "Ikorodu Water Trust", initials: "IW", about: "Community-run water projects in Ikorodu, Lagos State.", location: "Ikorodu, Lagos", joined: "2026-11-02T09:00:00Z", cover: "/images/well.jpg" },
  { id: "org_feed", slug: "feedlagos", name: "FeedLagos", initials: "FL", about: "Hot school lunches for public primary schools across Lagos.", location: "Lagos Island", joined: "2026-10-12T09:00:00Z", cover: "/images/meals.jpg" },
  { id: "org_relief", slug: "reliefnow", name: "ReliefNow", initials: "RN", about: "Rapid relief kits for families hit by seasonal floods.", location: "Lokoja, Kogi", joined: "2026-10-20T09:00:00Z", cover: "/images/flood.jpg" },
  { id: "org_yaba", slug: "yaba-readers-club", name: "Yaba Readers Club", initials: "YR", about: "Free neighbourhood libraries and reading hours for kids.", location: "Yaba, Lagos", joined: "2026-10-30T09:00:00Z", cover: "/images/library.jpg" },
  { id: "org_ogun", slug: "ogun-health-collective", name: "Ogun Health Collective", initials: "OH", about: "Keeping rural clinics powered and open after dark.", location: "Abeokuta, Ogun", joined: "2026-11-10T09:00:00Z", cover: "/images/solar.jpg" },
  { id: "org_makoko", slug: "makoko-code-lab", name: "Makoko Code Lab", initials: "MC", about: "Coding classes and laptops for students in Makoko.", location: "Makoko, Lagos", joined: "2026-09-28T09:00:00Z", cover: "/images/laptops.jpg" },
];

/* ---------- receiving accounts ---------- */
export const receivingAccounts: ReceivingAccount[] = [
  { id: "acc_iwt", orgId: "org_iwt", publicKey: gkey("CF4", "Q7XK"), label: "Main water fund", trustlineOk: true, ownershipVerified: true, onchainBalance: usdc(880).toString(), lastSyncedAt: minutesAgo(3) },
  { id: "acc_feed", orgId: "org_feed", publicKey: gkey("FDL", "M3AL"), label: "Meals fund", trustlineOk: true, ownershipVerified: true, onchainBalance: "0", lastSyncedAt: minutesAgo(2) },
  { id: "acc_relief", orgId: "org_relief", publicKey: gkey("RLF", "K1TS"), label: "Relief account", trustlineOk: true, ownershipVerified: true, onchainBalance: "0", lastSyncedAt: minutesAgo(4) },
  { id: "acc_yaba", orgId: "org_yaba", publicKey: gkey("YBR", "B00K"), label: "Library fund", trustlineOk: true, ownershipVerified: true, onchainBalance: "0", lastSyncedAt: minutesAgo(1) },
  { id: "acc_ogun", orgId: "org_ogun", publicKey: gkey("OGN", "S0LR"), label: "Clinic power fund", trustlineOk: true, ownershipVerified: true, onchainBalance: "0", lastSyncedAt: minutesAgo(5) },
  { id: "acc_makoko", orgId: "org_makoko", publicKey: gkey("MKK", "C0DE"), label: "Laptop fund", trustlineOk: true, ownershipVerified: true, onchainBalance: "0", lastSyncedAt: minutesAgo(2) },
];

/* ---------- campaigns ---------- */
export const campaigns: Campaign[] = [
  {
    id: "0193a4e2-7c1d-7b9a-9f1e-5c2d8a1b3e40", slug: "clean-water-borehole", refCode: "FT-7K3Q9XQ2", orgId: "org_iwt",
    title: "Clean Water Borehole — Ikorodu",
    purpose: "Drill and equip one borehole serving about 400 households in Ikorodu.",
    story: "Families on this street walk 40 minutes to the nearest clean water source. This campaign covers the drilling deposit, the pump and storage tank, and the site survey. Every payout is published below, with its Stellar transaction wherever one exists.",
    category: "Water", location: "Ikorodu, Lagos State", target: usdc(5000).toString(), status: "active", receivingAccountId: "acc_iwt",
    cover: "/images/water.jpg", coverAlt: "Children gathered at a village hand pump", createdAt: "2026-11-10T15:00:00Z", endsAt: "2027-01-31T23:59:00Z", featured: true,
  },
  {
    id: "0193a4e2-81aa-7f00-8a11-2b6c0e9d4f12", slug: "school-meals-q1", refCode: "FT-4H8MZP2C", orgId: "org_feed",
    title: "School Meals Q1", purpose: "Fund one hot lunch a day for 600 pupils for the first school term.",
    story: "A full stomach keeps children in class. Each 5 USDC covers a week of lunches for one pupil, bought from local cooks near each school.",
    category: "Education", location: "Lagos Island", target: usdc(5000).toString(), status: "active", receivingAccountId: "acc_feed",
    cover: "/images/meals.jpg", coverAlt: "Smiling schoolgirls in green and yellow uniforms", createdAt: "2026-10-14T09:00:00Z", endsAt: "2027-03-31T23:59:00Z",
  },
  {
    id: "0193a4e2-8f3c-7d21-b9a0-44e1f7c2a903", slug: "flood-relief-kits", refCode: "FT-9RW2KD5V", orgId: "org_relief",
    title: "Flood Relief Kits", purpose: "Assemble 200 relief kits: water purification tablets, mosquito nets and dry food.",
    story: "When the river rises, families lose everything in a night. Kits are packed in Lokoja and delivered by boat to the worst-hit streets.",
    category: "Relief", location: "Lokoja, Kogi State", target: usdc(2000).toString(), status: "paused", receivingAccountId: "acc_relief",
    cover: "/images/flood.jpg", coverAlt: "A boat moving through a flooded street", createdAt: "2026-10-22T09:00:00Z", endsAt: null,
  },
  {
    id: "0193a4e2-9b77-7a5e-a3c4-1d9e8f6b7c54", slug: "community-library", refCode: "FT-3TBX7NQ8", orgId: "org_yaba",
    title: "Community Library", purpose: "Stock a free neighbourhood library with 1,500 books and run weekly reading hours.",
    story: "The nearest public library is two buses away. We are turning a donated shopfront into a reading room the whole street can use.",
    category: "Education", location: "Yaba, Lagos", target: usdc(2000).toString(), status: "active", receivingAccountId: "acc_yaba",
    cover: "/images/library.jpg", coverAlt: "A girl reading aloud to her classmates", createdAt: "2026-11-01T09:00:00Z", endsAt: "2027-02-28T23:59:00Z",
  },
  {
    id: "0193a4e2-a4d0-7c33-9e5b-7f2a1c8d0e65", slug: "clinic-solar-panels", refCode: "FT-6PJC4WEA", orgId: "org_ogun",
    title: "Clinic Solar Panels", purpose: "Install rooftop solar and batteries so the clinic can deliver babies safely at night.",
    story: "Power cuts mean midwives work by phone torch. A 5 kW solar system with storage keeps the lights, fridge and oxygen running.",
    category: "Health", location: "Abeokuta, Ogun State", target: usdc(3000).toString(), status: "active", receivingAccountId: "acc_ogun",
    cover: "/images/solar.jpg", coverAlt: "Solar panels on a clinic rooftop", createdAt: "2026-11-12T09:00:00Z", endsAt: "2027-02-15T23:59:00Z",
  },
  {
    id: "0193a4e2-b1e9-7e44-8c6d-3a5b9f0e1d76", slug: "laptops-for-students", refCode: "FT-8DNV3YQ6", orgId: "org_makoko",
    title: "Laptops for 20 Students", purpose: "Buy 20 refurbished laptops for our coding class, plus a year of internet.",
    story: "Our students learn to code on two shared machines. With their own laptops they can practise every evening and build real projects.",
    category: "Education", location: "Makoko, Lagos", target: usdc(6000).toString(), status: "active", receivingAccountId: "acc_makoko",
    cover: "/images/laptops.jpg", coverAlt: "A student working on a laptop", createdAt: "2026-09-30T09:00:00Z", endsAt: "2026-12-20T23:59:00Z",
  },
  {
    id: "0193a4e2-c8f2-7b55-9d7e-5c6d0a1f2e87", slug: "well-rehabilitation-agric", refCode: "FT-2M8WQ4TR", orgId: "org_iwt",
    title: "Well Rehabilitation — Agric", purpose: "Repair and re-line the community well on Agric Road.",
    story: "The old well collapsed in the rains. We re-lined it, fitted a new hand pump and built a concrete apron to keep it clean.",
    category: "Water", location: "Agric, Ikorodu", target: usdc(1500).toString(), status: "closed", receivingAccountId: "acc_iwt",
    cover: "/images/well.jpg", coverAlt: "Girls carrying water containers home", createdAt: "2026-11-02T09:00:00Z", endsAt: "2026-11-25T23:59:00Z",
  },
  {
    id: "0193b7f1-2a4c-7e10-8d3b-91c6e0f4a7d2", slug: "rainwater-tanks-schools", refCode: "FT-9QJ3R7KD", orgId: "org_iwt",
    title: "Rainwater Tanks for Schools", purpose: "Install 5 rainwater harvesting tanks at public primary schools in Ikorodu.",
    story: "Draft.", category: "Water", location: "Ikorodu, Lagos State", target: usdc(2500).toString(), status: "draft", receivingAccountId: "acc_iwt",
    cover: "/images/wall-w5.jpg", coverAlt: "A child smiling outdoors", createdAt: "2026-11-27T09:00:00Z", endsAt: "2027-02-28T23:59:00Z",
  },
];

/* ---------- contributions ---------- */
const NAMES = ["Ada O.", "Kemi A.", "Tunde B.", "Chioma E.", "Ifeoma N.", "Segun K.", "Bisi F.", "Emeka U.", "Zainab M.", "Femi L.", "Ngozi P.", "Dayo S."];
const AMOUNTS = [5, 10, 10, 15, 20, 25, 25, 25, 30, 40, 50, 50, 75, 100, 150, 200];

function amountsSumming(total: number, count: number): number[] {
  const xs = Array.from({ length: count }, () => pick(AMOUNTS));
  let sum = xs.reduce((a, b) => a + b, 0);
  let guard = 0;
  while (sum !== total && guard++ < 10_000) {
    const i = Math.floor(rng() * count);
    if (sum < total) { xs[i] += 5; sum += 5; }
    else if (xs[i] > 5) { xs[i] -= 5; sum -= 5; }
  }
  return xs;
}

const contributionsList: Contribution[] = [];
let cid = 0;
function addContribution(c: Omit<Contribution, "id" | "assetIssuer" | "ledger" | "checks" | "operationId"> & Partial<Pick<Contribution, "checks" | "ledger" | "operationId">>) {
  contributionsList.push({
    id: `ctr_${++cid}`,
    assetIssuer: USDC_ISSUER,
    operationId: c.operationId ?? (c.status === "pending" ? null : String(5300183245200000 + cid * 4097)),
    ledger: c.ledger ?? (c.status === "pending" ? null : ledgerAt(c.closedAt)),
    checks: c.checks ?? (c.status === "verified" ? VERIFIED_CHECKS : []),
    ...c,
  });
}

const PLAN: Array<{ id: string; acc: string; total: number; count: number; spanMinutes: number; startAgo: number }> = [
  { id: campaigns[0].id, acc: "acc_iwt", total: 1240 - 185, count: 37 - 4, spanMinutes: 25_000, startAgo: 60 * 30 },
  { id: campaigns[1].id, acc: "acc_feed", total: 3550, count: 112, spanMinutes: 60_000, startAgo: 9 },
  { id: campaigns[2].id, acc: "acc_relief", total: 600, count: 14, spanMinutes: 50_000, startAgo: 9_000 },
  { id: campaigns[3].id, acc: "acc_yaba", total: 960, count: 41, spanMinutes: 38_000, startAgo: 3 },
  { id: campaigns[4].id, acc: "acc_ogun", total: 360, count: 9, spanMinutes: 22_000, startAgo: 50 },
  { id: campaigns[5].id, acc: "acc_makoko", total: 5280, count: 203, spanMinutes: 80_000, startAgo: 1 },
  { id: campaigns[6].id, acc: "acc_iwt", total: 1740, count: 58, spanMinutes: 30_000, startAgo: 60 * 24 * 4 },
];

for (const plan of PLAN) {
  const camp = campaigns.find((c) => c.id === plan.id)!;
  const amounts = amountsSumming(plan.total, plan.count);
  amounts.forEach((amt, i) => {
    const ago = plan.startAgo + Math.round(((i + rng()) / plan.count) * plan.spanMinutes);
    const named = rng() < 0.35;
    addContribution({
      campaignId: plan.id, receivingAccountId: plan.acc, txHash: hash(), status: "verified", statusReason: null,
      attribution: "memo", sourceAccount: gkey(), amount: usdc(amt).toString(), displayName: named ? pick(NAMES) : null,
      memo: camp.refCode, closedAt: minutesAgo(ago),
    });
  });
}

// Hand-placed rows for the main sample campaign (match the design)
const cw = campaigns[0];
addContribution({ campaignId: cw.id, receivingAccountId: "acc_iwt", txHash: hash("e81c90a7", "f2c4a0"), status: "pending", statusReason: "DETECTED_VERIFYING", attribution: null, sourceAccount: gkey("BT2", "9PLA"), amount: usdc(20).toString(), displayName: null, memo: cw.refCode, closedAt: minutesAgo(0) });
addContribution({ campaignId: cw.id, receivingAccountId: "acc_iwt", txHash: hash("9f3ac21e", "be51c21"), status: "verified", statusReason: null, attribution: "memo", sourceAccount: gkey("DXA", "K2QE"), amount: usdc(25).toString(), displayName: null, memo: cw.refCode, closedAt: minutesAgo(2) });
addContribution({ campaignId: cw.id, receivingAccountId: "acc_iwt", txHash: hash("1b7e44c0", "6e104d"), status: "verified", statusReason: null, attribution: "memo", sourceAccount: gkey("AQ7", "PL2M"), amount: usdc(50).toString(), displayName: "Ada O.", memo: cw.refCode, closedAt: minutesAgo(89) });
addContribution({ campaignId: cw.id, receivingAccountId: "acc_iwt", txHash: hash("77ac1f02", "c0e90"), status: "verified", statusReason: null, attribution: "organizer_manual", sourceAccount: gkey("DXA", "K2QE"), amount: usdc(10).toString(), displayName: null, memo: null, closedAt: minutesAgo(16 * 60 + 41) });
addContribution({ campaignId: cw.id, receivingAccountId: "acc_iwt", txHash: hash("3c55e0a9", "41b18"), status: "failed", statusReason: "TX_FAILED", attribution: null, sourceAccount: gkey("CR9", "W0LF"), amount: usdc(15).toString(), displayName: null, memo: cw.refCode, closedAt: minutesAgo(20 * 60 + 24), checks: [{ label: "Confirmed on the Stellar network", ok: false }] });
addContribution({ campaignId: cw.id, receivingAccountId: "acc_iwt", txHash: hash("a90fb3d1", "772d7"), status: "verified", statusReason: null, attribution: "memo", sourceAccount: gkey("KMA", "9X2P"), amount: usdc(100).toString(), displayName: "Kemi A.", memo: cw.refCode, closedAt: minutesAgo(2 * 24 * 60 + 113) });

// Unmatched payments on the Ikorodu account (never counted until assigned)
addContribution({ campaignId: null, receivingAccountId: "acc_iwt", txHash: hash("b2e4d917", "0aa71"), status: "unmatched", statusReason: "MEMO_MISSING", attribution: null, sourceAccount: gkey("HN4", "R8TA"), amount: usdc(12).toString(), displayName: null, memo: null, closedAt: minutesAgo(26 * 60 + 5) });
addContribution({ campaignId: null, receivingAccountId: "acc_iwt", txHash: hash("0b9d55f3", "e2aa1"), status: "unmatched", statusReason: "MEMO_UNKNOWN", attribution: null, sourceAccount: gkey("CKE", "77RA"), amount: usdc(40).toString(), displayName: null, memo: "FT-ZZZZZZZZ", closedAt: minutesAgo(46 * 60 + 4) });
addContribution({ campaignId: null, receivingAccountId: "acc_iwt", txHash: hash("4e12aa08", "92c07"), status: "unmatched", statusReason: "ASSET_NOT_ACCEPTED", attribution: null, sourceAccount: gkey("BAD", "0001"), amount: usdc(500).toString(), displayName: null, memo: cw.refCode, closedAt: minutesAgo(73 * 60 + 33), assetIssuer: gkey("ABC", "FAKE") } as Contribution);

export const contributions = contributionsList.sort((a, b) => Date.parse(b.closedAt) - Date.parse(a.closedAt));

/* ---------- disbursements ---------- */
const onchain = (campaignId: string, amount: number, purpose: string, ref: string, day: string, hashHead: string, hashTail: string, extra: Partial<Disbursement> = {}): Disbursement => {
  const closedAt = `${day}T11:32:00Z`;
  return {
    id: `dsb_${hashHead}`, campaignId, amount: usdc(amount).toString(), purpose, recipientReference: ref, recipientAccount: gkey(),
    disbursedOn: `${day}T00:00:00Z`, evidenceType: "onchain", txHash: hash(hashHead, hashTail), verification: "verified", verificationReason: null,
    onchainAmount: usdc(amount).toString(), ledger: ledgerAt(closedAt), closedAt,
    checks: [
      { label: "Confirmed on the Stellar network", ok: true },
      { label: "Sent from this campaign's account", ok: true },
      { label: "USDC from the accepted issuer", ok: true },
      { label: "Amount matches the record", ok: true },
      { label: "Not claimed by any other record", ok: true },
    ],
    editCount: 0, ...extra,
  };
};
const manual = (campaignId: string, amount: number, purpose: string, ref: string, day: string, editCount = 0): Disbursement => ({
  id: `dsb_m_${campaignId.slice(-4)}_${amount}`, campaignId, amount: usdc(amount).toString(), purpose, recipientReference: ref, recipientAccount: null,
  disbursedOn: `${day}T00:00:00Z`, evidenceType: "manual", txHash: null, verification: "not_applicable", verificationReason: null,
  onchainAmount: null, ledger: null, closedAt: null, checks: [], editCount,
});

export const disbursements: Disbursement[] = [
  onchain(cw.id, 500, "Drilling deposit", "Acme Drilling Ltd · INV-2291", "2026-11-20", "a1c3e5f7", "0b77f"),
  onchain(cw.id, 300, "Pump and storage tank", "PumpCo Nigeria · PO-118", "2026-11-24", "5de0a4c2", "e991b"),
  manual(cw.id, 150, "Site survey (paid in cash)", "Surveyor · receipt #7", "2026-11-25", 1),
  {
    ...onchain(cw.id, 80, "Transport of rig", "Lagos Haulage · INV-55", "2026-11-26", "c72e8d10", "4a118"),
    verification: "failed", verificationReason: "AMOUNT_MISMATCH", onchainAmount: usdc(60).toString(),
    checks: [
      { label: "Confirmed on the Stellar network", ok: true },
      { label: "Sent from this campaign's account", ok: true },
      { label: "USDC from the accepted issuer", ok: true },
      { label: "Amount: entered 80.00, on-chain 60.00", ok: false },
    ],
  },
  onchain(campaigns[1].id, 1200, "October lunches, 6 schools", "Mama Put Collective · INV-0931", "2026-11-03", "88f1c0aa", "1d3e2"),
  onchain(campaigns[1].id, 800, "November lunches, 4 schools", "Mama Put Collective · INV-1022", "2026-11-21", "6a20d4b9", "77c01"),
  manual(campaigns[2].id, 90, "Boat hire for delivery", "Lokoja Boatmen Union · receipt 14", "2026-11-08"),
  onchain(campaigns[3].id, 300, "First 400 books", "Booknook Distributors · INV-77", "2026-11-18", "3f9a6e21", "c4d50"),
  onchain(campaigns[5].id, 4000, "16 refurbished laptops", "ReTech Lagos · INV-3310", "2026-11-15", "d40e7b1c", "9e2a6"),
  onchain(campaigns[6].id, 1300, "Well lining and hand pump", "Agric Builders · INV-501", "2026-11-22", "b8c2f9d4", "0e11a"),
];

/* ---------- outflows not yet recorded ---------- */
export const outflows: Outflow[] = [
  { id: "out_1", receivingAccountId: "acc_iwt", txHash: hash("f60b2e93", "7d3c4"), to: gkey("HAU", "LL55"), amount: usdc(45).toString(), closedAt: minutesAgo(18 * 60 + 2) },
];

/* ---------- activity / audit ---------- */
export const editEvents: ActivityEvent[] = [
  { id: "evt_1", campaignId: cw.id, kind: "edit", text: "Target changed from 4,000.00 to 5,000.00 USDC by the owner", at: "2026-11-12T09:30:00Z" },
  { id: "evt_2", campaignId: cw.id, kind: "status", text: "Campaign activated after receiving-account ownership was verified", at: "2026-11-10T15:00:00Z" },
  { id: "evt_3", campaignId: campaigns[2].id, kind: "status", text: "Campaign paused by the organizer while kits are delivered", at: "2026-11-20T08:00:00Z" },
  { id: "evt_4", campaignId: campaigns[6].id, kind: "status", text: "Campaign closed after reaching its goal", at: "2026-11-25T18:00:00Z" },
];

export const SYNC = { ledger: LEDGER_NOW, now: new Date(NOW).toISOString() };
