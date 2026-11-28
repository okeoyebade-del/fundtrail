import Link from "next/link";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth/current";
import { findUserByEmail } from "@/lib/auth/users";
import { CampaignsTable } from "@/components/console/CampaignsTable";
import { SyncNowButton } from "@/components/console/SyncNowButton";
import { Reveal } from "@/components/motion/Reveal";
import { consoleOverview, syncStatus } from "@/lib/data";
import { formatDate, shortKey } from "@/lib/format";
import { formatUsdc, toUnits } from "@/lib/money";

export const metadata = { title: "Console" };

export default function ConsoleHome() {
  return (
    <div className="px-5 py-9 sm:px-11">
      <Suspense fallback={<div className="skeleton h-[600px] rounded-3xl" />}>
        <HomeContent />
      </Suspense>
    </div>
  );
}

async function HomeContent() {
  const session = await requireSession();
  const user = await findUserByEmail(session.e);
  const [o, sync] = await Promise.all([consoleOverview(session.o, user?.orgName), syncStatus()]);
  const sum = (k: "verifiedIn" | "verifiedOut" | "selfReportedOut") => o.campaigns.reduce((a, c) => a + toUnits(c.financials[k]), 0n);
  const pending = o.campaigns.reduce((n, c) => n + c.financials.pendingCount, 0);
  const firstUnmatchedAccount = o.unmatched[0]?.receivingAccountId ?? o.accounts[0]?.id;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="text-muted">{formatDate(sync.now)}</p>
          <h1 className="display mt-1.5 text-4xl min-[380px]:text-5xl">Welcome back{user?.name ? `, ${user.name.split(" ")[0]}` : ""}</h1>
        </div>
        <Link href="/console/campaigns/new" className="inline-flex min-h-12 items-center rounded-full bg-ink px-6 font-semibold text-signal">+ New campaign</Link>
      </div>

      {(o.unmatched.length > 0 || o.outflows.length > 0 || o.failedDisbursements.length > 0) && (
        <section aria-label="Needs attention" className="mt-7 grid gap-4 md:grid-cols-3">
          {o.unmatched.length > 0 && (
            <Reveal>
              <Link href={`/console/accounts/${firstUnmatchedAccount}`} className="block h-full rounded-[22px] border border-unmatched/25 bg-unmatched-bg p-5">
                <div className="text-xs font-bold tracking-[0.1em] text-unmatched">UNMATCHED</div>
                <div className="mt-2 text-lg font-bold">{o.unmatched.length} payments couldn&apos;t be matched</div>
                <div className="mt-1.5 text-sm text-muted">Missing or unknown memo → assign them</div>
              </Link>
            </Reveal>
          )}
          {o.outflows.length > 0 && (
            <Reveal delay={0.06}>
              <Link href={`/console/accounts/${o.outflows[0].receivingAccountId}#outflows`} className="block h-full rounded-[22px] border border-trail/25 bg-[#EEF2FF] p-5">
                <div className="text-xs font-bold tracking-[0.1em] text-trail-deep">UNRECORDED OUTFLOW</div>
                <div className="mt-2 text-lg font-bold">{o.outflows.length} outgoing payment has no record</div>
                <div className="mt-1.5 text-sm text-muted">{formatUsdc(o.outflows[0].amount)} USDC to {shortKey(o.outflows[0].to)} → record it</div>
              </Link>
            </Reveal>
          )}
          {o.failedDisbursements.length > 0 && (
            <Reveal delay={0.12}>
              <Link href={`/console/campaigns/${o.failedDisbursements[0].campaignId}/disburse`} className="block h-full rounded-[22px] border border-failed/25 bg-failed-bg p-5">
                <div className="text-xs font-bold tracking-[0.1em] text-failed">VERIFICATION FAILED</div>
                <div className="mt-2 text-lg font-bold">{o.failedDisbursements[0].purpose}: amount mismatch</div>
                <div className="mt-1.5 text-sm text-muted">
                  Entered {formatUsdc(o.failedDisbursements[0].amount)}, on-chain {formatUsdc(o.failedDisbursements[0].onchainAmount ?? "0")} → fix it
                </div>
              </Link>
            </Reveal>
          )}
        </section>
      )}

      <section aria-label="Totals" className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-[22px] border border-line bg-white p-5"><div className="text-sm text-muted">Verified in</div><div className="nums mt-1.5 text-[28px] font-bold text-verified">{formatUsdc(sum("verifiedIn"))}</div></div>
        <div className="rounded-[22px] border border-line bg-white p-5"><div className="text-sm text-muted">Verified out</div><div className="nums mt-1.5 text-[28px] font-bold text-trail-deep">{formatUsdc(sum("verifiedOut"))}</div></div>
        <div className="rounded-[22px] border border-line bg-white p-5"><div className="text-sm text-muted">Pending</div><div className="nums mt-1.5 text-[28px] font-bold text-pending">{pending}</div></div>
        <div className="rounded-[22px] border-[1.5px] border-dashed border-manual bg-white p-5"><div className="text-sm text-manual">Self-reported out</div><div className="nums mt-1.5 text-[28px] font-bold text-manual">{formatUsdc(sum("selfReportedOut"))}</div></div>
      </section>

      <section className="mt-9">
        <h2 className="display mb-3.5 text-[30px]">Your campaigns</h2>
        <CampaignsTable campaigns={o.campaigns} />
      </section>

      <section className="mt-7 flex flex-wrap items-center gap-4 rounded-[22px] border border-line bg-white px-5 py-4">
        <span className="size-2.5 animate-pulse-dot rounded-full bg-verified" aria-hidden />
        <span className="flex-1 text-sm">
          <strong>Stellar sync is healthy.</strong> Ledger <span className="nums">#{sync.ledger.toLocaleString("en-US")}</span>. Open campaign pages refresh every 15 seconds, and a full sync runs every 15 minutes.
        </span>
        <SyncNowButton />
      </section>
    </>
  );
}
