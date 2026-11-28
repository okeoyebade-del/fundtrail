"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

export const NAV = [
  { href: "/campaigns", label: "Campaigns" },
  { href: "/#how", label: "How it works" },
  { href: "/signin", label: "For organizers" },
];

/** Plain nav, used as the prerendered fallback before the current path is known. */
export function StaticNavLinks() {
  return (
    <>
      {NAV.map((item) => (
        <Link key={item.href} href={item.href} className="relative py-1 text-body hover:text-ink">
          {item.label}
        </Link>
      ))}
    </>
  );
}

export function NavLinks() {
  const pathname = usePathname();
  return (
    <>
      {NAV.map((item) => {
        const active = item.href !== "/#how" && pathname.startsWith(item.href);
        return (
          <Link key={item.href} href={item.href} className={cn("relative py-1", active ? "text-ink" : "text-body hover:text-ink")} aria-current={active ? "page" : undefined}>
            {item.label}
            {active && <motion.span layoutId="nav-underline" className="absolute inset-x-0 -bottom-[15px] h-[3px] rounded-full bg-trail" />}
          </Link>
        );
      })}
    </>
  );
}
