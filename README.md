# FundTrail

Transparent fundraising on Stellar. Donors give in USDC, every donation is verified on-chain and counted once, and every payout gets a public receipt. Verified records and organizer self-reported records are never mixed.

**Demo:** [video walkthrough](demo/FundTrail-demo.mp4) · [testnet evidence with transaction hashes](docs/EVIDENCE.md)

Docs: [Architecture](docs/ARCHITECTURE.md) · [Design](docs/DESIGN.md) · [UI & motion](docs/UI-DESIGN.md) · [Screens](docs/SCREENS.md) · [Plan](docs/PLAN.md)

## Run it

```bash
pnpm install
cp .env.example .env.local   # optional for now; defaults work
pnpm dev                     # http://localhost:3000
pnpm test                    # unit tests (money, memo codes, verification rules, login codes)
pnpm build && pnpm start     # production build
```

## Stack

Next.js 16 (App Router, Cache Components, server actions) · React 19 · Tailwind CSS 4 · Motion · TypeScript · Neon Postgres via Drizzle · Neon Functions (15-minute Stellar sync) · Neon Realtime · Stellar Horizon. No smart contracts; FundTrail never holds keys.

## Where things live

```
src/app/(public)/        landing, /campaigns, /c/[slug], /c/[slug]/pay, /tx/[hash], /org/[slug]
src/app/console/         organizer console: home, campaigns, new-campaign wizard, disbursements, receiving accounts
src/app/signin/          organizer sign-in
src/components/motion/   animation primitives (card arc, money trail, odometer, orbit rings, scrollytelling…)
src/components/trust/    status badges, checks list, verified stamp, copy button
src/lib/data/            data access layer (sample data today → Neon/Prisma next)
src/lib/money.ts         exact bigint USDC math (never floats)
src/lib/donate/client.ts donation flow client (simulated today → wallet + API next)
```

## Status

- ✅ Front end: all public pages, donate flow, organizer console, animations, real photos (Unsplash licence).
- ⏳ Backend: Neon database, Stellar sync (`/api/sync`), real wallet signing (Stellar Wallets Kit), auth. The data layer and donation client already expose the final interfaces, so pages won't change.
