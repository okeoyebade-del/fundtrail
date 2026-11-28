import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Info } from "lucide-react";
import { CampaignTabs } from "@/components/campaign/CampaignTabs";
import { ContributionsTable } from "@/components/campaign/ContributionsTable";
import { LiveIncoming } from "@/components/campaign/LiveIncoming";
import { MoneyTrailChart } from "@/components/campaign/MoneyTrailChart";
import { DonateButton } from "@/components/donate/DonateDialog";
import { Odometer } from "@/components/motion/Odometer";
import { Reveal } from "@/components/motion/Reveal";
import { TrailProgress } from "@/components/motion/TrailProgress";
import { CopyButton } from "@/components/trust/CopyButton";
import { StatusBadge } from "@/components/trust/StatusBadge";
import { getReceivingAccount, listActivity, listContributions, listDisbursements, getCampaign, syncStatus } from "@/lib/data";
import { explorer } from "@/lib/config";
import { formatDate, formatDateTime, formatDayMonth, shortHash, shortKey } from "@/lib/format";
import { formatUsdc, toUnits } from "@/lib/money";
import type { ActivityEvent, CampaignSummary, Disbursement } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function CampaignPage(props: PageProps<"/c/[slug]">) {
  return (
    <Suspense fallback={<CampaignSkeleton />}>
      <CampaignContent {...props} />
    </Suspense>
  );
}

