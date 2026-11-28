"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { StatusBadge } from "@/components/trust/StatusBadge";
import { explorer } from "@/lib/config";
import { formatDateTime, shortHash, shortKey } from "@/lib/format";
import { formatUsdc } from "@/lib/money";
import type { Contribution, ContributionStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const FILTERS: { key: "all" | ContributionStatus; label: string }[] = [
  { key: "all", label: "All" },
  { key: "verified", label: "Verified" },
  { key: "pending", label: "Pending" },
  { key: "failed", label: "Failed" },
];

function statusCell(c: Contribution) {
  if (c.status === "verified")
    return (
      <span className="flex flex-wrap gap-1.5">
        <StatusBadge kind="verified">Verified on Stellar</StatusBadge>
        {c.attribution === "organizer_manual" && <StatusBadge kind="neutral">organizer-attributed</StatusBadge>}
      </span>
    );
  if (c.status === "pending") return <StatusBadge kind="detected">Detected on Stellar · verifying…</StatusBadge>;
  if (c.status === "failed") return <StatusBadge kind="failed">Failed · {c.statusReason === "TX_FAILED" ? "transaction failed" : c.statusReason?.toLowerCase().replace(/_/g, " ")}</StatusBadge>;
  return <StatusBadge kind="unmatched">Unmatched</StatusBadge>;
}

export function ContributionsTable({ rows, pageSize = 12 }: { rows: Contribution[]; pageSize?: number }) {
  const [filter, setFilter] = useState<"all" | ContributionStatus>("all");
  const [limit, setLimit] = useState(pageSize);
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: rows.length };
    for (const r of rows) c[r.status] = (c[r.status] ?? 0) + 1;
    return c;
  }, [rows]);
  const visible = rows.filter((r) => filter === "all" || r.status === filter);

  return (
    <div>
      <div role="group" aria-label="Filter contributions" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            aria-pressed={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={cn("relative min-h-10 rounded-full border px-3.5 text-[13px] font-semibold", filter === f.key ? "border-ink text-white" : "border-line bg-white text-ink hover:border-ink/40")}
          >
            {filter === f.key && <motion.span layoutId="contrib-filter" className="absolute inset-0 rounded-full bg-ink" transition={{ type: "spring", stiffness: 500, damping: 34 }} />}
            <span className="relative">
              {f.label} <span className="nums opacity-70">{counts[f.key] ?? 0}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="relative mt-4 overflow-x-auto rounded-[22px] border border-line bg-white">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="text-left text-xs font-semibold uppercase tracking-[0.06em] text-muted">
              <th scope="col" className="border-b border-line px-4 py-3">Date (UTC)</th>
              <th scope="col" className="border-b border-line px-4 py-3">Donor</th>
              <th scope="col" className="border-b border-line px-4 py-3">Amount</th>
              <th scope="col" className="border-b border-line px-4 py-3">Status</th>
              <th scope="col" className="border-b border-line px-4 py-3">Transaction</th>
              <th scope="col" className="border-b border-line px-4 py-3"><span className="sr-only">Links</span></th>
            </tr>
          </thead>
          <tbody>
            <AnimatePresence initial={false}>
              {visible.slice(0, limit).map((c, i) => (
                <motion.tr
                  key={c.id}
                  layout
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25, delay: Math.min(i, 12) * 0.025 }}
                  className={cn("border-b border-line-soft whitespace-nowrap last:border-0", c.status === "pending" && "bg-pending-bg/70")}
                >
                  <td className="nums px-4 py-3.5 text-body">{formatDateTime(c.closedAt)}</td>
                  <td className="px-4 py-3.5">{c.displayName ?? <span className="nums text-body">{shortKey(c.sourceAccount)}</span>}</td>
                  <td className={cn("nums px-4 py-3.5 font-bold", c.status === "failed" && "text-faint line-through")}>{c.amount ? formatUsdc(c.amount) : "—"}</td>
                  <td className="px-4 py-3.5">{statusCell(c)}</td>
                  <td className="nums px-4 py-3.5 text-body">{shortHash(c.txHash)}</td>
                  <td className="px-4 py-3.5">
                    <Link href={`/tx/${c.txHash}`} className="font-semibold text-trail hover:text-trail-deep">
                      {c.status === "verified" ? "Receipt" : "Details"}
                    </Link>
                    {c.status === "verified" && (
                      <>
                        {" · "}
                        <a href={explorer.tx(c.txHash)} target="_blank" rel="noreferrer" className="font-semibold text-trail hover:text-trail-deep">
                          Explorer ↗
                        </a>
                      </>
                    )}
                  </td>
                </motion.tr>
              ))}
            </AnimatePresence>
          </tbody>
        </table>
      </div>
      {visible.length > limit && (
        <button type="button" onClick={() => setLimit((l) => l + pageSize * 2)} className="mt-4 min-h-11 rounded-full border border-line bg-white px-5 text-sm font-semibold hover:border-ink/40">
          Show more ({visible.length - limit} left)
        </button>
      )}
      <p className="mt-3 text-[13px] text-muted">Wallet addresses and amounts are public on Stellar. Names appear only when a donor chose to show theirs. Emails are never shown.</p>
    </div>
  );
}
