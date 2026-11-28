"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

export function CampaignTabs({ slug, active, contributionCount, disbursementCount }: { slug: string; active: "overview" | "trail"; contributionCount: number; disbursementCount: number }) {
  const tabs = [
    { key: "overview", label: "Overview", href: `/c/${slug}` },
    { key: "trail", label: "Money trail", href: `/c/${slug}?tab=trail` },
    { key: "contrib", label: `Contributions`, count: contributionCount, href: `/c/${slug}#contributions` },
    { key: "disb", label: `Disbursements`, count: disbursementCount, href: `/c/${slug}#disbursements` },
    { key: "activity", label: "Activity", href: `/c/${slug}#activity` },
  ];
  return (
    <nav aria-label="Campaign sections" className="flex flex-wrap items-center gap-x-8 border-b border-line">
      {tabs.map((t) => {
        const on = t.key === active;
        return (
          <Link key={t.key} href={t.href} scroll={t.href.includes("#")} aria-current={on ? "page" : undefined} className={cn("relative py-3.5 text-[15px] font-semibold", on ? "text-ink" : "text-muted hover:text-ink")}>
            {t.label} {t.count !== undefined && <span className="nums text-faint">{t.count}</span>}
            {on && <motion.span layoutId="campaign-tab" className="absolute inset-x-0 -bottom-px h-[3px] rounded-full bg-trail" />}
          </Link>
        );
      })}
    </nav>
  );
}