async function CampaignContent({ params, searchParams }: PageProps<"/c/[slug]">) {
  const { slug } = await params;
  const { tab } = await searchParams;
  const campaign = await getCampaign(slug);
  if (!campaign) notFound();

  const [contributions, disbursements, activity, account, sync] = await Promise.all([
    listContributions(campaign.id),
    listDisbursements(campaign.id),
    listActivity(campaign.id),
    getReceivingAccount(campaign.receivingAccountId),
    syncStatus(),
  ]);
  const f = campaign.financials;
  const active = tab === "trail" ? "trail" : "overview";

  return (
    <div className="mx-auto max-w-7xl px-5 pb-24 pt-8 lg:px-10">
      <Link href="/campaigns" className="text-sm text-muted hover:text-ink">← All campaigns</Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-5">
        <div className="min-w-0 flex-[999_1_640px]">
          <h1 className="display text-5xl sm:text-6xl">{campaign.title}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-2.5 text-sm text-muted">
            <Link href={`/org/${campaign.org.slug}`} className="font-semibold text-ink hover:text-trail">by {campaign.org.name}</Link>
            <StatusBadge kind="verified">Account ownership verified</StatusBadge>
            <span>Campaign ID</span>
            <CopyButton value={campaign.id} label="campaign ID" display={`${campaign.id.slice(0, 8)}…${campaign.id.slice(-4)}`} />
            <span>Memo</span>
            <CopyButton value={campaign.refCode} label="memo" />
          </div>
        </div>
        <CampaignStatusPill status={campaign.status} />
      </div>

      <div className="mt-7 flex flex-wrap items-start gap-7">
        <div className="min-w-0 flex-[999_1_560px]">
          <div className="relative h-[300px] overflow-hidden rounded-[28px] sm:h-[460px]">
            <Image src={campaign.cover} alt={campaign.coverAlt} fill priority sizes="(min-width: 1024px) 60vw, 100vw" className="animate-kenburns object-cover" />
            <span className="absolute bottom-5 left-5 inline-flex items-center gap-2 rounded-full bg-ink/70 px-3.5 py-2 text-[13px] font-semibold text-white backdrop-blur-md">
              <span className="size-2 rounded-full bg-signal" aria-hidden />
              {campaign.location}
            </span>
          </div>
          <div className="mt-7">
            <h2 className="text-xs font-bold uppercase tracking-[0.1em] text-muted">Purpose</h2>
            <p className="mt-2 text-[22px] font-semibold leading-snug">{campaign.purpose}</p>
            <p className="mt-4 max-w-3xl text-[17px] leading-relaxed text-body">{campaign.story}</p>
          </div>
        </div>

        <aside className="min-w-0 flex-[1_1_360px] rounded-[28px] border border-line bg-white p-5 sm:p-7 shadow-[0_1px_0_#E7E7E2,0_20px_44px_-20px_rgba(11,13,23,.25)] lg:sticky lg:top-24">
          <Odometer value={formatUsdc(f.verifiedIn)} className="text-[42px] font-bold tracking-tight sm:text-[52px]" />
          <div className="mt-1.5 text-[15px] text-muted">
            <strong className="text-verified">✓ verified USDC</strong> of a {formatUsdc(campaign.target)} goal
          </div>
          <div className="mt-5">
            <TrailProgress pct={f.progressPct} size="lg" />
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
            <Stat value={String(f.donorCount)} label="verified donors" />
            <Stat value={String(f.pendingCount)} label="pending" tone={f.pendingCount ? "pending" : undefined} />
            <Stat value={`${f.progressPct.toFixed(1)}%`} label="of goal" />
          </div>

          {campaign.status === "active" ? (
            <>
              <DonateButton
                target={{
                  campaignId: campaign.id,
                  slug: campaign.slug,
                  title: campaign.title,
                  memo: campaign.refCode,
                  receivingKey: account?.publicKey ?? "",
                  cover: campaign.cover,
                  currentTotal: formatUsdc(f.verifiedIn),
                }}
                className="mt-5 flex min-h-14 w-full animate-glow items-center justify-center rounded-full bg-ink text-[17px] font-bold text-signal transition-transform hover:-translate-y-0.5"
              >
                Donate with a Stellar wallet
              </DonateButton>
              <Link href={`/c/${campaign.slug}/pay`} className="mt-2.5 flex min-h-12 w-full items-center justify-center rounded-full border border-line font-semibold hover:border-ink/40">
                Pay from any wallet (address + memo)
              </Link>
              <Link href={`/c/${campaign.slug}/pay#check`} className="mt-3.5 block text-center text-sm font-semibold text-trail">
                Already paid? Check your transaction
              </Link>
            </>
          ) : (
            <p className="mt-5 rounded-2xl bg-[#F1F2F4] p-4 text-sm text-body">
              {campaign.status === "paused" ? "This campaign is paused, so it isn't taking new gifts right now." : "This campaign has closed."} Every past gift and payout stays public below.
            </p>
          )}

          <div className="mt-5 flex flex-col gap-2 border-t border-line-soft pt-4 text-[13px] text-muted">
            {account && (
              <span>
                Receiving account{" "}
                <a href={explorer.account(account.publicKey)} target="_blank" rel="noreferrer" className="nums font-semibold text-trail">
                  {shortKey(account.publicKey)} ↗
                </a>
              </span>
            )}
            <span className="inline-flex items-center gap-2">
              <span className="size-2 rounded-full bg-verified animate-pulse-dot" aria-hidden />
              Synced with Stellar · ledger <span className="nums">#{sync.ledger.toLocaleString("en-US")}</span>
            </span>
          </div>
        </aside>
      </div>

      <div className="mt-14">
        <CampaignTabs slug={campaign.slug} active={active} contributionCount={contributions.length} disbursementCount={disbursements.length} />
      </div>

      {active === "trail" ? (
        <TrailTab campaign={campaign} contributions={contributions} disbursements={disbursements} />
      ) : (
        <>
          <SummaryCards campaign={campaign} />
          <section id="contributions" className="mt-14 scroll-mt-28">
            <h2 className="display mb-4 text-[34px]">Contributions</h2>
            {account && <LiveIncoming receivingKey={account.publicKey} />}
            <ContributionsTable rows={contributions} />
          </section>
          <section id="disbursements" className="mt-14 scroll-mt-28">
            <h2 className="display mb-4 text-[34px]">Disbursements</h2>
            <DisbursementsTable rows={disbursements} />
          </section>
          <section id="activity" className="mt-14 scroll-mt-28">
            <h2 className="display text-[34px]">Activity</h2>
            <ActivityList events={activity} />
          </section>
        </>
      )}
    </div>
  );
}

