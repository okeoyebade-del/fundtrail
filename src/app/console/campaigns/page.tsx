import Link from "next/link";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth/current";
import { CampaignsTable } from "@/components/console/CampaignsTable";
import { consoleOverview } from "@/lib/data";

export const metadata = { title: "Campaigns · Console" };

export default function ConsoleCampaigns() {
  return (
    <div className="px-5 py-9 sm:px-11">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <h1 className="display text-4xl min-[380px]:text-5xl">Campaigns</h1>
        <Link href="/console/campaigns/new" className="inline-flex min-h-12 items-center rounded-full bg-ink px-6 font-semibold text-signal">+ New campaign</Link>
      </div>
      <div className="mt-7">
        <Suspense fallback={<div className="skeleton h-72 rounded-[22px]" />}>
          <List />
        </Suspense>
      </div>
    </div>
  );
}

async function List() {
  const { campaigns } = await consoleOverview((await requireSession()).o);
  return <CampaignsTable campaigns={campaigns} />;
}
