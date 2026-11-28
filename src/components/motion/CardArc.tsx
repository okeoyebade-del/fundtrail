"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";

export interface ArcCard {
  href: string;
  title: string;
  image: string;
  alt: string;
  verified: string;
  target: string;
  pct: number;
}

const TRAIL = "M40 300 C 220 380, 380 240, 600 330 S 980 260, 1160 320";

/** GoFundMe-style fan of live campaign cards, dealt out on a spring, with the money trail running beneath. */
export function CardArc({ cards }: { cards: ArcCard[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const spread = useTransform(scrollYProgress, [0.25, 0.65], [1, 1.08]);
  const mid = (cards.length - 1) / 2;

  return (
    <div ref={ref} className="relative mx-auto h-[480px] w-[1200px] max-w-full">
      {/* money trail */}
      <svg width="1200" height="480" viewBox="0 0 1200 480" fill="none" aria-hidden className="absolute left-0 top-0">
        <motion.path d={TRAIL} stroke="#2E5BFF" strokeOpacity={0.22} strokeWidth={10} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.8, ease: [0.65, 0, 0.35, 1], delay: 0.4 }} />
        <motion.path d={TRAIL} stroke="#2E5BFF" strokeWidth={3} strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.8, ease: [0.65, 0, 0.35, 1], delay: 0.4 }} />
      </svg>
      {[0, 1, 2, 3].map((i) => (
        <span
          key={i}
          aria-hidden
          className="nums absolute left-0 top-0 grid size-6 place-items-center rounded-full bg-signal text-[11px] font-bold text-ink shadow-[0_0_18px_#D4FF3A]"
          style={{ offsetPath: `path('${TRAIL}')`, offsetRotate: "0deg", animation: `coin-travel 4.2s ease-in-out ${2 + i * 1.05}s infinite both` }}
        >
          $
        </span>
      ))}

      <motion.div style={{ scale: spread }} className="absolute inset-0">
        {cards.map((card, i) => {
          const off = i - mid;
          const isCenter = off === 0;
          return (
            <div key={card.href + i} className="absolute bottom-[90px] left-1/2 -ml-[120px] w-[240px]" style={{ zIndex: 10 - Math.abs(off) }}>
              <motion.div
                className="origin-bottom"
                initial={{ x: 0, y: 240, rotate: 0, opacity: 0 }}
                animate={{ x: off * 235, y: Math.abs(off) ** 1.6 * 26 - (isCenter ? 14 : 0), rotate: off * 11, opacity: 1 }}
                transition={{ type: "spring", stiffness: 110, damping: 14, delay: 0.5 + Math.abs(off) * 0.09 }}
                whileHover={{ y: Math.abs(off) ** 1.6 * 26 - 34, rotate: off * 6, scale: 1.06, zIndex: 30 }}
              >
                <Link
                  href={card.href}
                  className="block rounded-3xl border border-line bg-white p-2.5 text-left shadow-[0_18px_40px_-18px_rgba(11,13,23,.35)] outline-none focus-visible:ring-2 focus-visible:ring-trail"
                >
                  <div className="relative h-32 overflow-hidden rounded-2xl">
                    <Image src={card.image} alt={card.alt} fill sizes="240px" className="object-cover" priority={isCenter} />
                  </div>
                  <div className="px-1.5 pb-1 pt-2.5">
                    <div className="truncate text-[15px] font-bold">{card.title}</div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-line">
                      <div className="h-full rounded-full bg-gradient-to-r from-trail to-verified" style={{ width: `${card.pct}%` }} />
                    </div>
                    <div className="mt-1.5 text-xs text-muted">
                      <span className="nums font-bold text-verified">✓ {card.verified}</span> of {card.target} USDC
                    </div>
                  </div>
                </Link>
              </motion.div>
            </div>
          );
        })}
      </motion.div>
    </div>
  );
}
