import Link from "next/link";
import { Suspense } from "react";
import { ChecksList } from "@/components/trust/ChecksList";
import { CopyButton } from "@/components/trust/CopyButton";
import { StatusBadge } from "@/components/trust/StatusBadge";
import { VerifiedStamp } from "@/components/trust/VerifiedStamp";
import { lookupTransaction, type TxLookup } from "@/lib/data";
import { config, explorer } from "@/lib/config";
import { formatDate, formatDateTime, shortKey } from "@/lib/format";
import { formatUsdc, toStellarAmount } from "@/lib/money";
import { cn } from "@/lib/utils";

export const metadata = { title: "Receipt" };

export default function TxPage(props: PageProps<"/tx/[hash]">) {
  return (
    <div className="mx-auto max-w-7xl px-5 pb-24 pt-10 lg:px-10">
      <Suspense fallback={<div className="skeleton h-[640px] rounded-[28px]" />}>
        <Receipt {...props} />
      </Suspense>
    </div>
  );
}

async function Receipt({ params }: PageProps<"/tx/[hash]">) {
  const { hash } = await params;
  const found = await lookupTransaction(decodeURIComponent(hash));

  if (!found) {
    return (
      <div className="mx-auto max-w-2xl rounded-[28px] border border-line bg-white p-10 text-center">
        <h1 className="display text-4xl">No FundTrail record for this transaction</h1>
        <p className="mt-3 text-muted">
          If you just paid, give it a few seconds and refresh. Payments without the campaign memo land in the organizer&apos;s review queue first.
        </p>
        <p className="nums mt-5 break-all rounded-2xl bg-paper p-3 text-sm text-body">{hash}</p>
        <a href={explorer.tx(hash)} target="_blank" rel="noreferrer" className="mt-6 inline-flex min-h-12 items-center rounded-full bg-ink px-6 font-semibold text-signal">
          Look it up on Stellar ↗
        </a>
      </div>
    );
  }

  return (
    <>
      {found.campaign && (
        <Link href={`/c/${found.campaign.slug}`} className="text-sm text-muted hover:text-ink">
          ← {found.campaign.title}
        </Link>
      )}
      <h1 className="display mt-4 text-5xl sm:text-[56px]">{found.kind === "contribution" ? "Donation receipt" : "Payout receipt"}</h1>
      <p className="mt-3 max-w-2xl text-[17px] text-muted">Everything FundTrail knows about this record, the checks it ran, and how to confirm it yourself without trusting us.</p>
      <div className="mt-9">{found.kind === "contribution" ? <ContributionReceipt found={found} /> : <DisbursementReceipt found={found} />}</div>
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </>
  );
}

function ContributionReceipt({ found }: { found: Extract<TxLookup, { kind: "contribution" }> }) {
  const c = found.record;
  const verified = c.status === "verified";
  const fakeIssuer = c.assetIssuer !== config.usdc.issuer;
  return (
    <article
      className={cn(
        "relative max-w-4xl rounded-[28px] border bg-white p-7 sm:p-9",
        verified ? "border-line shadow-[0_24px_60px_-28px_rgba(4,120,87,.5)]" : "border-line",
      )}
    >
      {verified && (
        <div className="absolute right-6 top-6 hidden sm:block">
          <VerifiedStamp className="text-sm" />
        </div>
      )}
      <div className="text-xs font-bold tracking-[0.1em] text-muted">CONTRIBUTION</div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {c.status === "verified" && <StatusBadge kind="verified">Verified on Stellar</StatusBadge>}
        {c.status === "pending" && <StatusBadge kind="detected">Detected on Stellar · verifying…</StatusBadge>}
        {c.status === "failed" && <StatusBadge kind="failed">Failed · transaction did not succeed</StatusBadge>}
        {c.status === "unmatched" && <StatusBadge kind="unmatched">Unmatched · {c.statusReason?.toLowerCase().replace(/_/g, " ")}</StatusBadge>}
        {c.attribution === "organizer_manual" && <StatusBadge kind="neutral">attributed by organizer</StatusBadge>}
      </div>
      <div className="nums mt-4 text-4xl font-bold tracking-tight min-[380px]:text-5xl">
        {c.amount ? toStellarAmount(c.amount) : "—"} <span className="text-2xl">USDC</span>
      </div>
      {found.campaign && (
        <div className="mt-1.5 text-base">
          → <Link href={`/c/${found.campaign.slug}`} className="font-bold text-trail">{found.campaign.title}</Link>
        </div>
      )}

      <dl className="mt-7 grid grid-cols-[110px_1fr] gap-x-5 gap-y-3 text-sm sm:grid-cols-[130px_1fr]">
        <Row label="Transaction">
          <span className="flex flex-wrap items-center gap-2">
            <span className="nums break-all">{c.txHash}</span>
            <CopyButton value={c.txHash} label="transaction hash" display="Copy" />
          </span>
        </Row>
        {c.ledger && <Row label="Ledger"><span className="nums">{c.ledger.toLocaleString("en-US")} · {formatDateTime(c.closedAt)} UTC</span></Row>}
        <Row label="From">
          <a href={explorer.account(c.sourceAccount)} target="_blank" rel="noreferrer" className="nums font-semibold text-trail">{shortKey(c.sourceAccount)} ↗</a>{" "}
          <span className="text-muted">(donor wallet, public on Stellar)</span>
        </Row>
        <Row label="To">
          <a href={explorer.account(found.account.publicKey)} target="_blank" rel="noreferrer" className="nums font-semibold text-trail">{shortKey(found.account.publicKey)} ↗</a>{" "}
          <span className="text-muted">({found.account.label})</span>
        </Row>
        <Row label="Asset">
          USDC · issuer <span className="nums">{shortKey(c.assetIssuer)}</span>{" "}
          {fakeIssuer ? <StatusBadge kind="failed">Not the accepted issuer</StatusBadge> : <StatusBadge kind="verified">Issued by Circle</StatusBadge>}
        </Row>
        <Row label="Memo">{c.memo ? <><span className="nums">{c.memo}</span> {c.attribution === "memo" && <span className="text-muted">→ matched by memo</span>}</> : <span className="text-muted">none</span>}</Row>
      </dl>

      {c.checks.length > 0 && (
        <>
          <h2 className="mb-3 mt-8 text-[13px] font-bold uppercase tracking-[0.1em] text-muted">Checks FundTrail ran</h2>
          <ChecksList checks={c.checks} className="text-[15px]" />
        </>
      )}

      <div className="mt-8 flex flex-wrap gap-3">
        <a href={explorer.tx(c.txHash)} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center rounded-full bg-ink px-6 font-semibold text-signal">Open in a block explorer ↗</a>
        <a href={explorer.horizonTx(c.txHash)} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center rounded-full border border-line px-6 font-semibold">Raw Stellar data ↗</a>
      </div>
    </article>
  );
}

