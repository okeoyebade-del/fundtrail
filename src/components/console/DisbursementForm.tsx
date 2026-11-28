"use client";

import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle } from "lucide-react";
import { useState } from "react";
import { StatusBadge } from "@/components/trust/StatusBadge";
import { cn } from "@/lib/utils";

type Mode = "hash" | "pay" | "manual";
const MODES: { id: Mode; title: string; desc: string }[] = [
  { id: "hash", title: "Stellar transaction (paste hash)", desc: "Already paid from the campaign account. FundTrail checks it on-chain." },
  { id: "pay", title: "Pay now from my wallet", desc: "Build the payment here, sign it in your wallet, and it records itself." },
  { id: "manual", title: "No on-chain evidence (self-reported)", desc: "Cash, bank transfer or anything off Stellar." },
];

/** Backend phase: POST /api/v1/campaigns/:id/disbursements, then the server verifier runs (DESIGN.md §5.2). */
export function DisbursementForm({ balance, accountKey }: { balance: string; accountKey: string }) {
  const [mode, setMode] = useState<Mode>("hash");
  const [amount, setAmount] = useState("120.00");
  const [purpose, setPurpose] = useState("Borehole casing pipes");
  const [ref, setRef] = useState("Delta Pipes Ltd · INV-4410");
  const [date, setDate] = useState("2026-11-28");
  const manual = mode === "manual";
  const field = "min-h-12 w-full rounded-[14px] border border-line bg-white px-3.5 text-[15px] outline-none focus:border-ink";
  const lbl = "flex flex-col gap-1.5 text-[13px] font-semibold";
  const over = Number(amount) > Number(balance.replace(/,/g, ""));

  return (
    <div className="mt-7 flex flex-wrap items-start gap-8">
      <form className="flex min-w-0 flex-[999_1_480px] flex-col gap-4" onSubmit={(e) => e.preventDefault()}>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <label className={lbl}>Amount (USDC)<input inputMode="decimal" className={cn(field, "nums font-semibold")} value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} /></label>
          <label className={lbl}>Date<input type="date" className={field} value={date} onChange={(e) => setDate(e.target.value)} /></label>
        </div>
        {over && <p className="rounded-2xl bg-pending-bg p-3 text-sm font-semibold text-pending">This is more than the verified balance ({balance}). You can still record it; the page will note that spending exceeds verified donations.</p>}
        <label className={lbl}>Purpose<input className={field} value={purpose} onChange={(e) => setPurpose(e.target.value)} /></label>
        <label className={lbl}>
          Recipient reference
          <input className={field} value={ref} onChange={(e) => setRef(e.target.value)} />
          <span className="font-normal text-muted">Use an organization or invoice reference. Don&apos;t enter a private person&apos;s details.</span>
        </label>

        <fieldset className="mt-2 flex flex-col gap-2.5">
          <legend className="mb-2.5 font-bold">Evidence</legend>
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={mode === m.id}
              onClick={() => setMode(m.id)}
              className={cn("flex w-full items-start gap-3.5 rounded-[18px] border-[1.5px] bg-white p-4 text-left transition-shadow", mode === m.id ? "border-ink shadow-[0_0_0_3px_rgba(46,91,255,.15)]" : "border-line hover:border-ink/30")}
            >
              <span className="mt-0.5 grid size-[22px] flex-none place-items-center rounded-full border-2 border-ink">{mode === m.id && <motion.span layoutId="evidence-dot" className="size-2.5 rounded-full bg-ink" />}</span>
              <span>
                <strong>{m.title}</strong>
                <br />
                <span className="text-sm text-muted">{m.desc}</span>
              </span>
            </button>
          ))}
        </fieldset>

        <AnimatePresence mode="wait">
          {mode === "hash" && (
            <motion.label key="hash" className={lbl} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              Stellar transaction hash
              <input className={cn(field, "nums")} placeholder="64-character transaction hash" />
              <span className="font-normal text-muted">We&apos;ll check: it succeeded · sent from {accountKey} · USDC from the accepted issuer · amount {amount || "0"} · not already used.</span>
            </motion.label>
          )}
          {mode === "pay" && (
            <motion.label key="pay" className={lbl} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              Recipient Stellar address
              <input className={cn(field, "nums")} placeholder="G…" />
              <span className="font-normal text-muted">You&apos;ll sign the payment in your wallet. It&apos;s verified automatically once it lands.</span>
            </motion.label>
          )}
          {manual && (
            <motion.div key="manual" role="alert" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex gap-3 rounded-2xl border border-pending/35 bg-pending-bg p-4 text-sm leading-relaxed text-[#78350F]">
              <AlertTriangle className="mt-0.5 size-5 flex-none" aria-hidden />
              <span>
                This will be shown publicly as <strong>Self-reported</strong>, with no explorer link, and won&apos;t count toward verified spending. You can attach a transaction hash later to upgrade it.
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-2 flex gap-3">
          <button type="submit" className="min-h-12 rounded-full bg-ink px-6 font-semibold text-signal">
            {mode === "hash" ? "Save & verify" : mode === "pay" ? "Sign payment in wallet" : "Save as self-reported"}
          </button>
        </div>
      </form>

      <aside className="min-w-0 flex-[1_1_300px]">
        <div className="mb-2.5 text-xs font-bold tracking-[0.1em] text-muted">PUBLIC PREVIEW</div>
        <motion.div layout className={cn("rounded-3xl p-6 transition-shadow duration-300", manual ? "ants" : "border-2 border-trail bg-white shadow-[0_20px_44px_-22px_rgba(46,91,255,.6)]")}>
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <span className="text-xs font-bold tracking-[0.1em] text-muted">DISBURSEMENT</span>
            {manual ? <StatusBadge kind="neutral">✎ Self-reported</StatusBadge> : <StatusBadge kind="detected">Verifying on Stellar…</StatusBadge>}
          </div>
          <div className={cn("nums mt-3 text-[34px] font-bold", manual && "text-manual")}>{amount || "0.00"} USDC</div>
          <div className="mt-1.5 font-bold">{purpose}</div>
          <div className="mt-1 text-sm text-muted">{ref} · {date}</div>
          <div className="mt-3.5 text-[13px] text-muted">{manual ? "No explorer link. Not counted in verified spending." : "Becomes ✓ Verified on Stellar, with an explorer link, once every check passes."}</div>
        </motion.div>
      </aside>
    </div>
  );
}
