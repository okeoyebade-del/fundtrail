import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TrailProgress } from "@/components/motion/TrailProgress";
import { StatusBadge } from "@/components/trust/StatusBadge";
import { getOrganization } from "@/lib/data";
import { explorer } from "@/lib/config";
import { formatDate, shortKey } from "@/lib/format";
import { formatUsdc, toUnits } from "@/lib/money";

export default function OrgPage(props: PageProps<"/org/[slug]">) {
  return (
    <Suspense fallback={<div className="skeleton h-[420px]" />}>
      <OrgContent {...props} />
    </Suspense>
  );
}

async function OrgContent({ params }: PageProps<"/org/[slug]">) {
  const { slug } = await params;
  const data = await getOrganization(slug);
  if (!data) notFound();
  const { org, campaigns, accounts } = data;
  const sum = (k: "verifiedIn" | "verifiedOut" | "selfReportedOut") => campaigns.reduce((a, c) => a + toUnits(c.financials[k]), 0n);

  return (
    <>
      <section className="relative overflow-hidden bg-ink text-white">
        <Image src={org.cover} alt="" fill priority sizes="100vw" className="object-cover object-[center_35%]" />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-ink/95 via-ink/70 to-ink/50" />
        <div className="relative mx-auto flex max-w-7xl flex-wrap items-center gap-8 px-5 py-20 lg:px-10">
          <div className="grid size-28 flex-none place-items-center rounded-[32px] bg-trail">
            <span className="display text-5xl text-signal">{org.initials}</span>
          </div>
          <div className="min-w-0 flex-[1_1_420px]">
            <span className="text-[13px] font-bold tracking-[0.12em] text-signal">ORGANIZATION</span>
            <h1 className="display mt-2 text-5xl sm:text-6xl">{org.name}</h1>
            <p className="mt-3 max-w-xl text-[17px] text-white/80">
              {org.about} On FundTrail since {formatDate(org.joined)}.
            </p>
          </div>
          <div className="grid min-w-0 flex-[1_1_420px] grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3">
            {[
              { v: sum("verifiedIn"), l: "verified in", c: "text-signal", b: "border-white/15" },
              { v: sum("verifiedOut"), l: "verified out", c: "", b: "border-white/15" },
              { v: sum("selfReportedOut"), l: "self-reported out", c: "text-white/80", b: "border-dashed border-white/40" },
            ].map((s) => (
              <div key={s.l} className={`flex items-baseline justify-between gap-3 rounded-[20px] border bg-white/5 p-4 backdrop-blur-sm sm:block ${s.b}`}>
                <div className={`nums text-xl font-bold sm:text-2xl ${s.c}`}>{formatUsdc(s.v)}</div>
                <div className="text-[13px] text-white/70">{s.l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto flex max-w-7xl flex-wrap items-start gap-8 px-5 py-14 lg:px-10">
        <section className="min-w-0 flex-[999_1_600px]">
          <h2 className="display text-[34px]">Campaigns</h2>
          <div className="mt-4 overflow-hidden rounded-[22px] border border-line bg-white">
            {campaigns.map((c) => (
              <Link key={c.id} href={`/c/${c.slug}`} className="flex flex-wrap items-center gap-5 border-b border-line-soft px-5 py-4 last:border-0 hover:bg-paper">
                <div className="relative size-[72px] flex-none overflow-hidden rounded-2xl">
                  <Image src={c.cover} alt="" fill sizes="72px" className="object-cover" />
                </div>
                <div className="min-w-0 flex-[1_1_240px]">
                  <div className="text-[17px] font-bold">{c.title}</div>
                  <div className="mt-2.5 max-w-sm"><TrailProgress pct={c.financials.progressPct} size="sm" /></div>
                </div>
                <div className="text-right">
                  <div className="nums font-bold text-verified">✓ {formatUsdc(c.financials.verifiedIn)} / {formatUsdc(c.target, 0)}</div>
                  <span className={`mt-1.5 inline-block rounded-full px-2.5 py-0.5 text-xs font-bold capitalize ${c.status === "active" ? "bg-ink text-signal" : "bg-[#F1F2F4] text-body"}`}>{c.status}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
        <aside className="flex flex-[1_1_320px] flex-col gap-5">
          <div className="rounded-[22px] border border-line bg-white p-6">
            <h2 className="text-[13px] font-bold uppercase tracking-[0.1em] text-muted">Receiving accounts</h2>
            <ul className="mt-4 flex flex-col gap-4">
              {accounts.map((a) => (
                <li key={a.id}>
                  <div className="flex items-center justify-between gap-2">
                    <strong>{a.label}</strong>
                    {a.ownershipVerified && <StatusBadge kind="verified">Owner verified</StatusBadge>}
                  </div>
                  <a href={explorer.account(a.publicKey)} target="_blank" rel="noreferrer" className="nums text-[13px] font-semibold text-trail">{shortKey(a.publicKey)} ↗</a>
                  <div className="text-[13px] text-muted">USDC enabled ✓ · used by {campaigns.filter((c) => c.receivingAccountId === a.id).length} campaigns</div>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-[22px] border border-line bg-white p-6 text-sm leading-relaxed text-body">
            <h2 className="mb-2 text-[13px] font-bold uppercase tracking-[0.1em] text-muted">About these numbers</h2>
            Verified totals come only from Stellar transactions FundTrail checked. Self-reported amounts are listed separately and never added to them.
          </div>
        </aside>
      </div>
    </>
  );
}
