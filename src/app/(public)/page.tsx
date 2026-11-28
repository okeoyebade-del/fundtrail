import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { AudienceWall } from "@/components/motion/AudienceWall";
import { CardArc } from "@/components/motion/CardArc";
import { HowItWorks } from "@/components/motion/HowItWorks";
import { MagneticLink } from "@/components/motion/MagneticLink";
import { Odometer } from "@/components/motion/Odometer";
import { OrbitRings } from "@/components/motion/OrbitRings";
import { Reveal } from "@/components/motion/Reveal";
import { RevealText } from "@/components/motion/RevealText";
import { CampaignCard, CampaignCardSkeleton } from "@/components/site/CampaignCard";
import { StatusBadge } from "@/components/trust/StatusBadge";
import { listCampaigns, platformStats, recentVerified } from "@/lib/data";
import { formatDateTime, shortHash } from "@/lib/format";
import { formatUsdc } from "@/lib/money";

export default function HomePage() {
  return (
    <>
      <Hero />
      <Suspense fallback={<div className="h-[52px] bg-ink" />}>
        <Ticker />
      </Suspense>
      <Suspense fallback={<div className="h-[420px]" />}>
        <Stats />
      </Suspense>
      <AudienceWall />
      <section className="mx-auto max-w-7xl px-5 pb-10 pt-28 lg:px-10">
        <Reveal className="flex flex-wrap items-end justify-between gap-6">
          <h2 className="display text-5xl sm:text-[56px]">Campaigns raising now</h2>
          <Link href="/campaigns" className="inline-flex items-center gap-2 font-semibold text-trail hover:text-trail-deep">
            See all campaigns <ArrowRight className="size-4" aria-hidden />
          </Link>
        </Reveal>
        <Suspense
          fallback={
            <div className="mt-9 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 5 }, (_, i) => <CampaignCardSkeleton key={i} />)}
            </div>
          }
        >
          <FeaturedGrid />
        </Suspense>
      </section>
      <div className="mt-20">
        <HowItWorks />
      </div>
      <TwoKinds />
      <section className="px-6 pb-28 text-center">
        <Reveal>
          <h2 className="display text-6xl sm:text-8xl">Raise in the open.</h2>
          <MagneticLink href="/console/campaigns/new" className="mt-8 bg-ink px-9 py-5 text-lg text-signal shadow-[0_14px_34px_-12px_#2E5BFF]">
            Start a campaign
          </MagneticLink>
        </Reveal>
      </section>
    </>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden px-6 pt-14 text-center sm:pt-16">
      <OrbitRings />
      <div className="relative mx-auto max-w-6xl">
        <span className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm font-bold text-signal">
          <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" aria-hidden>
            <path d="M3 17c4-1 5-9 9-9s5 6 9 5" />
          </svg>
          Every dollar leaves a trail
        </span>
        <RevealText
          className="display mt-6 text-balance text-[44px] sm:text-[68px] md:text-[72px] lg:text-[78px] xl:text-[92px]"
          lines={[{ text: "Give in the open." }, { text: "Watch every dollar move.", className: "text-trail" }]}
        />
        <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-body sm:text-[21px]">
          Give in USDC and follow your gift all the way to the people it helps. Every donation is checked on Stellar, counted once, and comes with a public receipt anyone can open.
        </p>
        <div className="mx-auto mt-8 grid max-w-xs gap-3 sm:flex sm:max-w-none sm:items-center sm:justify-center sm:gap-3.5">
          <MagneticLink href="/campaigns" className="bg-ink px-8 text-lg text-signal sm:w-auto shadow-[0_14px_34px_-12px_#2E5BFF]">
            Explore campaigns <ArrowRight className="size-5" aria-hidden />
          </MagneticLink>
          <MagneticLink href="/#how" className="border border-line bg-white px-8 text-lg text-ink">
            How it works
          </MagneticLink>
        </div>
      </div>
      <div className="relative mt-6">
        <Suspense fallback={<div className="mx-auto h-[480px] max-w-[1200px]" />}>
          <HeroArc />
        </Suspense>
      </div>
    </section>
  );
}

async function HeroArc() {
  const campaigns = (await listCampaigns()).filter((c) => c.status !== "closed").slice(0, 5);
  // Put the featured campaign in the centre of the fan
  const featuredIdx = campaigns.findIndex((c) => c.featured);
  if (featuredIdx > -1) {
    const [f] = campaigns.splice(featuredIdx, 1);
    campaigns.splice(Math.floor(campaigns.length / 2), 0, f);
  }
  return (
    <CardArc
      cards={campaigns.map((c) => ({
        href: `/c/${c.slug}`,
        title: c.title.split(" — ")[0],
        image: c.cover,
        alt: c.coverAlt,
        verified: formatUsdc(c.financials.verifiedIn),
        target: formatUsdc(c.target, 0),
        pct: c.financials.progressPct,
      }))}
    />
  );
}

async function Ticker() {
  const items = await recentVerified(8);
  const row = items.map(({ contribution: c, campaign }) => (
    <span key={c.id} className="whitespace-nowrap">
      ✓ {formatUsdc(c.amount!)} USDC → {campaign.title.split(" — ")[0]} · {shortHash(c.txHash)} · {formatDateTime(c.closedAt)}
    </span>
  ));
  return (
    <div className="group overflow-hidden bg-ink py-4 text-signal" aria-label="Latest verified donations">
      <div className="nums flex w-max animate-marquee gap-14 text-sm group-hover:[animation-play-state:paused]">
        {row}
        <span aria-hidden className="contents">{row}</span>
      </div>
    </div>
  );
}

