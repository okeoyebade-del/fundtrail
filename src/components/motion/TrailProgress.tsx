"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { spring } from "./tokens";

/** Verified-only progress bar: springs to its value on first view, with a shimmer and milestone dots. */
export function TrailProgress({ pct, size = "md", label }: { pct: number; size?: "sm" | "md" | "lg"; label?: string }) {
  const p = Math.max(0, Math.min(pct, 100));
  return (
    <div
      className={cn("relative overflow-hidden rounded-full bg-line", size === "sm" ? "h-2" : size === "lg" ? "h-3.5" : "h-2.5")}
      role="progressbar"
      aria-valuenow={Math.round(p)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label ?? "Verified progress toward goal"}
    >
      <motion.div
        className="absolute inset-y-0 left-0 w-full origin-left rounded-full bg-gradient-to-r from-trail to-verified"
        initial={{ scaleX: 0 }}
        whileInView={{ scaleX: p / 100 }}
        viewport={{ once: true }}
        transition={{ ...spring.heavy, delay: 0.15 }}
      />
      <div className="shimmer-overlay absolute inset-0" />
      {size !== "sm" &&
        [25, 50, 75].map((m) => (
          <motion.span
            key={m}
            className="absolute top-1/2 size-1.5 -translate-y-1/2 rounded-full bg-white/90"
            style={{ left: `${m}%` }}
            initial={{ scale: 0 }}
            whileInView={{ scale: p >= m ? 1.5 : 1 }}
            viewport={{ once: true }}
            transition={{ ...spring.bouncy, delay: 0.2 + (m / 100) * 1.1 }}
          />
        ))}
    </div>
  );
}
