"use client";

import { AnimatePresence, motion } from "motion/react";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { config } from "@/lib/config";
import { shortKey } from "@/lib/format";

interface Incoming {
  id: string;
  amount: string;
  from: string;
}

/**
 * Watches the campaign's receiving account directly on Stellar while the page is open.
 * A new payment shows as "Detected on Stellar · verifying…" (a hint only) and asks the server to refresh.
 * It only becomes ✓ Verified when the server-verified record arrives (UI-DESIGN §6.12, trust rule 1).
 */
export function LiveIncoming({ receivingKey }: { receivingKey: string }) {
  const [items, setItems] = useState<Incoming[]>([]);
  const router = useRouter();

  useEffect(() => {
    if (typeof EventSource === "undefined") return;
    const es = new EventSource(`${config.horizonUrl}/accounts/${receivingKey}/payments?cursor=now`);
    es.onmessage = (e) => {
      try {
        const p = JSON.parse(e.data);
        if (p?.to !== receivingKey || !p.amount) return;
        setItems((xs) => [{ id: p.id, amount: p.amount, from: p.from }, ...xs].slice(0, 3));
        // Backend phase: POST /api/v1/campaigns/:id/refresh, then the server-rendered list updates.
        setTimeout(() => router.refresh(), 6000);
      } catch {
        /* ignore keep-alives */
      }
    };
    // Unknown/unfunded accounts return 404; stop instead of reconnecting forever.
    es.onerror = () => es.close();
    return () => es.close();
  }, [receivingKey, router]);

  return (
    <div aria-live="polite">
      <AnimatePresence>
        {items.map((i) => (
          <motion.div
            key={i.id}
            initial={{ opacity: 0, y: -10, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-3 flex items-center gap-3 rounded-2xl border border-pending/30 bg-pending-bg px-4 py-3 text-sm font-semibold text-pending"
          >
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Detected on Stellar · {Number(i.amount).toFixed(2)} USDC from <span className="nums">{shortKey(i.from)}</span> · verifying…
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
