"use client";

import { MotionConfig } from "motion/react";
import { spring } from "./tokens";

/** Honours the OS "reduce motion" setting for every Motion animation in the app. */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={spring.soft}>
      {children}
    </MotionConfig>
  );
}