function CampaignStatusPill({ status }: { status: CampaignSummary["status"] }) {
  const map = { active: "bg-ink text-signal", paused: "bg-[#F1F2F4] text-body", closed: "bg-[#F1F2F4] text-body", archived: "bg-[#F1F2F4] text-body", draft: "bg-white text-body border border-line" };
  return (
    <span className={cn("inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[13px] font-bold uppercase tracking-wider", map[status])}>
      <span className={cn("size-[7px] rounded-full", status === "active" ? "bg-signal" : "bg-faint")} aria-hidden />
      {status}
    </span>
  );
}

function Stat({ value, label, tone }: { value: string; label: string; tone?: "pending" }) {
  return (
    <div className={cn("rounded-2xl px-1.5 py-3", tone === "pending" ? "bg-pending-bg text-pending" : "bg-paper")}>
      <div className="nums text-xl font-bold">{value}</div>
      <div className={cn("text-xs", tone === "pending" ? "text-pending" : "text-muted")}>{label}</div>
    </div>
  );
}

function SummaryCards({ campaign }: { campaign: CampaignSummary }) {
  const f = campaign.financials;
  return (
    <section aria-label="Financial summary" className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Reveal className="rounded-[22px] border border-line bg-white p-6">
        <div className="text-xs font-bold tracking-[0.1em] text-muted">RECEIVED</div>
        <div className="nums mt-2.5 text-[32px] font-bold text-verified">✓ {formatUsdc(f.verifiedIn)}</div>
        <div className="mt-1.5 text-[13px] text-muted">{f.verifiedInCount} donations verified on Stellar</div>
      </Reveal>
      <Reveal delay={0.06} className="rounded-[22px] border border-line bg-white p-6">
        <div className="text-xs font-bold tracking-[0.1em] text-muted">SPENT</div>
        <div className="nums mt-2.5 text-[32px] font-bold text-verified">✓ {formatUsdc(f.verifiedOut)}</div>
        <div className="mt-1.5 text-[13px] text-muted">{f.verifiedOutCount} payouts verified on Stellar</div>
      </Reveal>
      <Reveal delay={0.12} className="rounded-[22px] bg-ink p-6 text-white">
        <div className="text-xs font-bold tracking-[0.1em] text-signal">VERIFIED BALANCE</div>
        <div className="nums mt-2.5 text-[32px] font-bold">{formatUsdc(f.verifiedBalance)}</div>
        <div className="mt-1.5 text-[13px] text-white/70">verified in − verified out</div>
      </Reveal>
      <Reveal delay={0.18} className="ants rounded-[22px] p-6 text-manual">
        <div className="text-xs font-bold tracking-[0.1em]">NOT VERIFIED</div>
        <div className="nums mt-2.5 text-[26px] font-bold">✎ {formatUsdc(f.selfReportedOut)}</div>
        <div className="mt-1.5 text-[13px]">
          self-reported spending ({f.selfReportedOutCount} {f.selfReportedOutCount === 1 ? "record" : "records"}) · {formatUsdc(f.balanceAfterSelfReported)} left after it
        </div>
      </Reveal>
    </section>
  );
}

