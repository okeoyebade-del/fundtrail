"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useScroll, useTransform } from "motion/react";
import { ArrowRight, Flag, Heart, SearchCheck } from "lucide-react";
import { useRef } from "react";
import { stagger } from "./tokens";

const COLUMNS: { src: string; h: number }[][] = [
  [{ src: "wall-s3", h: 200 }, { src: "library", h: 260 }, { src: "wall-w12", h: 200 }],
  [{ src: "wall-s4", h: 260 }, { src: "wall-w4", h: 200 }, { src: "meals", h: 260 }],
  [{ src: "wall-s6", h: 220 }, { src: "water", h: 260 }, { src: "wall-l2", h: 220 }],
  [{ src: "wall-s9", h: 240 }, { src: "wall-c8", h: 220 }, { src: "wall-w5", h: 260 }],
  [{ src: "wall-s11", h: 260 }, { src: "flood", h: 220 }, { src: "wall-s13", h: 240 }],
  [{ src: "wall-s5", h: 220 }, { src: "well", h: 260 }, { src: "solar", h: 220 }],
];

const OPTIONS = [
  { href: "/campaigns", title: "I want to give", body: "Pick a cause and watch your gift land", icon: Heart, tint: "bg-verified-bg text-verified" },
  { href: "/signin", title: "I run a campaign", body: "Raise in the open and publish every payout", icon: Flag, tint: "bg-[#EEF2FF] text-trail" },
  { href: "/tx/9f3ac21e", title: "I'm checking the numbers", body: "Open the receipts, hashes and raw records", icon: SearchCheck, tint: "bg-unmatched-bg text-unmatched" },
];

export function AudienceWall() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const up = useTransform(scrollYProgress, [0, 1], [80, -200]);
  const down = useTransform(scrollYProgress, [0, 1], [-200, 80]);

  return (
    <section ref={ref} className="relative overflow-hidden bg-ink px-6 py-32">
      <div aria-hidden className="absolute -inset-10 grid grid-cols-3 gap-[18px] opacity-60 md:grid-cols-6">
        {COLUMNS.map((col, i) => (
          <motion.div key={i} style={{ y: i % 2 ? down : up }} className="flex flex-col gap-[18px]">
            {col.map((img) => (
              <div key={img.src} className="relative overflow-hidden rounded-[22px]" style={{ height: img.h }}>
                <Image src={`/images/${img.src}.jpg`} alt="" fill sizes="(min-width: 768px) 17vw, 33vw" className="object-cover" />
              </div>
            ))}
          </motion.div>
        ))}
      </div>
      <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-ink via-ink/20 to-ink" />

      <motion.div
        className="relative mx-auto max-w-[620px] rounded-[32px] bg-white p-8 shadow-[0_40px_80px_-30px_rgba(0,0,0,.6)] sm:p-12"
        initial={{ opacity: 0, y: 40, scale: 0.96 }}
        whileInView={{ opacity: 1, y: 0, scale: 1 }}
        viewport={{ once: true, margin: "-120px" }}
        transition={{ type: "spring", stiffness: 120, damping: 18 }}
      >
        <h2 className="display text-center text-4xl sm:text-[44px]">What brings you here?</h2>
        <p className="mb-7 mt-3 text-center text-[17px] text-muted">Whoever you are, you see the same open record.</p>
        <motion.ul
          className="flex flex-col gap-3.5"
          initial="hidden"
          whileInView="show"
          viewport={{ once: true }}
          variants={{ show: { transition: { staggerChildren: stagger.loose, delayChildren: 0.2 } } }}
        >
          {OPTIONS.map((o) => (
            <motion.li key={o.title} variants={{ hidden: { opacity: 0, x: -16 }, show: { opacity: 1, x: 0 } }}>
              <Link href={o.href} className="group flex items-center gap-4 rounded-full border-2 border-ink py-3.5 pl-3.5 pr-6 transition-colors hover:bg-ink hover:text-white">
                <span className={`grid size-14 flex-none place-items-center rounded-full ${o.tint}`}>
                  <o.icon className="size-6" aria-hidden />
                </span>
                <span className="flex-1">
                  <span className="block text-lg font-bold">{o.title}</span>
                  <span className="mt-0.5 block text-sm text-muted group-hover:text-white/70">{o.body}</span>
                </span>
                <ArrowRight className="size-5 transition-transform group-hover:translate-x-1.5" aria-hidden />
              </Link>
            </motion.li>
          ))}
        </motion.ul>
      </motion.div>
    </section>
  );
}
