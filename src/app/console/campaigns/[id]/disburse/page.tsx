import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth/current";
import { DisbursementForm } from "@/components/console/DisbursementForm";
import { getCampaignById, getReceivingAccount } from "@/lib/data";
import { shortKey } from "@/lib/format";
import { formatUsdc } from "@/lib/money";

export const metadata = { title: "Record disbursement" };

export default function DisbursePage(props: PageProps<"/console/campaigns/[id]/disburse">) {
  return (
    <div className="px-5 py-9 sm:px-11">
      <Suspense fallback={<div className="skeleton h-[600px] rounded-3xl" />}>
        <Content {...props} />
      </Suspense>
    </div>
  );
}

async function Content({ params }: PageProps<"/console/campaigns/[id]/disburse">) {
  const { id } = await params;
  const campaign = await getCampaignById(id);
  const session = await requireSession();
  if (!campaign || campaign.orgId !== session.o) notFound();
  const account = await getReceivingAccount(campaign.receivingAccountId);
  return (
    <>
      <Link href={`/console/campaigns/${campaign.id}`} className="text-sm text-muted hover:text-ink">← {campaign.title}</Link>
      <h1 className="display mt-3 text-4xl min-[380px]:text-5xl">Record a disbursement</h1>
      <p className="mt-2 text-muted">
        Verified balance available: <span className="nums font-bold text-ink">{formatUsdc(campaign.financials.verifiedBalance)} USDC</span>
      </p>
      <DisbursementForm campaignId={campaign.id} balance={formatUsdc(campaign.financials.verifiedBalance)} accountKey={account ? shortKey(account.publicKey) : "the campaign account"} />
    </>
  );
}
