"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { ExternalLink, Home, Landmark, Megaphone } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/console", label: "Home", icon: Home, exact: true },
  { href: "/console/campaigns", label: "Campaigns", icon: Megaphone },
  { href: "/console/accounts", label: "Receiving accounts", icon: Landmark, showBadge: true },
];

function Items({ pathname, unmatchedCount, orgSlug }: { pathname: string | null; unmatchedCount: number; orgSlug: string }) {
  return (
    <nav aria-label="Console" className="flex flex-col gap-1">
      {ITEMS.map((item) => {
        const on = pathname !== null && (item.exact ? pathname === item.href : pathname.startsWith(item.href));
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={on ? "page" : undefined}
            className={cn("relative flex min-h-11 items-center gap-3 rounded-[14px] px-3.5 text-[15px] font-semibold", on ? "text-signal" : "text-white/75 hover:bg-white/5 hover:text-white")}
          >
            {on && <motion.span layoutId="console-nav" className="absolute inset-0 rounded-[14px] bg-signal/12" transition={{ type: "spring", stiffness: 500, damping: 36 }} />}
            <item.icon className="relative size-[18px]" aria-hidden />
            <span className="relative flex-1">{item.label}</span>
            {item.showBadge && unmatchedCount > 0 && <span className="relative rounded-full bg-unmatched px-2 py-0.5 text-xs font-bold text-white">{unmatchedCount}</span>}
          </Link>
        );
      })}
      {orgSlug && <Link href={`/org/${orgSlug}`} className="flex min-h-11 items-center gap-3 rounded-[14px] px-3.5 text-[15px] font-semibold text-white/75 hover:bg-white/5 hover:text-white">
        <ExternalLink className="size-[18px]" aria-hidden /> Public profile
      </Link>}
    </nav>
  );
}

/** Prerendered fallback: no hooks, nothing highlighted. */
export function ConsoleNavStatic({ unmatchedCount = 0, orgSlug }: { unmatchedCount?: number; orgSlug: string }) {
  return <Items pathname={null} unmatchedCount={unmatchedCount} orgSlug={orgSlug} />;
}

export function ConsoleNav({ unmatchedCount, orgSlug }: { unmatchedCount: number; orgSlug: string }) {
  return <Items pathname={usePathname()} unmatchedCount={unmatchedCount} orgSlug={orgSlug} />;
}
