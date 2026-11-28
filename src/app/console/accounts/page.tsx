import Link from "next/link";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth/current";
import { Landmark } from "lucide-react";
import { StatusBadge } from "@/components/trust/StatusBadge";
import { consoleOverview } from "@/lib/data";
import { shortKey } from "@/lib/format";
import { formatUsdc } from "@/lib/money";

export const metadata = { title: "Receiving accounts" };

export default function AccountsPage() {
  return (
    <div className="px-5 py-9 sm:px-11">
      <h1 className="display text-4xl min-[380px]:text-5xl">Receiving accounts</h1>
      <p className="mt-2 max-w-2xl text-muted">The Stellar accounts your campaigns receive into. FundTrail watches them for incoming gifts and for money going out.</p>
      <Suspense fallback={<div className="skeleton mt-7 h-40 rounded-3xl" />}>
        <List />
      </Suspense>
    </div>
  );
}

async function List() {
  const { accounts, unmatched, outflows, campaigns } = await consoleOverview((await requireSession()).o);
  return (
    <div className="mt-7 grid gap-4 lg:grid-cols-2">
      {accounts.map((a) => {
        const u = unmatched.filter((x) => x.receivingAccountId === a.id).length;
        const o = outflows.filter((x) => x.receivingAccountId === a.id).length;
        return (
          <Link key={a.id} href={`/console/accounts/${a.id}`} className="flex gap-5 rounded-3xl border border-line bg-white p-6 transition-shadow hover:shadow-[0_20px_40px_-24px_rgba(46,91,255,.5)]">
            <span className="grid size-14 flex-none place-items-center rounded-2xl bg-ink"><Landmark className="size-6 text-signal" aria-hidden /></span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2">
                <strong className="text-lg">{a.label}</strong>
                {a.ownershipVerified && <StatusBadge kind="verified">Ownership verified</StatusBadge>}
              </span>
              <span className="nums mt-1 block text-sm text-muted">{shortKey(a.publicKey)} · {formatUsdc(a.onchainBalance)} USDC on Stellar</span>
              <span className="mt-1 block text-sm text-muted">Used by {campaigns.filter((c) => c.receivingAccountId === a.id).length} campaigns</span>
              <span className="mt-3 flex flex-wrap gap-2">
                {u > 0 && <StatusBadge kind="unmatched">{u} unmatched</StatusBadge>}
                {o > 0 && <StatusBadge kind="neutral">{o} unrecorded outflow</StatusBadge>}
              </span>
            </span>
          </Link>
        );
      })}
    </div>
  );
}