function DisbursementsTable({ rows }: { rows: Disbursement[] }) {
  if (rows.length === 0) return <p className="rounded-[22px] border border-line bg-white p-8 text-center text-muted">No disbursements recorded yet.</p>;
  return (
    <>
      <div className="relative overflow-x-auto rounded-[22px] border border-line bg-white">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="text-left text-xs font-semibold uppercase tracking-[0.06em] text-muted">
              <th scope="col" className="border-b border-line px-4 py-3">Date</th>
              <th scope="col" className="border-b border-line px-4 py-3">Purpose · recipient</th>
              <th scope="col" className="border-b border-line px-4 py-3">Amount</th>
              <th scope="col" className="border-b border-line px-4 py-3">Evidence</th>
              <th scope="col" className="border-b border-line px-4 py-3">Transaction</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((d) => {
              const failed = d.verification === "failed";
              return (
                <tr key={d.id} className="border-b border-line-soft last:border-0">
                  <td className="nums whitespace-nowrap px-4 py-3.5 text-body">{formatDayMonth(d.disbursedOn)}</td>
                  <td className="px-4 py-3.5">
                    <strong>{d.purpose}</strong>
                    <br />
                    <span className="text-muted">{d.recipientReference}</span>
                  </td>
                  <td className={cn("nums whitespace-nowrap px-4 py-3.5 font-bold", d.evidenceType === "manual" && "text-manual", failed && "text-faint line-through")}>{formatUsdc(d.amount)}</td>
                  <td className="whitespace-nowrap px-4 py-3.5">
                    {d.evidenceType === "manual" ? (
                      <StatusBadge kind="self-reported">Self-reported · no transaction</StatusBadge>
                    ) : failed ? (
                      <StatusBadge kind="failed">Didn&apos;t match · on-chain amount is {formatUsdc(d.onchainAmount ?? "0")}</StatusBadge>
                    ) : (
                      <StatusBadge kind="verified">Verified on Stellar</StatusBadge>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5">
                    {d.txHash ? (
                      <>
                        <Link href={`/tx/${d.txHash}`} className="nums font-semibold text-trail">{shortHash(d.txHash)}</Link>
                        {!failed && (
                          <>
                            {" · "}
                            <a href={explorer.tx(d.txHash)} target="_blank" rel="noreferrer" className="font-semibold text-trail">Explorer ↗</a>
                          </>
                        )}
                      </>
                    ) : (
                      <span className="text-faint">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 flex items-start gap-2 text-[13px] text-manual">
        <Info className="mt-px size-4 flex-none" aria-hidden />
        Self-reported entries were typed in by the organizer and have no Stellar transaction behind them. FundTrail hasn&apos;t verified them, and they never count toward verified spending.
      </p>
    </>
  );
}

function ActivityList({ events }: { events: ActivityEvent[] }) {
  const dot = { donation: "bg-verified", payout: "bg-trail", self_reported: "border-2 border-dashed border-manual bg-white", edit: "bg-ink", status: "bg-ink" } as const;
  return (
    <ol className="mt-5 flex flex-col gap-5 border-l-2 border-line pl-6 text-[15px]">
      {events.map((e) => (
        <li key={e.id} className="relative">
          <span className={cn("absolute -left-[33px] top-1 size-3.5 rounded-full ring-[3px] ring-paper", dot[e.kind])} aria-hidden />
          {e.text} · <span className="nums text-muted">{formatDateTime(e.at)}</span>
        </li>
      ))}
    </ol>
  );
}

function TrailTab({ campaign, contributions, disbursements }: { campaign: CampaignSummary; contributions: Awaited<ReturnType<typeof listContributions>>; disbursements: Disbursement[] }) {
  const f = campaign.financials;
  const firstPayout = disbursements.find((d) => d.evidenceType === "onchain" && d.verification === "verified");
  const firstManual = disbursements.find((d) => d.evidenceType === "manual");
  return (
    <div className="mt-9">
      <h2 className="display text-5xl sm:text-[56px]">Follow the money</h2>
      <p className="mt-3 max-w-2xl text-[17px] text-muted">Where every verified USDC came from and where it went. Solid flows are backed by Stellar transactions. Dashed ones are organizer claims with no chain evidence.</p>
      <div className="mt-7">
        <MoneyTrailChart financials={f} contributions={contributions} disbursements={disbursements} />
      </div>
      <div className="mt-7 grid gap-5 lg:grid-cols-3">
        {firstPayout && (
          <Reveal className="rounded-3xl border-2 border-trail bg-white p-6 shadow-[0_20px_44px_-22px_rgba(46,91,255,.6)]">
            <div className="text-xs font-bold tracking-[0.1em] text-trail-deep">LARGEST VERIFIED PAYOUT</div>
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3">
              <strong className="text-lg">{firstPayout.recipientReference.split(" · ")[0]}</strong>
              <StatusBadge kind="verified">Verified on Stellar</StatusBadge>
            </div>
            <div className="nums mt-3 text-[28px] font-bold">{formatUsdc(firstPayout.amount)} USDC</div>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              <dt className="text-muted">Purpose</dt>
              <dd>{firstPayout.purpose}</dd>
              <dt className="text-muted">Date</dt>
              <dd>{formatDate(firstPayout.disbursedOn)}</dd>
            </dl>
            <div className="mt-4 flex gap-4 text-sm font-semibold">
              <Link href={`/tx/${firstPayout.txHash}`} className="text-trail">Open receipt</Link>
              <a href={explorer.tx(firstPayout.txHash!)} target="_blank" rel="noreferrer" className="text-trail">Explorer ↗</a>
            </div>
          </Reveal>
        )}
        {firstManual && (
          <Reveal delay={0.06} className="ants rounded-3xl p-6 text-sm text-manual">
            <div className="text-xs font-bold tracking-[0.1em]">SELF-REPORTED CLAIM</div>
            <div className="mt-2.5 text-lg font-bold text-ink">{firstManual.purpose}</div>
            <div className="nums mt-3 text-[28px] font-bold">{formatUsdc(firstManual.amount)} USDC</div>
            <p className="mt-3 leading-relaxed">
              The organizer says this was spent. There&apos;s no Stellar transaction, so it&apos;s drawn dashed and the verified balance stays at <strong className="nums">{formatUsdc(f.verifiedBalance)}</strong>. If they attach a transaction later, FundTrail checks it and the flow turns solid.
            </p>
          </Reveal>
        )}
        <Reveal delay={0.12} className="rounded-3xl border border-line bg-white p-6">
          <div className="text-xs font-bold tracking-[0.1em] text-muted">RECONCILIATION</div>
          <ul className="mt-3 flex flex-col gap-2.5 text-[15px]">
            <li className="flex justify-between"><span>Verified in</span><span className="nums font-bold text-verified">{formatUsdc(f.verifiedIn)}</span></li>
            <li className="flex justify-between"><span>Verified out</span><span className="nums font-bold text-trail-deep">− {formatUsdc(f.verifiedOut)}</span></li>
            <li className="flex justify-between border-t border-line pt-2.5"><strong>Verified balance</strong><span className="nums font-extrabold">{formatUsdc(f.verifiedBalance)}</span></li>
            {toUnits(f.selfReportedOut) > 0n && (
              <>
                <li className="flex justify-between text-manual"><span>Self-reported out</span><span className="nums">− {formatUsdc(f.selfReportedOut)}</span></li>
                <li className="flex justify-between text-manual"><span>Balance after self-reported</span><span className="nums">{formatUsdc(f.balanceAfterSelfReported)}</span></li>
              </>
            )}
          </ul>
          <p className="mt-3.5 text-[13px] text-muted">Check it yourself: export the records and recompute the totals straight from Stellar.</p>
        </Reveal>
      </div>
    </div>
  );
}

function CampaignSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-5 pb-24 pt-8 lg:px-10" aria-busy="true" aria-label="Loading campaign">
      <div className="skeleton h-4 w-32 rounded" />
      <div className="skeleton mt-5 h-14 w-3/4 rounded-xl" />
      <div className="mt-7 flex flex-wrap gap-7">
        <div className="skeleton h-[460px] flex-[999_1_560px] rounded-[28px]" />
        <div className="skeleton h-[460px] flex-[1_1_360px] rounded-[28px]" />
      </div>
    </div>
  );
}
