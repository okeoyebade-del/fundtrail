"use client";

import { motion, useAnimate, useReducedMotion } from "motion/react";
import { useEffect } from "react";
import { cn } from "@/lib/utils";

/**
 * The "✓ VERIFIED ON STELLAR" stamp. Slams in, shakes its container once, and fires confetti
 * only when `celebrate` is set (the donor's own, server-verified donation).
 */
export function VerifiedStamp({ celebrate = false, className, dark = false }: { celebrate?: boolean; className?: string; dark?: boolean }) {
  const [scope, animate] = useAnimate();
  const reduce = useReducedMotion();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await animate(scope.current, { scale: [2.4, 1], rotate: [-18, -6], opacity: [0, 1] }, { type: "spring", stiffness: 420, damping: 16 });
      if (cancelled) return;
      const parent = scope.current?.parentElement;
      if (parent && !reduce) await animate(parent, { x: [0, -6, 6, -3, 3, 0] }, { duration: 0.35 });
      if (celebrate && !reduce && !cancelled) {
        const confetti = (await import("canvas-confetti")).default;
        confetti({ particleCount: 140, spread: 75, origin: { y: 0.55 }, colors: ["#2E5BFF", "#047857", "#D4FF3A", "#0B0D17"] });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [animate, scope, celebrate, reduce]);

  return (
    <motion.div
      ref={scope}
      style={{ opacity: 0 }}
      className={cn(
        "inline-block rounded-2xl border-[5px] px-6 py-3 text-xl font-black uppercase tracking-[0.16em]",
        dark ? "border-signal text-signal" : "border-verified text-verified",
        className,
      )}
    >
      ✓ Verified on Stellar
    </motion.div>
  );
}
