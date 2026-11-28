"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { assignUnmatchedAction } from "@/app/console/actions";
import { StatusBadge } from "@/components/trust/StatusBadge";

export interface UnmatchedRow {
  id: string;
  amount: string;
  reason: "MEMO_MISSING" | "MEMO_UNKNOWN" | "ASSET_NOT_ACCEPTED" | string;
  memo: string | null;
  from: string;
  hash: string;
  when: string;
  issuer: string;
}

const REASONS: Record<string, string> = {
  MEMO_MISSING: "Memo missing",
  MEMO_UNKNOWN: "Unknown memo",
  ASSET_NOT_ACCEPTED: "Asset not accepted",
};

/** Assigns an unmatched payment to a campaign. It then counts as verified, shown publicly as organizer-attributed. */
export function UnmatchedQueue({ rows, campaigns }: { rows: UnmatchedRow[]; campaigns: { id: string; title: string }[] }) {
  const [items, setItems] = useState(rows);
  const [choice, setChoice] = useState<Record<string, string>>({});
  const [assigned, setAssigned] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  const router = useRouter();

  return (
    <div>
      <div className="overflow-hidden rounded-[22px] border border-line bg-white">
        <AnimatePresence initial={false}>
          {items.length === 0 && (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-8 text-center text-muted">
              All clear. Nothing waiting to be matched.
            </motion.p>
          )}
          {items.map((r) => {
            const notAccepted = r.reason === "ASSET_NOT_ACCEPTED";
            return (
              <motion.div
                key={r.id}
                layout
                exit={{ opacity: 0, x: 60, height: 0, paddingTop: 0, paddingBottom: 0 }}
                transition={{ duration: 0.35 }}
                className={`flex flex-wrap items-center gap-4 border-b border-line-soft px-5 py-4 last:border-0 ${notAccepted ? "bg-paper" : ""}`}
              >
                <div className="min-w-0 flex-[1_1_280px]">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className={`nums text-xl font-bold ${notAccepted ? "text-faint" : ""}`}>{r.amount} {notAccepted ? "“USDC”" : "USDC"}</span>
                    {notAccepted ? (
                      <StatusBadge kind="failed">Asset not accepted · issuer {r.issuer}</StatusBadge>
                    ) : (
                      <StatusBadge kind="unmatched">{REASONS[r.reason] ?? r.reason}{r.memo ? ` ${r.memo}` : ""}</StatusBadge>
                    )}
                  </div>
                  <div className="nums mt-1 text-[13px] text-muted">from {r.from} · tx {r.hash} · {r.when}</div>
                </div>
                {notAccepted ? (
                  <span className="max-w-72 text-[13px] text-muted">Same code, different issuer. It can never be assigned or counted.</span>
                ) : (
                  <div className="flex w-full min-w-0 items-center gap-2.5 sm:w-auto">
                    <label className="flex min-w-0 flex-1 items-center gap-2 text-sm">
                      <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">Assign to</span>
                      <select
                        value={choice[r.id] ?? ""}
                        onChange={(e) => setChoice((c) => ({ ...c, [r.id]: e.target.value }))}
                        aria-label="Assign to campaign"
                        className="min-h-11 min-w-0 flex-1 rounded-full border border-line bg-white px-3.5 text-sm font-semibold"
                      >
                        <option value="">Choose a campaign</option>
                        {campaigns.map((c) => (
                          <option key={c.id} value={c.id}>{c.title}</option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      disabled={!choice[r.id]}
                      onClick={() =>
                        start(async () => {
                          const res = await assignUnmatchedAction(r.id, choice[r.id]!);
                          if (!res.ok) return setError(res.error);
                          setError(null);
                          setAssigned((a) => [...a, `${r.amount} USDC → ${campaigns.find((c) => c.id === choice[r.id])?.title}`]);
                          setItems((xs) => xs.filter((x) => x.id !== r.id));
                          router.refresh();
                        })
                      }
                      className="min-h-11 rounded-full bg-ink px-5 text-sm font-bold text-signal disabled:opacity-35"
                    >
                      Assign
                    </button>
                  </div>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-failed">{error}</p>}
      <AnimatePresence>
        {assigned.map((a) => (
          <motion.p key={a} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="mt-3 flex items-center gap-2 text-sm font-semibold text-verified">
            <Check className="size-4" strokeWidth={3} aria-hidden /> Assigned {a}. It now counts as verified, marked organizer-attributed.
          </motion.p>
        ))}
      </AnimatePresence>
    </div>
  );
}
