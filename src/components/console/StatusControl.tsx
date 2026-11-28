"use client";

import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setCampaignStatusAction } from "@/app/console/actions";
import type { CampaignStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const OPTIONS: { key: CampaignStatus; label: string }[] = [
  { key: "active", label: "Active" },
  { key: "paused", label: "Paused" },
  { key: "closed", label: "Closed" },
];

/** Changes the campaign status (saved immediately; the public page reflects it). */
export function StatusControl({ initial, campaignId }: { initial: CampaignStatus; campaignId: string }) {
  const [status, setStatus] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  const router = useRouter();
  const choose = (next: CampaignStatus) => {
    const prev = status;
    setStatus(next);
    setError(null);
    start(async () => {
      const r = await setCampaignStatusAction(campaignId, next as "active" | "paused" | "closed");
      if (!r.ok) {
        setStatus(prev);
        setError(r.error);
      } else router.refresh();
    });
  };
  return (
    <div>
      <div role="group" aria-label="Campaign status" className="inline-flex gap-1 rounded-full border border-line bg-white p-1">
        {OPTIONS.map((o) => (
          <button key={o.key} type="button" aria-pressed={status === o.key} onClick={() => choose(o.key)} className={cn("relative min-h-11 rounded-full px-5 text-sm font-bold", status === o.key ? "text-signal" : "text-body")}>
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
      {error && <p role="alert" className="mt-1 text-[13px] font-semibold text-failed">{error}</p>}
    </div>
  );
}
