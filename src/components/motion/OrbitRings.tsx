"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { config } from "@/lib/config";

/** Streams real ledger closes straight from Horizon in the browser (no backend, no DB cost). */
export function useLedgerHeartbeat() {
  const [ledger, setLedger] = useState<number | null>(null);
  useEffect(() => {
    if (typeof EventSource === "undefined") return;
    const es = new EventSource(`${config.horizonUrl}/ledgers?cursor=now`);
    es.onmessage = (e) => {
      try {
        const d = JSON.parse(e.data);
        if (d && typeof d === "object" && typeof d.sequence === "number") setLedger(d.sequence);
      } catch {
        /* first message is the string "hello" */
      }
    };
    return () => es.close();
  }, []);
  return ledger;
}

/** Giveth-style dashed orbit rings that ripple each time Stellar closes a ledger. */
export function OrbitRings({ className }: { className?: string }) {
  const ledger = useLedgerHeartbeat();
  const reduce = useReducedMotion();
  return (
    <div aria-hidden className={`pointer-events-none absolute left-1/2 top-[640px] size-0 ${className ?? ""}`}>
      {[360, 620, 900, 1200].map((s, i) => (
        <motion.div
          key={s}
          className="absolute left-0 top-0 rounded-full border border-dashed"
          style={{ width: s, height: s, x: "-50%", y: "-50%", borderColor: `rgba(46,91,255,${0.28 - i * 0.05})` }}
          animate={reduce ? undefined : { rotate: i % 2 ? -360 : 360 }}
          transition={{ duration: 90 + i * 40, repeat: Infinity, ease: "linear" }}
        />
      ))}
      <AnimatePresence>
        {ledger !== null && !reduce && (
          <motion.div
            key={ledger}
            className="absolute left-0 top-0 size-[360px] rounded-full border-2 border-trail"
            style={{ x: "-50%", y: "-50%" }}
            initial={{ scale: 1, opacity: 0.55 }}
            animate={{ scale: 2.8, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 2.4, ease: "easeOut" }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
