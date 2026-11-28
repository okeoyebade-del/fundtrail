import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import { StatusBadge } from "@/components/trust/StatusBadge";
import { formatUsdc } from "@/lib/money";
import type { CampaignSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

export function CampaignsTable({ campaigns }: { campaigns: CampaignSummary[] }) {
  return (
    <>
    {/* Phones: one card per campaign */}
    <ul className="grid gap-3 md:hidden">
      {campaigns.map((c) => {
        const draft = c.status === "draft";
        return (
          <li key={c.id}>
            <Link href={draft ? "/console/campaigns/new" : `/console/campaigns/${c.id}`} className="flex gap-3 rounded-[20px] border border-line bg-white p-4">
              {draft ? (
                <span className="grid size-14 flex-none place-items-center rounded-xl border-[1.5px] border-dashed border-line text-faint" aria-hidden><Plus className="size-5" /></span>
              ) : (
                <span className="relative size-14 flex-none overflow-hidden rounded-xl"><Image src={c.cover} alt="" fill sizes="56px" className="object-cover" /></span>
              )}
              <span className="min-w-0 flex-1">
                <span className="flex items-start justify-between gap-2">
                  <strong className="leading-snug">{c.title}</strong>
                  <span className={cn("flex-none rounded-full px-2.5 py-1 text-xs font-bold capitalize", c.status === "active" ? "bg-ink text-signal" : draft ? "border border-line bg-white text-body" : "bg-[#F1F2F4] text-body")}>{c.status}</span>
                </span>
                <span className="nums mt-0.5 block text-xs text-muted">{c.refCode}</span>
                <span className="nums mt-2 block text-sm">
                  {draft ? (
                    <span className="font-semibold text-trail">Finish setup →</span>
                  ) : (
                    <>
                      <span className="font-bold text-verified">{formatUsdc(c.financials.verifiedIn)}</span> / {formatUsdc(c.target)} · {c.financials.verifiedInCount} gifts
                      {c.financials.pendingCount > 0 && <StatusBadge kind="pending" className="ml-2">+{c.financials.pendingCount}</StatusBadge>}
                    </>
                  )}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
    <div className="relative hidden overflow-x-auto rounded-[22px] border border-line bg-white md:block">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="text-left text-xs font-semibold uppercase tracking-[0.06em] text-muted">
            <th scope="col" className="border-b border-line px-4 py-3">Campaign</th>
            <th scope="col" className="border-b border-line px-4 py-3">Status</th>
            <th scope="col" className="border-b border-line px-4 py-3">Verified / goal</th>
            <th scope="col" className="border-b border-line px-4 py-3">Donations</th>
            <th scope="col" className="border-b border-line px-4 py-3">Balance (verified)</th>
            <th scope="col" className="border-b border-line px-4 py-3"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {campaigns.map((c) => {
            const draft = c.status === "draft";
            return (
              <tr key={c.id} className="whitespace-nowrap border-b border-line-soft last:border-0">
                <td className="px-4 py-3.5">
                  <span className="flex items-center gap-3">
                    {draft ? (
                      <span className="grid size-12 flex-none place-items-center rounded-xl border-[1.5px] border-dashed border-line text-faint" aria-hidden><Plus className="size-5" /></span>
                    ) : (
                      <span className="relative size-12 flex-none overflow-hidden rounded-xl"><Image src={c.cover} alt="" fill sizes="48px" className="object-cover" /></span>
                    )}
                    <span>
                      <strong>{c.title}</strong>
                      <br />
                      <span className="nums text-xs text-muted">{c.refCode}{draft && " · add a cover photo"}</span>
                    </span>
                  </span>
                </td>
                <td className="px-4 py-3.5">
                  <span className={cn("rounded-full px-2.5 py-1 text-xs font-bold capitalize", c.status === "active" ? "bg-ink text-signal" : draft ? "border border-line bg-white text-body" : "bg-[#F1F2F4] text-body")}>{c.status}</span>
                </td>
                <td className="nums px-4 py-3.5">{draft ? <span className="text-faint">— / {formatUsdc(c.target)}</span> : <><span className="font-bold text-verified">{formatUsdc(c.financials.verifiedIn)}</span> / {formatUsdc(c.target)}</>}</td>
                <td className="nums px-4 py-3.5">
                  {draft ? <span className="text-faint">—</span> : c.financials.verifiedInCount}
                  {c.financials.pendingCount > 0 && <StatusBadge kind="pending" className="ml-2">+{c.financials.pendingCount} pending</StatusBadge>}
                </td>
                <td className="nums px-4 py-3.5 font-bold">{draft ? <span className="font-normal text-faint">—</span> : formatUsdc(c.financials.verifiedBalance)}</td>
                <td className="px-4 py-3.5">
                  <Link href={draft ? "/console/campaigns/new" : `/console/campaigns/${c.id}`} className="font-bold text-trail">{draft ? "Finish setup →" : "Manage →"}</Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
    </>
  );
}
