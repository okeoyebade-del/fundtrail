"use client";

import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Check, Loader2, Wallet, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { VerifiedStamp } from "@/components/trust/VerifiedStamp";
import { donationClient, type VerificationResult, type WalletInfo } from "@/lib/donate/client";
import { explorer } from "@/lib/config";
import { shortHash, shortKey } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface DonateTarget {
  campaignId: string;
  slug: string;
  title: string;
  memo: string;
  receivingKey: string;
  cover: string;
  currentTotal: string;
}

type Step = "amount" | "sign" | "result";
const PRESETS = [10, 25, 50, 100];

export function DonateButton({ target, className, children }: { target: DonateTarget; className?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {children}
      </button>
      <AnimatePresence>{open && <DonateDialog target={target} onClose={() => setOpen(false)} />}</AnimatePresence>
    </>
  );
}

function DonateDialog({ target, onClose }: { target: DonateTarget; onClose: () => void }) {
  const [step, setStep] = useState<Step>("amount");
  const [amount, setAmount] = useState(25);
  const [custom, setCustom] = useState("");
  const [wallet, setWallet] = useState<WalletInfo | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [progress, setProgress] = useState<0 | 1 | 2 | 3>(0);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [result, setResult] = useState<VerificationResult | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const value = custom ? Number(custom) : amount;
  const valid = Number.isFinite(value) && value >= 1 && value <= 100000;
  const shown = valid ? value.toFixed(2) : "0.00";

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const connect = useCallback(async () => {
    setConnecting(true);
    setWallet(await donationClient.connect());
    setConnecting(false);
  }, []);

  const send = useCallback(async () => {
    setStep("sign");
    setProgress(0);
    const { txHash } = await donationClient.signAndSubmit({ campaignId: target.campaignId, amount: shown, memo: target.memo });
    setTxHash(txHash);
    setProgress(2);
    const r = await donationClient.waitForVerification({ txHash, amount: shown, currentTotal: target.currentTotal });
    setProgress(3);
    setResult(r);
    setStep("result");
  }, [shown, target]);

  useEffect(() => {
    if (step === "sign" && progress === 0) {
      const t = setTimeout(() => setProgress(1), 700);
      return () => clearTimeout(t);
    }
  }, [step, progress]);

  return (
    <motion.div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 cursor-default bg-ink/60 backdrop-blur-[2px]" />
      <motion.div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="donate-title"
        className={cn(
          "relative max-h-[92vh] w-full overflow-y-auto rounded-t-[28px] bg-white p-6 shadow-[0_40px_100px_-30px_rgba(0,0,0,.6)] outline-none sm:max-w-[580px] sm:rounded-[32px] sm:p-9",
          step === "result" && result?.status === "verified" && "text-center",
        )}
        initial={{ y: 40, opacity: 0, scale: 0.97 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 30, opacity: 0, scale: 0.98 }}
        transition={{ type: "spring", stiffness: 260, damping: 26 }}
      >
        <div className={cn("flex items-center justify-between", step === "result" && "justify-center")}>
          <ol aria-label="Steps" className="flex gap-2 text-[13px] font-bold">
            {(["Amount", "Sign", "Verified"] as const).map((label, i) => {
              const idx = ["amount", "sign", "result"].indexOf(step);
              const done = i < idx;
              const current = i === idx;
              return (
                <li key={label} className={cn("rounded-full px-3 py-1.5", current ? "bg-ink text-signal" : done ? "bg-verified-bg text-verified" : "bg-[#F1F2F4] text-muted")}>
                  {done ? `✓ ${label}` : `${i + 1} ${label}`}
                </li>
              );
            })}
          </ol>
          {step !== "result" && (
            <button type="button" onClick={onClose} aria-label="Close" className="grid size-11 place-items-center rounded-full bg-[#F1F2F4] text-ink hover:bg-line">
              <X className="size-[18px]" aria-hidden />
            </button>
          )}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {step === "amount" && (
            <motion.div key="amount" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.28 }}>
              <h2 id="donate-title" className="display mt-6 text-[34px] sm:text-[38px]">Donate to {target.title.split(" — ")[0]}</h2>
              <p className="mt-2 text-muted">Give in USDC. It arrives in about 5 seconds, and you&apos;ll see it land.</p>

              <div role="group" aria-label="Amount" className="mt-6 flex gap-2.5">
                {PRESETS.map((p) => {
                  const on = !custom && amount === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        setAmount(p);
                        setCustom("");
                      }}
                      className={cn("nums relative min-h-14 flex-1 rounded-2xl border-[1.5px] text-lg font-bold transition-colors", on ? "border-ink text-signal" : "border-line bg-white text-ink hover:border-ink/40")}
                    >
                      {on && <motion.span layoutId="amount-pill" className="absolute inset-0 rounded-[14px] bg-ink" transition={{ type: "spring", stiffness: 500, damping: 34 }} />}
                      <span className="relative">{p}</span>
                    </button>
                  );
                })}
              </div>
              <label className="mt-3 flex items-center gap-3 rounded-2xl border border-line px-4 text-sm font-semibold text-body focus-within:border-ink">
                Other amount
                <input
                  inputMode="decimal"
                  value={custom}
                  onChange={(e) => setCustom(e.target.value.replace(/[^\d.]/g, ""))}
                  placeholder="e.g. 15"
                  className="nums min-h-12 flex-1 bg-transparent text-right text-base font-semibold text-ink outline-none"
                />
                <span className="text-muted">USDC</span>
              </label>

              <div className="mt-4 flex items-baseline justify-center gap-2.5 rounded-[20px] bg-paper p-5">
                <motion.span key={shown} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="nums text-[52px] font-bold tracking-tight">
                  {shown}
                </motion.span>
                <span className="font-bold text-muted">USDC</span>
              </div>

              <fieldset className="mt-6 grid gap-3 sm:grid-cols-2">
                <legend className="mb-2.5 text-[13px] font-bold">
                  Your details <span className="font-medium text-muted">· optional, private, never on-chain</span>
                </legend>
                <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-body">
                  Name
                  <input type="text" placeholder="Ada O." className="min-h-12 rounded-2xl border border-line px-4 text-[15px] font-normal text-ink outline-none focus:border-ink" />
                </label>
                <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-body">
                  Email (for a receipt)
                  <input type="email" placeholder="you@example.com" className="min-h-12 rounded-2xl border border-line px-4 text-[15px] font-normal text-ink outline-none focus:border-ink" />
                </label>
                <label className="flex min-h-9 items-center gap-2.5 text-sm sm:col-span-2">
                  <input type="checkbox" className="size-5 accent-ink" />
                  Show my name on the public donation list
                </label>
              </fieldset>

              {wallet ? (
                <div className="mt-4 flex items-center gap-3 rounded-[18px] bg-verified-bg p-3.5 text-sm">
                  <span className="grid size-10 flex-none place-items-center rounded-xl bg-white"><Wallet className="size-5 text-verified" aria-hidden /></span>
                  <span className="flex-1">
                    <strong>{wallet.name} connected</strong> · <span className="nums">{shortKey(wallet.publicKey)}</span>
                    <br />
                    <span className="text-verified">{wallet.usdcBalance} USDC available · USDC enabled ✓</span>
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={connect}
                  disabled={connecting}
                  className="mt-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-[18px] border-2 border-dashed border-line font-semibold text-ink hover:border-ink/40 disabled:opacity-70"
                >
                  {connecting ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Wallet className="size-5" aria-hidden />}
                  {connecting ? "Opening your wallet…" : "Connect a Stellar wallet"}
                </button>
              )}

              <p className="mt-3.5 text-[12.5px] leading-relaxed text-muted">
                Your wallet address and amount are public on Stellar. FundTrail adds only the memo <span className="nums">{target.memo}</span> to the payment.
              </p>
              <button
                type="button"
                disabled={!wallet || !valid}
                onClick={send}
                className="mt-4 flex min-h-14 w-full items-center justify-center rounded-full bg-ink text-base font-bold text-signal shadow-[0_14px_34px_-12px_#2E5BFF] transition-opacity disabled:opacity-40 disabled:shadow-none"
              >
                Review &amp; sign {shown} USDC →
              </button>
              <Link href={`/c/${target.slug}/pay`} className="mt-3 block text-center text-sm font-semibold text-trail">
                Use another wallet (address + memo)
              </Link>
            </motion.div>
          )}

          {step === "sign" && (
            <motion.div key="sign" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.28 }}>
              <h2 id="donate-title" className="display mt-6 text-[34px] sm:text-[38px]">Sending {shown} USDC</h2>
              <div className="relative mx-auto mt-6 h-[150px] w-full max-w-[460px]">
                <svg viewBox="0 0 460 150" className="absolute inset-0 h-full w-full" fill="none" aria-hidden>
                  <path d="M70 90 C 160 -10, 300 -10, 390 90" stroke="#2E5BFF" strokeWidth={3} strokeDasharray="2 8" strokeLinecap="round" />
                </svg>
                {[0, 0.9].map((d) => (
                  <span
                    key={d}
                    aria-hidden
                    className="nums absolute left-0 top-0 grid size-7 place-items-center rounded-full bg-signal text-[13px] font-extrabold text-ink shadow-[0_0_22px_#D4FF3A]"
                    style={{ offsetPath: "path('M70 90 C 160 -10, 300 -10, 390 90')", animation: `coin-travel 1.8s cubic-bezier(.65,0,.35,1) ${d}s infinite both` }}
                  >
                    $
                  </span>
                ))}
                <div className="absolute left-0 top-[64px] w-[140px] text-center">
                  <div className="mx-auto grid size-16 place-items-center rounded-[20px] bg-ink"><Wallet className="size-7 text-signal" aria-hidden /></div>
                  <div className="mt-1.5 text-[13px] font-bold">Your wallet</div>
                  <div className="nums text-xs text-muted">{wallet ? shortKey(wallet.publicKey) : ""}</div>
                </div>
                <div className="absolute right-0 top-[64px] w-[140px] text-center">
                  <div className="relative mx-auto size-16 overflow-hidden rounded-[20px]">
                    <Image src={target.cover} alt="" fill sizes="64px" className="object-cover" />
                  </div>
                  <div className="mt-1.5 truncate text-[13px] font-bold">{target.title.split(" — ")[0]}</div>
                  <div className="nums text-xs text-muted">{shortKey(target.receivingKey)}</div>
                </div>
              </div>
              <dl className="mt-5 grid grid-cols-[110px_1fr] gap-x-4 gap-y-2 rounded-[18px] bg-paper p-4 text-sm">
                <dt className="text-muted">To</dt>
                <dd className="nums">{shortKey(target.receivingKey)} · campaign account</dd>
                <dt className="text-muted">Asset</dt>
                <dd>USDC · issued by Circle</dd>
                <dt className="text-muted">Memo</dt>
                <dd className="nums">{target.memo}</dd>
                <dt className="text-muted">Network fee</dt>
                <dd className="nums">~0.00001 XLM</dd>
              </dl>
              <ol aria-live="polite" className="mt-5 flex flex-col gap-3 text-[15px]">
                {[
                  "Signed in your wallet",
                  txHash ? `Sent to the Stellar network · ${shortHash(txHash)}` : "Sending to the Stellar network",
                  "Waiting for the next ledger…",
                  "FundTrail runs its six checks",
                ].map((label, i) => {
                  const done = progress > i;
                  const active = progress === i;
                  return (
                    <li key={i} className={cn("flex items-center gap-3", !done && !active && "text-faint", active && "font-bold")}>
                      {done ? (
                        <Check className="size-5 text-verified" strokeWidth={3} aria-hidden />
                      ) : active ? (
                        <Loader2 className="size-5 animate-spin text-pending" aria-hidden />
                      ) : (
                        <span className="size-5 rounded-full border-2 border-line" aria-hidden />
                      )}
                      {label}
                    </li>
                  );
                })}
              </ol>
              <p className="mt-6 rounded-full bg-[#F1F2F4] px-4 py-3 text-center text-sm text-muted">Usually about 5 seconds. You can close this; the campaign page updates itself.</p>
            </motion.div>
          )}

          {step === "result" && result?.status === "verified" && (
            <motion.div key="result" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="mt-9">
                <VerifiedStamp celebrate />
              </div>
              <h2 id="donate-title" className="display mt-8 text-4xl">Thank you. It landed.</h2>
              <p className="mx-auto mt-3 max-w-md text-[17px] leading-relaxed text-body">
                <span className="nums font-bold">{shown} USDC</span> reached {target.title.split(" — ")[0]} and is now in its verified total.
              </p>
              <div className="mt-6 grid grid-cols-2 gap-3 text-left">
                <div className="rounded-[18px] bg-paper p-4">
                  <div className="text-xs font-bold tracking-wider text-muted">TRANSACTION</div>
                  <div className="nums mt-1.5 font-bold">{shortHash(result.txHash)}</div>
                </div>
                <div className="rounded-[18px] bg-paper p-4">
                  <div className="text-xs font-bold tracking-wider text-muted">CAMPAIGN TOTAL</div>
                  <div className="nums mt-1.5 font-bold text-verified">
                    {result.previousTotal} → {result.newTotal}
                  </div>
                </div>
              </div>
              <div className="mt-6 flex gap-3">
                <a href={explorer.tx(result.txHash)} target="_blank" rel="noreferrer" className="flex min-h-13 flex-1 items-center justify-center rounded-full bg-ink py-3.5 font-bold text-signal">
                  See it on Stellar ↗
                </a>
                <button type="button" onClick={onClose} className="flex min-h-13 flex-1 items-center justify-center rounded-full border border-line py-3.5 font-bold">
                  Back to campaign
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}
