"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export function CopyButton({ value, label, display, className, tone = "light" }: { value: string; label: string; display?: string; className?: string; tone?: "light" | "dark" }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      aria-label={`Copy ${label}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1400);
        } catch {
          /* clipboard blocked: leave state unchanged */
        }
      }}
      className={cn(
        "nums relative inline-flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors",
        tone === "dark" ? "border-ink bg-ink text-signal hover:bg-ink/90" : "border-line bg-white text-ink hover:border-ink/30",
        className,
      )}
    >
      {display ?? value}
      <AnimatePresence mode="wait" initial={false}>
        {copied ? (
          <motion.span key="ok" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }}>
            <Check className="size-3 text-verified" aria-hidden />
          </motion.span>
        ) : (
          <motion.span key="copy" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }}>
            <Copy className="size-3" aria-hidden />
          </motion.span>
        )}
      </AnimatePresence>
      <span role="status" className="sr-only">{copied ? "Copied" : ""}</span>
    </button>
  );
}
