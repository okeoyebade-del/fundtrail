"use client";

import { motion } from "motion/react";
import { spring, stagger } from "./tokens";

/**
 * Headline that reveals word by word (rise + un-blur). `lines` lets each line carry its own class.
 * The full text stays available to screen readers via aria-label.
 */
export function RevealText({
  lines,
  className,
  as = "h1",
}: {
  lines: { text: string; className?: string }[];
  className?: string;
  as?: "h1" | "h2";
}) {
  const Comp = motion[as];
  const label = lines.map((l) => l.text).join(" ");
  let index = 0;
  return (
    <Comp
      className={className}
      aria-label={label}
      initial="hidden"
      animate="show"
      variants={{ show: { transition: { staggerChildren: stagger.base, delayChildren: 0.1 } } }}
    >
      {lines.map((line, li) => (
        <span key={li} className={`block ${line.className ?? ""}`} aria-hidden>
          {line.text.split(" ").map((word, wi, words) => {
            index++;
            return (
              <span key={`${li}-${index}`} className="inline-block overflow-hidden pb-[0.1em] align-bottom">
                <motion.span
                  className="inline-block"
                  variants={{
                    hidden: { y: "110%", rotate: 8, opacity: 0, filter: "blur(10px)" },
                    show: { y: "0%", rotate: 0, opacity: 1, filter: "blur(0px)", transition: spring.snappy },
                  }}
                >
                  {word}
                  {wi < words.length - 1 && "\u00a0" /* no trailing space on the last word, so centred lines stay centred */}
                </motion.span>
              </span>
            );
          })}
        </span>
      ))}
    </Comp>
  );
}
