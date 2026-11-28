import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth/current";
import { StatusControl } from "@/components/console/StatusControl";
import { CopyButton } from "@/components/trust/CopyButton";
import { StatusBadge } from "@/components/trust/StatusBadge";
import { getCampaignById, getReceivingAccount, listContributions, listDisbursements } from "@/lib/data";
import { config } from "@/lib/config";
import { formatDate, shortKey } from "@/lib/format";
import { formatUsdc } from "@/lib/money";

export const metadata = { title: "Manage campaign" };

export default function ManageCampaignPage(props: PageProps<"/console/campaigns/[id]">) {
  return (
    <div className="px-5 py-9 sm:px-11">
      <Suspense fallback={<div className="skeleton h-[640px] rounded-3xl" />}>
        <Manage {...props} />
      </Suspense>
    </div>
  );
}

async function Manage({ params }: PageProps<"/console/campaigns/[id]">) {
  const { id } = await params;
  const campaign = await getCampaignById(id);
  const session = await requireSession();
  if (!campaign || campaign.orgId !== session.o) notFound();
  const [contributions, disbursements, account] = await Promise.all([listContributions(campaign.id), listDisbursements(campaign.id), getReceivingAccount(campaign.receivingAccountId)]);
  const f = campaign.financials;
  const sep7 = account ? `web+stellar:pay?destination=${account.publicKey}&asset_code=USDC&asset_issuer=${config.usdc.issuer}&memo=${campaign.refCode}&memo_type=MEMO_TEXT` : "";

  return (
    <>
      <Link href="/console/campaigns" className="text-sm text-muted hover:text-ink">← Campaigns</Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="relative size-16 flex-none overflow-hidden rounded-2xl"><Image src={campaign.cover} alt="" fill sizes="64px" className="object-cover" /></div>
          <div>
            <h1 className="display text-4xl sm:text-[44px]">{campaign.title}</h1>
            <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted">
              ID <span className="nums">{campaign.id.slice(0, 8)}…</span> · memo <span className="nums">{campaign.refCode}</span> ·{" "}
              <Link href={`/c/${campaign.slug}`} className="font-semibold text-trail">View public page ↗</Link>
            </p>
          </div>
        </div>
        <StatusControl initial={campaign.status} campaignId={campaign.id} />
      </div>

      <section className="mt-7 grid grid-cols-[minmax(0,1fr)] gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-3xl border border-line bg-white p-5"><div className="text-[13px] text-muted">Verified in</div><div className="nums mt-1.5 text-[26px] font-bold text-verified">{formatUsdc(f.verifiedIn)}</div><div className="text-xs text-muted">{f.progressPct.toFixed(1)}% of {formatUsdc(campaign.target)}</div></div>
        <div className="rounded-3xl border border-line bg-white p-5"><div className="text-[13px] text-muted">Verified out</div><div className="nums mt-1.5 text-[26px] font-bold text-trail-deep">{formatUsdc(f.verifiedOut)}</div></div>
        <div className="rounded-3xl bg-ink p-5 text-white"><div className="text-[13px] text-signal">Verified balance</div><div className="nums mt-1.5 text-[26px] font-bold">{formatUsdc(f.verifiedBalance)}</div></div>
        <div className="rounded-3xl border-[1.5px] border-dashed border-manual bg-white p-5"><div className="text-[13px] text-manual">Self-reported out</div><div className="nums mt-1.5 text-[26px] font-bold text-manual">{formatUsdc(f.selfReportedOut)}</div></div>
      </section>

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-2">
        <section className="rounded-3xl border border-line bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Recent contributions</h2>
            <Link href={`/c/${campaign.slug}#contributions`} className="text-sm font-semibold text-trail">All {contributions.length}</Link>
          </div>
          <ul className="mt-2">
            {contributions.slice(0, 5).map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft py-3 text-sm last:border-0">
                <span className="nums">{c.amount ? formatUsdc(c.amount) : "—"} · {c.displayName ?? shortKey(c.sourceAccount)}</span>
                {c.status === "verified" ? <StatusBadge kind="verified">Verified</StatusBadge> : c.status === "pending" ? <StatusBadge kind="detected">Verifying…</StatusBadge> : <StatusBadge kind="failed">Failed</StatusBadge>}
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-3xl border border-line bg-white p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Disbursements</h2>
            <Link href={`/console/campaigns/${campaign.id}/disburse`} className="inline-flex min-h-10 items-center rounded-full bg-ink px-4 text-sm font-bold text-signal">+ Record disbursement</Link>
          </div>
          <ul className="mt-2">
            {disbursements.length === 0 && <li className="py-3 text-sm text-muted">Nothing recorded yet.</li>}
            {disbursements.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft py-3 text-sm last:border-0">
                <span>{d.purpose} · <span className="nums">{formatUsdc(d.amount)}</span> <span className="text-muted">· {formatDate(d.disbursedOn)}</span></span>
                {d.evidenceType === "manual" ? (
                  <StatusBadge kind="self-reported">Self-reported</StatusBadge>
                ) : d.verification === "failed" ? (
                  <StatusBadge kind="failed">Amount mismatch</StatusBadge>
                ) : (
                  <StatusBadge kind="verified">On-chain</StatusBadge>
                )}
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-3xl border border-line bg-white p-6">
          <h2 className="text-lg font-bold">Share donation instructions</h2>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <CopyButton value={`/c/${campaign.slug}`} label="campaign link" display="Copy campaign link" className="min-h-10 px-4 text-sm" />
            {sep7 && <CopyButton value={sep7} label="pay link" display="Copy pay link" className="min-h-10 px-4 text-sm" />}
            <Link href={`/c/${campaign.slug}/pay`} className="inline-flex min-h-10 items-center rounded-full border border-line px-4 text-sm font-semibold">Instructions &amp; QR</Link>
          </div>
        </section>
        <section className="rounded-3xl border border-line bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">Details</h2>
            <span className="text-xs text-muted">Changes to the target and purpose are shown publicly</span>
          </div>
          <form className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold sm:col-span-2">Title<input defaultValue={campaign.title} className="min-h-11 rounded-[14px] border border-line px-3.5 text-[15px] font-normal outline-none focus:border-ink" /></label>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">Target (USDC)<input defaultValue={formatUsdc(campaign.target)} className="nums min-h-11 rounded-[14px] border border-line px-3.5 text-[15px] outline-none focus:border-ink" /></label>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">Ends<input defaultValue={campaign.endsAt ? formatDate(campaign.endsAt) : ""} className="min-h-11 rounded-[14px] border border-line px-3.5 text-[15px] font-normal outline-none focus:border-ink" /></label>
            <button type="button" className="min-h-11 justify-self-start rounded-full bg-ink px-5 text-sm font-bold text-white">Save changes</button>
          </form>
        </section>
      </div>
    </>
  );
}