async function Stats() {
  const s = await platformStats();
  return (
    <section className="px-6 py-28 text-center">
      <Reveal>
        <p className="display mx-auto max-w-5xl text-4xl leading-[1.08] text-faint sm:text-6xl">
          <span className="text-ink">{s.campaignCount}</span> campaigns have received <Odometer value={formatUsdc(s.verifiedIn)} className="text-ink" />{" "}
          <span className="text-ink">USDC.</span>
          <br />
          <span className="text-ink">Every cent </span>
          <span className="relative inline-block text-verified">
            verified
            <svg viewBox="0 0 300 18" preserveAspectRatio="none" aria-hidden className="absolute -bottom-2.5 left-0 h-[18px] w-full">
              <path d="M4 12 C 60 2, 120 18, 180 8 S 270 4, 296 10" stroke="#D4FF3A" strokeWidth={7} fill="none" strokeLinecap="round" />
            </svg>
          </span>
          <span className="text-ink"> on-chain.</span>
        </p>
      </Reveal>
      <div className="mx-auto mt-14 grid max-w-5xl gap-5 text-left md:grid-cols-3">
        <Reveal delay={0.05} className="rounded-3xl border border-line bg-white p-7">
          <div className="nums text-4xl font-bold">{s.donationCount.toLocaleString("en-US")}</div>
          <div className="mt-1.5 text-muted">verified donations, each with a Stellar transaction you can open</div>
        </Reveal>
        <Reveal delay={0.12} className="rounded-3xl border border-line bg-white p-7">
          <div className="nums text-4xl font-bold">{formatUsdc(s.verifiedOut)}</div>
          <div className="mt-1.5 text-muted">USDC paid out to suppliers, with on-chain proof</div>
        </Reveal>
        <Reveal delay={0.19} className="ants rounded-3xl p-7">
          <div className="nums text-4xl font-bold text-manual">{formatUsdc(s.selfReportedOut)}</div>
          <div className="mt-1.5 text-manual">USDC reported by organizers without a transaction. Shown, never counted as verified.</div>
        </Reveal>
      </div>
    </section>
  );
}

async function FeaturedGrid() {
  const campaigns = (await listCampaigns()).filter((c) => c.status !== "closed");
  const featured = campaigns.find((c) => c.featured) ?? campaigns[0];
  if (!featured)
    return (
      <div className="mt-9 rounded-[28px] border border-dashed border-line bg-white p-10 text-center">
        <p className="display text-3xl">The first campaigns are on their way.</p>
        <p className="mt-2 text-muted">Raising for something real? Every gift you receive will be public and verifiable from day one.</p>
        <Link href="/console/campaigns/new" className="mt-6 inline-flex min-h-12 items-center rounded-full bg-ink px-6 font-semibold text-signal">Start a campaign</Link>
      </div>
    );
  const rest = campaigns.filter((c) => c.id !== featured.id).slice(0, 4);
  return (
    <div className="mt-9 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      <CampaignCard campaign={featured} featured priority />
      {rest.map((c) => (
        <CampaignCard key={c.id} campaign={c} />
      ))}
    </div>
  );
}

function TwoKinds() {
  return (
    <section className="mx-auto max-w-7xl px-5 py-28 lg:px-10">
      <Reveal>
        <h2 className="display text-center text-5xl sm:text-[56px]">Two kinds of record. Never mixed.</h2>
      </Reveal>
      <div className="mt-12 grid gap-7 md:grid-cols-2">
        <Reveal delay={0.05} className="relative rounded-[28px] border-2 border-verified bg-white p-9 shadow-[0_24px_60px_-24px_rgba(4,120,87,.45)]">
          <span className="absolute right-7 top-7 -rotate-6 rounded-xl border-4 border-verified px-3.5 py-1.5 text-sm font-black tracking-[0.14em] text-verified">✓ VERIFIED</span>
          <StatusBadge kind="verified">Verified on Stellar</StatusBadge>
          <h3 className="display mt-5 text-3xl sm:text-[34px]">500.00 USDC → Acme Drilling</h3>
          <p className="mt-3.5 leading-relaxed text-body">
            FundTrail pulled this payment from Stellar and checked who sent it, what was sent, how much, and that it isn&apos;t claimed twice. Anyone can open it in a block explorer.
          </p>
          <Link href="/c/clean-water-borehole" className="mt-5 inline-flex font-bold text-trail hover:text-trail-deep">See the receipts →</Link>
        </Reveal>
        <Reveal delay={0.12} className="ants rounded-[28px] p-9">
          <StatusBadge kind="self-reported">Self-reported</StatusBadge>
          <h3 className="display mt-5 text-3xl text-ink sm:text-[34px]">150.00 USDC → Site survey (cash)</h3>
          <p className="mt-3.5 leading-relaxed text-manual">
            Typed in by the organizer. There is no Stellar transaction behind it, so FundTrail hasn&apos;t verified it and it never counts toward verified spending.
          </p>
          <span className="mt-5 inline-flex font-semibold text-manual">No explorer link: nothing on-chain to show</span>
        </Reveal>
      </div>
    </section>
  );
}
