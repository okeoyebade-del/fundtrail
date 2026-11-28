"use client";

import Link from "next/link";
import { motion, useMotionValue, useSpring } from "motion/react";
import { cn } from "@/lib/utils";
import { spring } from "./tokens";

const MotionLink = motion.create(Link);

/** A link-button that leans toward the cursor and springs back. */
export function MagneticLink({
  href,
  children,
  className,
  strength = 0.3,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
  strength?: number;
}) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, spring.soft);
  const sy = useSpring(y, spring.soft);
  return (
    <MotionLink
      href={href}
      style={{ x: sx, y: sy }}
      onPointerMove={(e: React.PointerEvent<HTMLAnchorElement>) => {
        const r = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - r.left - r.width / 2) * strength);
        y.set((e.clientY - r.top - r.height / 2) * strength * 1.3);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
      whileTap={{ scale: 0.95 }}
      className={cn("inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-7 py-4 text-base font-semibold", className)}
    >
      {children}
    </MotionLink>
  );
}
