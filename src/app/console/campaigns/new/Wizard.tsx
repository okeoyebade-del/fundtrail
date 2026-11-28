"use client";

import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Check, KeyRound, Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import { checkAccountAction, createCampaignAction, verifyOwnershipAction } from "@/app/console/actions";
import { CopyButton } from "@/components/trust/CopyButton";
import { VerifiedStamp } from "@/components/trust/VerifiedStamp";
import { generateRefCode } from "@/lib/refcode";
import { cn } from "@/lib/utils";

type CheckState = "idle" | "running" | "ok" | "fail";
const STEPS = ["Basics", "Target", "Receiving account", "Review"] as const;
const CAUSES = ["Water", "Education", "Health", "Relief", "Community"];

function Scramble({ text }: { text: string }) {
  return (
    <span aria-label={text} className="inline-flex">
      {text.split("").map((ch, i) => (
        <motion.span key={`${text}-${i}`} aria-hidden initial={{ opacity: 0, y: "-60%", filter: "blur(4px)" }} animate={{ opacity: 1, y: "0%", filter: "blur(0px)" }} transition={{ delay: i * 0.045, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}>
          {ch}
        </motion.span>
      ))}
    </span>
  );
}

export function Wizard({ existingAccounts }: { existingAccounts: { id: string; label: string; key: string; campaigns: number }[] }) {
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [form, setForm] = useState({ title: "", purpose: "", story: "", cause: "Water", location: "", target: "", endsAt: "" });
  const [accountMode, setAccountMode] = useState<"existing" | "new">(existingAccounts.length ? "existing" : "new");
  const [newKey, setNewKey] = useState("");
  const [label, setLabel] = useState("");
  const [checks, setChecks] = useState<{ exists: CheckState; trust: CheckState; owner: CheckState }>({ exists: "idle", trust: "idle", owner: "idle" });
  const [ids, setIds] = useState<{ id: string; memo: string } | null>(null);
  const [live, setLive] = useState<{ slug: string; memo: string } | null>(null);
  const [existingId, setExistingId] = useState(existingAccounts[0]?.id ?? "");
  const [challenge, setChallenge] = useState<{ message: string; token: string } | null>(null);
  const [signature, setSignature] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [creating, startCreate] = useTransition();

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const go = (to: number) => {
    setDir(to > step ? 1 : -1);
    if (to === 3 && !ids) setIds({ id: crypto.randomUUID(), memo: generateRefCode() });
    setStep(to);
  };

  const keyValid = /^G[A-Z2-7]{55}$/.test(newKey.trim());
  const accountReady = accountMode === "existing" || (keyValid && checks.owner === "ok");
  const canNext = [form.title.trim().length >= 3 && form.purpose.trim().length >= 10, Number(form.target) > 0, accountReady, true][step];

  async function runChecks() {
    setError(null);
    setChecks({ exists: "running", trust: "running", owner: "idle" });
    const r = await checkAccountAction(newKey.trim()).catch(() => ({ ok: false as const, error: "Couldn't reach Stellar. Try again." }));
    if (!r.ok) {
      setChecks({ exists: "idle", trust: "idle", owner: "idle" });
      return setError(r.error);
    }
    setChecks({ exists: r.exists ? "ok" : "fail", trust: r.trustline ? "ok" : "fail", owner: "idle" });
    setChallenge({ message: r.message, token: r.token });
  }
  async function verifySignature() {
    if (!challenge) return;
    setChecks((c) => ({ ...c, owner: "running" }));
    const r = await verifyOwnershipAction(newKey.trim(), challenge.token, signature);
    setError(r.ok ? null : r.error);
    setChecks((c) => ({ ...c, owner: r.ok ? "ok" : "fail" }));
  }
  function activate() {
    if (!ids) return;
    setError(null);
    startCreate(async () => {
      const r = await createCampaignAction({
        id: ids.id,
        refCode: ids.memo,
        title: form.title,
        purpose: form.purpose,
        story: form.story,
        cause: form.cause as "Water",
        location: form.location,
        target: form.target,
        endsAt: form.endsAt,
        account: accountMode === "existing" ? { mode: "existing", id: existingId } : { mode: "new", publicKey: newKey.trim(), label, token: challenge?.token ?? "", signature },
      }).catch(() => ({ ok: false as const, error: "Something went wrong. Try again." }));
      if (!r.ok) return setError(r.error);
      setIds({ id: r.id, memo: r.refCode });
      setLive({ slug: r.slug, memo: r.refCode });
    });
  }

  if (live && ids) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        <VerifiedStamp celebrate className="text-base" />
        <h1 className="display mt-8 text-4xl min-[380px]:text-5xl">{form.title || "Your campaign"} is live.</h1>
        <p className="mt-3 text-[17px] text-muted">Share the link or the printable card. Every gift will show up on the public page as it lands.</p>
        <div className="mt-6 inline-flex flex-col items-center rounded-3xl bg-ink px-8 py-5 text-white">
          <span className="text-xs font-bold tracking-[0.12em] text-signal">DONATION MEMO</span>
          <span className="nums mt-1 text-3xl font-bold text-signal">{live.memo}</span>
          <span className="nums mt-2 text-xs text-white/60">Campaign ID {ids.id}</span>
        </div>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href={`/c/${live.slug}`} className="inline-flex min-h-12 items-center rounded-full bg-ink px-6 font-semibold text-signal">View public page</Link>
          <Link href={`/c/${live.slug}/pay`} className="inline-flex min-h-12 items-center rounded-full border border-line bg-white px-6 font-semibold">Donation instructions</Link>
          <Link href={`/console/campaigns/${ids.id}`} className="inline-flex min-h-12 items-center rounded-full border border-line bg-white px-6 font-semibold">Manage</Link>
        </div>
      </div>
    );
  }

  const field = "min-h-12 w-full rounded-[14px] border border-line bg-white px-3.5 text-[15px] outline-none focus:border-ink";
  const lbl = "flex flex-col gap-1.5 text-[13px] font-semibold text-body";

  return (
    <>
      <ol aria-label="Steps" className="flex flex-wrap items-center gap-2.5 text-sm font-bold">
        {STEPS.map((s, i) => (
          <li key={s} className="flex items-center gap-2.5">
            <span className={cn("flex items-center gap-2", i < step ? "text-verified" : i === step ? "text-ink" : "text-faint")} aria-current={i === step ? "step" : undefined}>
              <span className={cn("grid size-7 place-items-center rounded-full text-[13px]", i < step ? "bg-verified-bg" : i === step ? "bg-ink text-signal" : "border-2 border-line")}>{i < step ? "✓" : i + 1}</span>
              {s}
            </span>
            {i < STEPS.length - 1 && (
              <span className="relative h-0.5 w-10 overflow-hidden rounded bg-line" aria-hidden>
                <motion.span className="absolute inset-0 origin-left bg-gradient-to-r from-verified to-trail" animate={{ scaleX: i < step ? 1 : 0 }} transition={{ duration: 0.5 }} />
              </span>
            )}
          </li>
        ))}
      </ol>

      <div className="mt-9 flex flex-wrap items-start gap-10">
        <div className="min-w-0 flex-[999_1_520px]">
          <AnimatePresence mode="wait" custom={dir} initial={false}>
            <motion.div
              key={step}
              custom={dir}
              initial={{ opacity: 0, x: dir * 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: dir * -40 }}
              transition={{ duration: 0.28 }}
            >
              {step === 0 && (
                <section className="flex flex-col gap-4">
                  <h1 className="display text-4xl min-[380px]:text-5xl">What are you raising for?</h1>
                  <p className="text-[17px] text-muted">This is what donors and reviewers read first. Be specific.</p>
                  <label className={lbl}>Title<input className={field} value={form.title} onChange={set("title")} placeholder="Rainwater Tanks for Schools" /></label>
                  <label className={lbl}>Purpose (one sentence)<input className={field} value={form.purpose} onChange={set("purpose")} placeholder="Install 5 rainwater tanks at public primary schools in Ikorodu." /></label>
                  <label className={lbl}>Story<textarea className={cn(field, "min-h-28 py-3")} value={form.story} onChange={set("story")} placeholder="Who it helps, what the money buys, and how you'll report back." /></label>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className={lbl}>Cause<select className={field} value={form.cause} onChange={set("cause")}>{CAUSES.map((c) => <option key={c}>{c}</option>)}</select></label>
                    <label className={lbl}>Location<input className={field} value={form.location} onChange={set("location")} placeholder="Ikorodu, Lagos State" /></label>
                  </div>
                </section>
              )}
              {step === 1 && (
                <section className="flex flex-col gap-4">
                  <h1 className="display text-4xl min-[380px]:text-5xl">Set your goal</h1>
                  <p className="text-[17px] text-muted">The progress bar only ever counts verified USDC. Changes to the target later are shown publicly.</p>
                  <label className={lbl}>
                    Target (USDC)
                    <input inputMode="decimal" className={cn(field, "nums text-lg font-semibold")} value={form.target} onChange={(e) => setForm((f) => ({ ...f, target: e.target.value.replace(/[^\d.]/g, "") }))} placeholder="2,500" />
                  </label>
                  <label className={lbl}>End date (optional)<input type="date" className={field} value={form.endsAt} onChange={set("endsAt")} /></label>
                </section>
              )}
              {step === 2 && (
                <section className="flex flex-col gap-4">
                  <h1 className="display text-4xl min-[380px]:text-5xl">Where should donations land?</h1>
                  <p className="text-[17px] text-muted">Use a Stellar account your organization controls. FundTrail only watches it. Your keys stay in your wallet, and the money stays with you.</p>
                  <fieldset className="mt-2 flex flex-col gap-3">
                    <legend className="mb-3 font-bold">Account</legend>
                    {existingAccounts.map((a) => (
                      <label key={a.id} className={cn("flex cursor-pointer items-start gap-3.5 rounded-[18px] border-[1.5px] bg-white p-4", accountMode === "existing" && existingId === a.id ? "border-ink shadow-[0_0_0_3px_rgba(46,91,255,.15)]" : "border-line")}>
                        <input type="radio" name="acct" checked={accountMode === "existing" && existingId === a.id} onChange={() => { setAccountMode("existing"); setExistingId(a.id); }} className="mt-1 size-[18px] accent-ink" />
                        <span>
                          <strong>Use “{a.label}”</strong> <span className="nums text-muted">{a.key}</span>
                          <br />
                          <span className="text-sm text-muted">Already verified · used by {a.campaigns} {a.campaigns === 1 ? "campaign" : "campaigns"}, told apart by memo</span>
                        </span>
                      </label>
                    ))}
                    <label className={cn("flex cursor-pointer items-start gap-3.5 rounded-[18px] border-[1.5px] bg-white p-4", accountMode === "new" ? "border-ink shadow-[0_0_0_3px_rgba(46,91,255,.15)]" : "border-line")}>
                      <input type="radio" name="acct" checked={accountMode === "new"} onChange={() => setAccountMode("new")} className="mt-1 size-[18px] accent-ink" />
                      <span className="flex-1"><strong>Add a new account</strong></span>
                    </label>
                  </fieldset>

                  {accountMode === "new" && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="flex flex-col gap-3">
                      <label className={lbl}>
                        Public key (starts with G)
                        <input className={cn(field, "nums text-sm")} value={newKey} onChange={(e) => { setNewKey(e.target.value.toUpperCase().trim()); setChecks({ exists: "idle", trust: "idle", owner: "idle" }); setChallenge(null); setSignature(""); }} placeholder="G…" aria-invalid={newKey.length > 0 && !keyValid} />
                      </label>
                      <label className={lbl}>Label<input className={field} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="School tanks fund" /></label>
                      <button type="button" disabled={!keyValid || checks.exists === "running"} onClick={runChecks} className="min-h-11 self-start rounded-full border border-line bg-white px-5 text-sm font-bold disabled:opacity-40">Check this account</button>

                      <ol aria-live="polite" className="mt-2 flex flex-col gap-2.5">
                        {[
                          { k: "exists" as const, title: "Account is active on Stellar", sub: "Opened and funded" },
                          { k: "trust" as const, title: "USDC is enabled on this account", sub: checks.trust === "fail" ? "Not yet: add USDC (Circle) to this account in your wallet, then check again" : "Issued by Circle" },
                        ].map((c) => (
                          <li key={c.k} className="flex items-center gap-3.5 rounded-2xl border border-line bg-white p-4">
                            <CheckIcon state={checks[c.k]} />
                            <span className="flex-1"><strong>{c.title}</strong><br /><span className="text-[13px] text-muted">{c.sub}</span></span>
                          </li>
                        ))}
                        <li className={cn("flex flex-wrap items-center gap-3.5 rounded-2xl border bg-white p-4", checks.trust === "ok" && checks.owner !== "ok" ? "border-2 border-trail shadow-[0_12px_30px_-16px_rgba(46,91,255,.6)]" : "border-line")}>
                          <span aria-hidden className="relative grid size-12 flex-none place-items-center overflow-hidden rounded-[14px] bg-[#EEF2FF]">
                            {checks.owner === "ok" ? <Check className="size-6 text-verified" strokeWidth={3} /> : <KeyRound className="size-6 text-trail" />}
                            {checks.owner === "running" && <motion.span className="absolute inset-x-1 h-0.5 bg-trail shadow-[0_0_10px_#2E5BFF]" animate={{ top: ["10%", "85%", "10%"] }} transition={{ duration: 1.6, repeat: Infinity }} />}
                          </span>
                          <span className="min-w-0 flex-1"><strong>Prove you control this account</strong><br /><span className="text-[13px] text-muted">Sign this one-time message with the account&apos;s key (your wallet&apos;s “Sign message”). No transaction, no fee. Your key never leaves your wallet.</span></span>
                          {challenge && checks.owner !== "ok" && (
                            <div className="flex w-full flex-col gap-2.5">
                              <pre className="nums overflow-x-auto whitespace-pre-wrap break-all rounded-xl bg-paper p-3 text-xs">{challenge.message}</pre>
                              <CopyButton value={challenge.message} label="message" display="Copy message" className="self-start" />
                              <textarea value={signature} onChange={(e) => setSignature(e.target.value.trim())} placeholder="Paste the signature (base64)" className="nums min-h-20 rounded-[14px] border border-line px-3.5 py-2.5 text-xs outline-none focus:border-ink" />
                              <button type="button" onClick={verifySignature} disabled={!signature || checks.trust !== "ok" || checks.owner === "running"} className="inline-flex min-h-11 items-center gap-2 self-start rounded-full bg-trail px-5 text-sm font-bold text-white disabled:opacity-40">
                                {checks.owner === "running" && <Loader2 className="size-4 animate-spin" aria-hidden />}
                                Verify signature
                              </button>
                            </div>
                          )}
                        </li>
                      </ol>
                    </motion.div>
                  )}
                </section>
              )}
              {step === 3 && ids && (
                <section className="flex flex-col gap-5">
                  <h1 className="display text-4xl min-[380px]:text-5xl">Review and go live</h1>
                  <p className="text-[17px] text-muted">Once it&apos;s live, the campaign is public and FundTrail starts watching its account.</p>
                  <div className="relative overflow-hidden rounded-[28px] bg-ink p-7 text-white">
                    <div aria-hidden className="absolute -right-20 -top-20 size-64 rounded-full border border-dashed border-signal/35" />
                    <div className="text-xs font-bold tracking-[0.12em] text-signal">GENERATED FOR THIS CAMPAIGN</div>
                    <div className="mt-4 grid gap-5 sm:grid-cols-2">
                      <div><div className="text-[13px] text-white/65">Campaign ID (unique, permanent)</div><div className="nums mt-1.5 break-all font-semibold">{ids.id}</div></div>
                      <div><div className="text-[13px] text-white/65">Donation memo</div><div className="nums mt-1.5 text-[34px] font-bold text-signal"><Scramble text={ids.memo} /></div><div className="mt-1 text-[13px] text-white/65">The only thing FundTrail puts on-chain.</div></div>
                    </div>
                  </div>
                  <dl className="grid grid-cols-[130px_1fr] gap-x-5 gap-y-3 rounded-3xl border border-line bg-white p-6 text-[15px]">
                    <dt className="text-muted">Title</dt><dd className="font-bold">{form.title}</dd>
                    <dt className="text-muted">Purpose</dt><dd>{form.purpose}</dd>
                    <dt className="text-muted">Target</dt><dd className="nums font-bold">{Number(form.target).toLocaleString("en-US", { minimumFractionDigits: 2 })} USDC</dd>
                    <dt className="text-muted">Account</dt><dd>{accountMode === "existing" ? existingAccounts.find((a) => a.id === existingId)?.label : label || "New account"} <span className="font-semibold text-verified">✓ checked</span></dd>
                  </dl>
                </section>
              )}
            </motion.div>
          </AnimatePresence>

          {error && <p role="alert" className="mt-6 rounded-2xl bg-failed-bg p-4 text-sm font-semibold text-failed">{error}</p>}
          <div className="mt-9 flex justify-between gap-3">
            {step > 0 ? (
              <button type="button" onClick={() => go(step - 1)} className="min-h-12 rounded-full border border-line bg-white px-6 font-semibold">← Back</button>
            ) : (
              <Link href="/console" className="inline-flex min-h-12 items-center rounded-full border border-line bg-white px-6 font-semibold">Cancel</Link>
            )}
            {step < 3 ? (
              <button type="button" disabled={!canNext} onClick={() => go(step + 1)} className="min-h-12 rounded-full bg-ink px-7 font-semibold text-signal disabled:opacity-40">Continue →</button>
            ) : (
              <button type="button" onClick={activate} disabled={creating} className="inline-flex min-h-12 animate-glow items-center gap-2 rounded-full bg-ink px-7 font-semibold text-signal disabled:opacity-60">
                {creating && <Loader2 className="size-4 animate-spin" aria-hidden />}
                Activate campaign
              </button>
            )}
          </div>
        </div>

        <aside className="flex flex-[1_1_300px] flex-col gap-4">
          <figure className="relative m-0 h-64 overflow-hidden rounded-3xl">
            <Image src="/images/wall-w5.jpg" alt="A child smiling outdoors" fill sizes="320px" className="object-cover" />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-ink/85" />
            <figcaption className="absolute inset-x-5 bottom-4 text-[15px] leading-snug text-white">
              <strong className="block text-lg">Every gift lands here, in the open.</strong>Donors see exactly where their USDC went.
            </figcaption>
          </figure>
          <div className="rounded-3xl bg-ink p-6 text-white">
            <h2 className="text-base font-bold text-signal">Why these checks?</h2>
            <ul className="mt-3 flex list-disc flex-col gap-2.5 pl-4 text-sm leading-relaxed text-white/85">
              <li>Without USDC enabled on the account, donations would bounce.</li>
              <li>The ownership signature stops anyone attaching a wallet they don&apos;t control to inflate a campaign.</li>
              <li>Only payments received after activation count toward this campaign.</li>
            </ul>
          </div>
        </aside>
      </div>
    </>
  );
}

function CheckIcon({ state }: { state: CheckState }) {
  if (state === "fail") return <span className="grid size-6 place-items-center rounded-full bg-failed-bg text-sm font-bold text-failed" aria-label="Failed">✕</span>;
  if (state === "ok") return <span className="grid size-6 place-items-center"><Check className="size-6 text-verified" strokeWidth={3} aria-label="Passed" /></span>;
  if (state === "running") return <Loader2 className="size-6 animate-spin text-pending" aria-label="Checking" />;
  return <span className="size-6 rounded-full border-2 border-line" aria-label="Not checked yet" />;
}
