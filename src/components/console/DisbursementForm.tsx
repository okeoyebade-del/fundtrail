"use client";

import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { recordDisbursementAction } from "@/app/console/actions";
import { StatusBadge } from "@/components/trust/StatusBadge";
import { cn } from "@/lib/utils";

type Mode = "hash" | "manual";
const MODES: { id: Mode; title: string; desc: string }[] = [
  { id: "hash", title: "Stellar transaction (paste hash)", desc: "Paid from the campaign account in your wallet. FundTrail checks it on-chain." },
  { id: "manual", title: "No on-chain evidence (self-reported)", desc: "Cash, bank transfer or anything off Stellar." },
];

/** Records a disbursement. On-chain evidence is checked against Stellar before it can show as verified. */
export function DisbursementForm({ balance, accountKey, campaignId }: { balance: string; accountKey: string; campaignId: string }) {
  const [mode, setMode] = useState<Mode>("hash");
  const [amount, setAmount] = useState("");
  const [purpose, setPurpose] = useState("");
  const [ref, setRef] = useState("");
  const [hash, setHash] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setResult(null);
    start(async () => {
      const r = await recordDisbursementAction({ campaignId, amount, date, purpose, recipientReference: ref, evidence: mode === "manual" ? "manual" : "onchain", txHash: mode === "hash" ? hash : undefined });
      if (!r.ok) return setResult({ ok: false, text: r.error });
      setResult(
        r.verification === "verified"
          ? { ok: true, text: "Verified on Stellar. It's on the public page with its explorer link." }
          : r.verification === "failed"
            ? { ok: false, text: "Saved, but it failed verification: the on-chain amount doesn't match. It's shown publicly as failed." }
            : { ok: true, text: "Saved as self-reported. It's shown publicly, separate from verified spending." },
      );
      router.refresh();
    });
  };
  const manual = mode === "manual";
  const field = "min-h-12 w-full rounded-[14px] border border-line bg-white px-3.5 text-[15px] outline-none focus:border-ink";
  const lbl = "flex flex-col gap-1.5 text-[13px] font-semibold";
  const over = Number(amount) > Number(balance.replace(/,/g, ""));

  return (
    <div className="mt-7 flex flex-wrap items-start gap-8">
      <form className="flex min-w-0 flex-[999_1_480px] flex-col gap-4" onSubmit={submit}>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <label className={lbl}>Amount (USDC)<input inputMode="decimal" className={cn(field, "nums font-semibold")} value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} placeholder="120.00" required /></label>
          <label className={lbl}>Date<input type="date" className={field} value={date} onChange={(e) => setDate(e.target.value)} /></label>
        </div>
        {over && <p className="rounded-2xl bg-pending-bg p-3 text-sm font-semibold text-pending">This is more than the verified balance ({balance}). You can still record it; the page will note that spending exceeds verified donations.</p>}
        <label className={lbl}>Purpose<input required className={field} value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="Borehole casing pipes" /></label>
        <label className={lbl}>
          Recipient reference
          <input required className={field} value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Delta Pipes Ltd · INV-4410" />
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
              <input required className={cn(field, "nums")} value={hash} onChange={(e) => setHash(e.target.value.trim())} placeholder="64-character transaction hash" pattern="[a-fA-F0-9]{64}" />
              <span className="font-normal text-muted">We&apos;ll check: it succeeded · sent from {accountKey} · USDC from the accepted issuer · amount {amount || "0"} · not already used.</span>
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

        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button type="submit" disabled={pending} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-ink px-6 font-semibold text-signal disabled:opacity-60">
            {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {mode === "hash" ? (pending ? "Checking on Stellar…" : "Save & verify") : "Save as self-reported"}
          </button>
          {result?.ok && <Link href={`/console/campaigns/${campaignId}`} className="text-sm font-semibold text-trail">Back to campaign →</Link>}
        </div>
        {result && <p role="status" className={cn("rounded-2xl p-4 text-sm font-semibold", result.ok ? "bg-verified-bg text-verified" : "bg-failed-bg text-failed")}>{result.text}</p>}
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
