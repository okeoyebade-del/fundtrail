"use client";

import { motion } from "motion/react";
import { useState } from "react";
import type { CampaignStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const OPTIONS: { key: CampaignStatus; label: string }[] = [
  { key: "active", label: "Active" },
  { key: "paused", label: "Paused" },
  { key: "closed", label: "Closed" },
];

/** Backend phase: POST /api/v1/campaigns/:id/status with transition guards, written to the public audit log. */
export function StatusControl({ initial }: { initial: CampaignStatus }) {
  const [status, setStatus] = useState(initial);
  return (
    <div>
      <div role="group" aria-label="Campaign status" className="inline-flex gap-1 rounded-full border border-line bg-white p-1">
        {OPTIONS.map((o) => (
          <button key={o.key} type="button" aria-pressed={status === o.key} onClick={() => setStatus(o.key)} className={cn("relative min-h-11 rounded-full px-5 text-sm font-bold", status === o.key ? "text-signal" : "text-body")}>
            {status === o.key && <motion.span layoutId="status-pill" className="absolute inset-0 rounded-full bg-ink" transition={{ type: "spring", stiffness: 500, damping: 34 }} />}
            <span className="relative">{o.label}</span>
          </button>
        ))}
      </div>
      <p className="mt-2.5 text-[13px] text-muted">
        {status === "active" && "Taking gifts. Donation instructions are public."}
        {status === "paused" && "Instructions hidden. Payments that still arrive are recorded and counted, with a flag."}
        {status === "closed" && "No new gifts. Everything stays public, and late payments are still recorded."}
      </p>
    </div>
  );
}