function DisbursementReceipt({ found }: { found: Extract<TxLookup, { kind: "disbursement" }> }) {
  const d = found.record;
  if (d.evidenceType === "manual") {
    return (
      <article className="ants max-w-3xl rounded-[28px] p-8 text-manual">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-bold tracking-[0.1em]">DISBURSEMENT</span>
          <StatusBadge kind="neutral">✎ Self-reported</StatusBadge>
        </div>
        <div className="nums mt-3 text-4xl font-bold">{formatUsdc(d.amount)} USDC</div>
        <div className="mt-1.5 text-lg font-bold text-ink">{d.purpose}</div>
        <p className="mt-4 rounded-2xl bg-[#F8FAFC] p-4 leading-relaxed">
          <strong className="text-ink">No on-chain evidence.</strong> Entered by the organizer on {formatDate(d.disbursedOn)}. FundTrail can&apos;t verify this payment, and it isn&apos;t included in verified spending.
        </p>
        <dl className="mt-4 grid grid-cols-[120px_1fr] gap-x-5 gap-y-2.5 text-sm">
          <Row label="Recipient">{d.recipientReference}</Row>
          <Row label="Entered date"><span className="nums">{formatDate(d.disbursedOn)}</span></Row>
          <Row label="History">{d.editCount ? `Edited ${d.editCount}× · every change is public` : "Not edited"}</Row>
        </dl>
      </article>
    );
  }
  const verified = d.verification === "verified";
  return (
    <article className={cn("relative max-w-4xl rounded-[28px] border bg-white p-7 sm:p-9", verified ? "border-line shadow-[0_24px_60px_-28px_rgba(46,91,255,.5)]" : "border-failed/60")}>
      {verified && (
        <div className="absolute right-6 top-6 hidden sm:block">
          <VerifiedStamp className="text-sm" />
        </div>
      )}
      <div className="text-xs font-bold tracking-[0.1em] text-muted">DISBURSEMENT</div>
      <div className="mt-3">{verified ? <StatusBadge kind="verified">Verified on Stellar</StatusBadge> : <StatusBadge kind="failed">Verification failed</StatusBadge>}</div>
      <div className="nums mt-4 text-4xl font-bold tracking-tight min-[380px]:text-5xl">{formatUsdc(d.amount)} <span className="text-2xl">USDC</span></div>
      <div className="mt-1.5 text-lg font-bold">{d.purpose}</div>
      <dl className="mt-7 grid grid-cols-[110px_1fr] gap-x-5 gap-y-3 text-sm sm:grid-cols-[130px_1fr]">
        <Row label="Recipient">{d.recipientReference}</Row>
        <Row label="Transaction"><span className="nums break-all">{d.txHash}</span></Row>
        {d.ledger && d.closedAt && <Row label="Ledger"><span className="nums">{d.ledger.toLocaleString("en-US")} · {formatDateTime(d.closedAt)} UTC</span></Row>}
        <Row label="From"><span className="nums">{shortKey(found.account.publicKey)}</span> <span className="text-muted">(campaign account)</span></Row>
      </dl>
      <h2 className="mb-3 mt-8 text-[13px] font-bold uppercase tracking-[0.1em] text-muted">Checks FundTrail ran</h2>
      <ChecksList checks={d.checks} className="text-[15px]" />
      {!verified && <p className="mt-5 text-sm text-muted">Shown publicly with its reason. Not counted in any total until the organizer corrects it.</p>}
      {d.txHash && (
        <div className="mt-8 flex flex-wrap gap-3">
          <a href={explorer.tx(d.txHash)} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center rounded-full bg-ink px-6 font-semibold text-signal">Open in a block explorer ↗</a>
          <a href={explorer.horizonTx(d.txHash)} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center rounded-full border border-line px-6 font-semibold">Raw Stellar data ↗</a>
        </div>
      )}
    </article>
  );
}
