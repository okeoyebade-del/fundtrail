"use client";

import type { SealedLiveQuery } from "@neon/realtime/client";
import { useLiveQuery } from "@neon/realtime-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import type { LatestSync } from "@/lib/realtime/server";

async function renew(): Promise<SealedLiveQuery<LatestSync>> {
  const res = await fetch("/api/realtime/sync-status", { method: "POST" });
  if (!res.ok) throw new Error(`Could not renew the live query (${res.status})`);
  return (await res.json()) as SealedLiveQuery<LatestSync>;
}

/**
 * Footer heartbeat, live from Postgres via Neon Realtime: when the `sync` Neon Function writes a new
 * sync_runs row, the ledger number updates here without a reload.
 */
export function LiveSyncStatus({ sealedQuery, initialData }: { sealedQuery: SealedLiveQuery<LatestSync>; initialData: LatestSync[] }) {
  const [query] = useState(sealedQuery); // renewals go through refreshQuery
  const { data, status } = useLiveQuery(query, { refreshQuery: renew, initialData }); // renew is module-level, so stable
  const latest = (data ?? initialData)[0];

  return (
    <span className="inline-flex items-center gap-2" data-realtime-status={status} data-ledger={latest?.ledger ?? ""}>
      <span className={`size-2 rounded-full ${status === "error" ? "bg-faint" : "animate-pulse-dot bg-verified"}`} aria-hidden />
      {latest ? (
        <>
          Synced with Stellar · ledger{" "}
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={latest.ledger} className="nums" initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 8, opacity: 0 }}>
              #{latest.ledger.toLocaleString("en-US")}
            </motion.span>
          </AnimatePresence>
          {status === "live" && <span className="rounded-full bg-verified-bg px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-verified">live</span>}
        </>
      ) : (
        "Waiting for the first Stellar sync"
      )}
    </span>
  );
}
