import { Suspense } from "react";
import { requireSession } from "@/lib/auth/current";
import { consoleOverview } from "@/lib/data";
import { shortKey } from "@/lib/format";
import { Wizard } from "./Wizard";

export const metadata = { title: "New campaign" };

export default function NewCampaignPage() {
  return (
    <div className="px-5 py-9 sm:px-11">
      <Suspense fallback={<div className="skeleton h-[560px] rounded-3xl" />}>
        <WizardWithAccounts />
      </Suspense>
    </div>
  );
}

async function WizardWithAccounts() {
  const { accounts, campaigns } = await consoleOverview((await requireSession()).o);
  return (
    <Wizard
      existingAccounts={accounts.map((a) => ({
        id: a.id,
        label: a.label,
        key: shortKey(a.publicKey),
        campaigns: campaigns.filter((c) => c.receivingAccountId === a.id && c.status !== "draft").length,
      }))}
    />
  );
}
