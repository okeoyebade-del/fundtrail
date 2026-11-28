import Link from "next/link";
import { Suspense } from "react";
import { Search } from "lucide-react";
import { CampaignCard, CampaignCardSkeleton } from "@/components/site/CampaignCard";
import { listCampaigns } from "@/lib/data";
import { formatUsdc, toUnits } from "@/lib/money";
import type { CampaignStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export const metadata = { title: "Campaigns" };

const STATUSES: { key: CampaignStatus; label: string }[] = [
  { key: "active", label: "Active" },
  { key: "paused", label: "Paused" },
  { key: "closed", label: "Closed" },
];
const CAUSES = ["Water", "Education", "Health", "Relief", "Community"];

export default function CampaignsPage(props: PageProps<"/campaigns">) {
  return (
    <div className="mx-auto max-w-7xl px-5 pb-24 pt-14 lg:px-10">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="display text-5xl min-[380px]:text-6xl sm:text-7xl">Campaigns</h1>
          <p className="mt-3 text-[17px] text-muted">
            Progress bars count <strong className="text-verified">verified on-chain</strong> donations only.
          </p>
        </div>
        <form action="/campaigns" className="flex min-w-[300px] flex-1 items-center gap-2.5 rounded-full border border-line bg-white px-4 sm:max-w-md">
          <Search className="size-4 text-muted" aria-hidden />
          <label htmlFor="q" className="sr-only">Search campaigns</label>
          <Suspense fallback={<input id="q" name="q" type="search" className="min-h-12 w-full bg-transparent outline-none" />}>
            <SearchInput {...props} />
          </Suspense>
        </form>
      </div>
      <Suspense
        fallback={
          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => <CampaignCardSkeleton key={i} />)}
          </div>
        }
      >
        <Results {...props} />
      </Suspense>
    </div>
  );
}

async function SearchInput({ searchParams }: PageProps<"/campaigns">) {
  const sp = await searchParams;
  return <input id="q" name="q" type="search" defaultValue={typeof sp.q === "string" ? sp.q : ""} placeholder="Search by title, organization or memo" className="min-h-12 w-full bg-transparent text-[15px] outline-none placeholder:text-faint" />;
}

function chipHref(current: Record<string, string | undefined>, patch: Record<string, string | undefined>) {
  const next = { ...current, ...patch };
  const qs = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]).toString();
  return qs ? `/campaigns?${qs}` : "/campaigns";
}

async function Results({ searchParams }: PageProps<"/campaigns">) {
  const sp = await searchParams;
  const status = (STATUSES.find((s) => s.key === sp.status)?.key ?? "active") as CampaignStatus;
  const category = typeof sp.cause === "string" && CAUSES.includes(sp.cause) ? sp.cause : undefined;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const current = { status: sp.status as string | undefined, cause: category, q };

  const all = await listCampaigns({ q, category });
  const campaigns = all.filter((c) => c.status === status);
  const total = campaigns.reduce((a, c) => a + toUnits(c.financials.verifiedIn), 0n);
  const countFor = (s: CampaignStatus) => all.filter((c) => c.status === s).length;

  return (
    <>
      <div className="mt-8 flex flex-wrap items-center gap-5 border-y border-line py-3.5">
        <div role="group" aria-label="Status" className="flex flex-wrap gap-2">
          {STATUSES.map((s) => (
            <Link key={s.key} href={chipHref(current, { status: s.key === "active" ? undefined : s.key })} aria-current={status === s.key ? "true" : undefined} className={chip(status === s.key)}>
              {s.label} <span className="nums opacity-70">{countFor(s.key)}</span>
            </Link>
          ))}
        </div>
        <span className="hidden h-7 w-px bg-line sm:block" aria-hidden />
        <div role="group" aria-label="Cause" className="flex flex-wrap gap-2">
          <Link href={chipHref(current, { cause: undefined })} className={chip(!category)}>All causes</Link>
          {CAUSES.map((c) => (
            <Link key={c} href={chipHref(current, { cause: c })} className={chip(category === c)}>
              {c}
            </Link>
          ))}
        </div>
      </div>
      <p className="mt-6 text-sm text-muted">
        {campaigns.length} {status} {campaigns.length === 1 ? "campaign" : "campaigns"}
        {q ? <> matching “{q}”</> : null} · <span className="nums">{formatUsdc(total)}</span> USDC verified across them
      </p>
      {campaigns.length === 0 ? (
        <div className="mt-6 rounded-[28px] border border-dashed border-line bg-white p-14 text-center">
          <p className="display text-3xl">Nothing here yet.</p>
          <p className="mt-2 text-muted">Try another cause or clear your search.</p>
          <Link href="/campaigns" className="mt-5 inline-flex min-h-11 items-center rounded-full bg-ink px-5 font-semibold text-signal">Show all active campaigns</Link>
        </div>
      ) : (
        <div className="mt-5 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {campaigns.map((c, i) => (
            <CampaignCard key={c.id} campaign={c} priority={i < 3} />
          ))}
        </div>
      )}
    </>
  );
}

function chip(on: boolean) {
  return cn("inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors", on ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-ink/40");
}
