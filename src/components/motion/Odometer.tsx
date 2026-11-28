"use client";

import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { spring } from "./tokens";

function Digit({ d }: { d: number }) {
  const reduce = useReducedMotion();
  if (reduce) return <span className="inline-block w-[0.62em] text-center">{d}</span>;
  return (
    <span className="relative inline-block h-[1em] w-[0.62em] overflow-hidden">
      <motion.span
        className="absolute inset-x-0 top-0 flex flex-col"
        initial={{ y: "0%" }}
        whileInView={{ y: `${-d * 10}%` }}
        viewport={{ once: true }}
        transition={spring.bouncy}
      >
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className="h-[1em] leading-none">
            {i}
          </span>
        ))}
      </motion.span>
    </span>
  );
}

/**
 * Rolling-digit number. `value` is the already-formatted display string (e.g. "1,240.00"),
 * produced by exact bigint formatting. The exact value is always in the DOM for screen readers.
 */
export function Odometer({ value, srSuffix = "USDC", className }: { value: string; srSuffix?: string; className?: string }) {
  return (
    <span className={cn("nums inline-flex", className)}>
      <span className="sr-only">
        {value} {srSuffix}
      </span>
      <span aria-hidden className="inline-flex leading-none">
        {value.split("").map((ch, i) => (/\d/.test(ch) ? <Digit key={i} d={Number(ch)} /> : <span key={i}>{ch}</span>))}
      </span>
    </span>
  );
}
