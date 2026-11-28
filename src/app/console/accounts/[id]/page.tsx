import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth/current";
import { Landmark } from "lucide-react";
import { RescanButton } from "@/components/console/RescanButton";
import { SyncNowButton } from "@/components/console/SyncNowButton";
import { UnmatchedQueue } from "@/components/console/UnmatchedQueue";
import { StatusBadge } from "@/components/trust/StatusBadge";
import { accountActivity } from "@/lib/data";
import { explorer } from "@/lib/config";
import { formatDateTime, shortHash, shortKey } from "@/lib/format";
import { formatUsdc } from "@/lib/money";

export const metadata = { title: "Receiving account" };

export default function AccountPage(props: PageProps<"/console/accounts/[id]">) {
  return (
    <div className="px-5 py-9 sm:px-11">
      <Suspense fallback={<div className="skeleton h-[560px] rounded-3xl" />}>
        <Content {...props} />
      </Suspense>
    </div>
  );
}

async function Content({ params }: PageProps<"/console/accounts/[id]">) {
  const { id } = await params;
  const data = await accountActivity(id);
  const session = await requireSession();
  if (!data || data.account.orgId !== session.o) notFound();
  const { account, unmatched, outflows, campaigns } = data;
  const live = campaigns.filter((c) => c.status !== "draft");

  return (
    <>
      <Link href="/console/accounts" className="text-sm text-muted hover:text-ink">← Receiving accounts</Link>
      <div className="mt-3 flex flex-wrap items-center gap-6 rounded-3xl border border-line bg-white p-6">
        <span className="grid size-14 flex-none place-items-center rounded-2xl bg-ink"><Landmark className="size-6 text-signal" aria-hidden /></span>
        <div className="min-w-0 flex-[1_1_320px]">
          <h1 className="display text-[34px]">{account.label}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2.5 text-sm">
            <a href={explorer.account(account.publicKey)} target="_blank" rel="noreferrer" className="nums font-semibold text-trail">{shortKey(account.publicKey)} ↗</a>
            {account.ownershipVerified && <StatusBadge kind="verified">Ownership verified</StatusBadge>}
            {account.trustlineOk && <StatusBadge kind="verified">USDC enabled</StatusBadge>}
            <span className="text-muted">Used by: {live.map((c) => `${c.title.split(" — ")[0]} (${c.refCode})`).join(", ")}</span>
          </div>
        </div>
        <div className="text-right text-[13px] text-muted">
          USDC on Stellar
          <br />
          <span className="nums text-[22px] font-bold text-ink">{formatUsdc(account.onchainBalance)}</span>
          <br />
          synced {formatDateTime(account.lastSyncedAt)}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-start gap-3">
        <SyncNowButton />
        <RescanButton accountId={account.id} />
      </div>

      <section className="mt-9">
        <h2 className="display text-[30px]">Unmatched payments</h2>
        <p className="mb-4 mt-1.5 max-w-3xl text-sm text-muted">
          Real payments to this account that couldn&apos;t be tied to a campaign. They count nowhere until you assign them. Assignments are public and marked <em>organizer-attributed</em>.
        </p>
        <UnmatchedQueue
          campaigns={live.map((c) => ({ id: c.id, title: c.title.split(" — ")[0] }))}
          rows={unmatched.map((u) => ({
            id: u.id,
            amount: formatUsdc(u.amount ?? "0"),
            reason: u.statusReason ?? "",
            memo: u.memo,
            from: shortKey(u.sourceAccount),
            hash: shortHash(u.txHash),
            when: formatDateTime(u.closedAt),
            issuer: shortKey(u.assetIssuer),
          }))}
        />
      </section>

      <section id="outflows" className="mt-11 scroll-mt-10">
        <h2 className="display text-[30px]">Unrecorded outflows</h2>
        <p className="mb-4 mt-1.5 text-sm text-muted">Money that left this account with no disbursement record yet. Reviewers can see these too.</p>
        {outflows.length === 0 ? (
          <p className="rounded-[22px] border border-line bg-white p-8 text-center text-muted">Every outgoing payment has a record.</p>
        ) : (
          <div className="overflow-hidden rounded-[22px] border border-trail/30 bg-white">
            {outflows.map((o) => (
              <div key={o.id} className="flex flex-wrap items-center gap-4 border-b border-line-soft px-5 py-4 last:border-0">
                <div className="min-w-0 flex-[1_1_280px]">
                  <div className="nums text-xl font-bold">↗ {formatUsdc(o.amount)} USDC</div>
                  <div className="nums mt-1 text-[13px] text-muted">to {shortKey(o.to)} · tx {shortHash(o.txHash)} · {formatDateTime(o.closedAt)}</div>
                </div>
                {live[0] && (
                  <Link href={`/console/campaigns/${live[0].id}/disburse`} className="inline-flex min-h-11 items-center rounded-full bg-trail px-5 text-sm font-bold text-white">Record as disbursement</Link>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
