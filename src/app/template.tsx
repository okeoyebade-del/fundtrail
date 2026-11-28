"use client";

import { motion } from "motion/react";
import { ease } from "@/components/motion/tokens";

/** Every navigation fades and lifts the new page in. */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <motion.div className="flex flex-1 flex-col" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: ease.out }}>
      {children}
    </motion.div>
  );
}
