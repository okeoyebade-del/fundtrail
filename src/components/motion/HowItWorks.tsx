"use client";

import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { Wallet } from "lucide-react";
import { useRef, useState } from "react";
import { ChecksList } from "@/components/trust/ChecksList";
import { cn } from "@/lib/utils";

const STEPS = ["Donor signs in their wallet", "Stellar records the payment", "FundTrail runs six checks", "The total updates, once"];

const CHECKS = [
  { label: "Confirmed on the Stellar network", ok: true },
  { label: "Sent to this campaign's receiving account", ok: true },
  { label: "USDC from the accepted issuer", ok: true },
  { label: "Amount greater than zero", ok: true },
  { label: "Memo matches the campaign", ok: true },
  { label: "Not counted anywhere else", ok: true },
];

function Scene({ step }: { step: number }) {
  if (step === 0)
    return (
      <div className="flex items-center gap-5">
        <span className="grid size-16 place-items-center rounded-2xl bg-ink text-signal"><Wallet className="size-8" aria-hidden /></span>
        <div>
          <div className="text-sm text-muted">Sign payment</div>
          <div className="nums text-3xl font-bold">25.00 USDC</div>
          <div className="text-sm text-muted">to Clean Water Borehole · memo <span className="nums">FT-7K3Q9XQ2</span></div>
        </div>
      </div>
    );
  if (step === 1)
    return (
      <div>
        <div className="text-sm text-muted">Ledger closed</div>
        <div className="nums text-4xl font-bold">#1,234,560</div>
        <div className="mt-4 grid grid-cols-6 gap-2" aria-hidden>
          {Array.from({ length: 18 }, (_, i) => (
            <motion.span key={i} className={cn("h-6 rounded-md", i === 9 ? "bg-trail" : "bg-line")} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }} />
          ))}
        </div>
        <div className="mt-3 text-sm text-muted">Final in about 5 seconds. No reversals.</div>
      </div>
    );
  if (step === 2)
    return (
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="nums text-sm text-muted">tx 9f3a…c21</span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-verified/30 bg-verified-bg px-2.5 py-1 text-xs font-bold text-verified">✓ Verified on Stellar</span>
        </div>
        <ChecksList checks={CHECKS} className="mt-5 text-base" />
      </div>
    );
  return (
    <div className="text-center">
      <div className="text-sm text-muted">Clean Water Borehole</div>
      <div className="nums mt-2 text-5xl font-bold text-verified">1,240.00</div>
      <div className="mt-1 text-muted">verified USDC · up from 1,215.00</div>
      <div className="mt-5 h-3 overflow-hidden rounded-full bg-line">
        <motion.div className="h-full rounded-full bg-gradient-to-r from-trail to-verified" initial={{ width: "24.3%" }} animate={{ width: "24.8%" }} transition={{ duration: 1.2 }} />
      </div>
    </div>
  );
}

/** Sticky scrollytelling: four scenes explaining verification, driven by scroll position. */
export function HowItWorks() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const [step, setStep] = useState(0);
  useMotionValueEvent(scrollYProgress, "change", (v) => setStep(Math.min(3, Math.max(0, Math.floor(v * 4)))));

  return (
    <section id="how" ref={ref} className="relative h-[320vh] bg-ink text-white">
      <div className="sticky top-0 mx-auto flex h-screen max-w-7xl flex-col justify-center gap-12 px-6 lg:flex-row lg:items-center lg:gap-16 lg:px-10">
        <div className="lg:flex-1">
          <span className="text-sm font-bold tracking-[0.12em] text-signal">HOW VERIFICATION WORKS</span>
          <ol className="mt-6 flex flex-col gap-5">
            {STEPS.map((s, i) => (
              <motion.li key={s} animate={{ opacity: i === step ? 1 : 0.32, x: i === step ? 0 : -8 }} className="display text-3xl sm:text-[42px]">
                <span className="nums mr-4 text-xl text-signal sm:text-2xl">0{i + 1}</span>
                {s}
              </motion.li>
            ))}
          </ol>
        </div>
        <div className="lg:flex-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, scale: 0.94, rotateX: 12 }}
              animate={{ opacity: 1, scale: 1, rotateX: 0 }}
              exit={{ opacity: 0, scale: 1.03, filter: "blur(8px)" }}
              transition={{ duration: 0.45 }}
              className="rounded-[28px] bg-white p-8 text-ink shadow-[0_0_0_1px_rgba(255,255,255,.1),0_40px_90px_-30px_rgba(46,91,255,.6)]"
            >
              <Scene step={step} />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
