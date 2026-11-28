"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import type { VerificationCheck } from "@/lib/types";

/** Replays the checks FundTrail ran, ticking each one in sequence. */
export function ChecksList({ checks, className, inView = false }: { checks: VerificationCheck[]; className?: string; inView?: boolean }) {
  const trigger = inView ? { whileInView: "show", viewport: { once: true } } : { animate: "show" };
  return (
    <motion.ul
      initial="hidden"
      {...trigger}
      variants={{ show: { transition: { staggerChildren: 0.18, delayChildren: 0.15 } } }}
      className={cn("flex flex-col gap-2.5", className)}
    >
      {checks.map((c) => (
        <motion.li key={c.label} className="flex items-center gap-3" variants={{ hidden: { opacity: 0, x: -10 }, show: { opacity: 1, x: 0 } }}>
          <svg viewBox="0 0 24 24" className={cn("size-5 flex-none", c.ok ? "text-verified" : "text-failed")} fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" aria-hidden>
            <motion.path d={c.ok ? "M4 12l5 5L20 6" : "M6 6l12 12M18 6L6 18"} variants={{ hidden: { pathLength: 0 }, show: { pathLength: 1, transition: { duration: 0.35 } } }} />
          </svg>
          <span>
            <span className="sr-only">{c.ok ? "Passed: " : "Failed: "}</span>
            {c.label}
          </span>
        </motion.li>
      ))}
    </motion.ul>
  );
}
