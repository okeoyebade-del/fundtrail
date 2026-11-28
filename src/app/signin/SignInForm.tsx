"use client";

import { AnimatePresence, motion } from "motion/react";
import { Eye, EyeOff, Loader2, MailCheck } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { resendCodeAction, signInAction, signUpAction, verifyCodeAction, type AuthState } from "./actions";

const field = "min-h-[52px] w-full rounded-2xl border border-line bg-white px-4 text-base font-normal text-ink outline-none focus:border-ink";
const lbl = "flex flex-col gap-2 text-sm font-semibold";

/** Remounting the inner panel resets both action states ("Use a different email"). */
export function AuthPanel() {
  const [generation, setGeneration] = useState(0);
  return <AuthPanelInner key={generation} onRestart={() => setGeneration((g) => g + 1)} />;
}

function AuthPanelInner({ onRestart }: { onRestart: () => void }) {
  const initialMode = useSearchParams().get("mode") === "signup" ? "signup" : "signin";
  const [mode, setMode] = useState<"signin" | "signup">(initialMode);
  const [signIn, signInSubmit, signInPending] = useActionState<AuthState, FormData>(signInAction, { step: "details" });
  const [signUp, signUpSubmit, signUpPending] = useActionState<AuthState, FormData>(signUpAction, { step: "details" });
  // Whichever form reached the code step wins (also covers no-JS submissions that re-render on the default tab)
  const pending = signUp.step === "code" && signUp.email ? { email: signUp.email, purpose: "signup" as const } : signIn.step === "code" && signIn.email ? { email: signIn.email, purpose: "signin" as const } : null;

  if (pending) {
    return <CodeStep key={pending.email} email={pending.email} purpose={pending.purpose} onBack={onRestart} />;
  }

  return (
    <div>
      <h2 className="display text-[44px]">{mode === "signin" ? "Organizer sign in" : "Create your account"}</h2>
      <p className="mt-2.5 text-muted">{mode === "signin" ? "Donors and reviewers don't need an account." : "Free for organizations raising in the open."}</p>

      <div role="tablist" aria-label="Sign in or create an account" className="mt-7 inline-flex gap-1 rounded-full border border-line bg-white p-1">
        {(["signin", "signup"] as const).map((m) => (
          <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={cn("relative min-h-11 rounded-full px-5 text-sm font-bold", mode === m ? "text-signal" : "text-body")}>
            {mode === m && <motion.span layoutId="auth-tab" className="absolute inset-0 rounded-full bg-ink" transition={{ type: "spring", stiffness: 500, damping: 34 }} />}
            <span className="relative">{m === "signin" ? "Sign in" : "Create account"}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {mode === "signin" ? (
          <motion.form key="signin" action={signInSubmit} initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }} transition={{ duration: 0.25 }} className="mt-6 flex flex-col gap-4">
            <label className={lbl}>Work email<input name="email" type="email" required autoComplete="email" defaultValue={signIn.fields?.email} className={field} /></label>
            <PasswordField name="password" autoComplete="current-password" label="Password" />
            {signIn.error && <ErrorText>{signIn.error}</ErrorText>}
            <Submit pending={signInPending}>Continue</Submit>
            <p className="text-center text-sm text-muted">We&apos;ll email you a 6-digit code to finish signing in.</p>
          </motion.form>
        ) : (
          <motion.form key="signup" action={signUpSubmit} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.25 }} className="mt-6 flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={lbl}>Your name<input name="name" required autoComplete="name" defaultValue={signUp.fields?.name} className={field} /></label>
              <label className={lbl}>Organization<input name="orgName" required autoComplete="organization" defaultValue={signUp.fields?.orgName} className={field} /></label>
            </div>
            <label className={lbl}>Work email<input name="email" type="email" required autoComplete="email" defaultValue={signUp.fields?.email} className={field} /></label>
            <PasswordField name="password" autoComplete="new-password" label="Password" hint="At least 10 characters, with letters and numbers." />
            {signUp.error && <ErrorText>{signUp.error}</ErrorText>}
            <Submit pending={signUpPending}>Create account</Submit>
            <p className="text-center text-sm text-muted">We&apos;ll email you a code to confirm it&apos;s really you.</p>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}

function PasswordField({ name, label, autoComplete, hint }: { name: string; label: string; autoComplete: string; hint?: string }) {
  const [show, setShow] = useState(false);
  return (
    <label className={lbl}>
      {label}
      <span className="relative">
        <input name={name} type={show ? "text" : "password"} required autoComplete={autoComplete} className={cn(field, "pr-14")} />
        <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-2 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full text-muted hover:text-ink">
          {show ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
        </button>
      </span>
      {hint && <span className="font-normal text-muted">{hint}</span>}
    </label>
  );
}

function ErrorText({ children }: { children: React.ReactNode }) {
  return (
    <motion.p role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0, x: [0, -5, 5, -3, 3, 0] }} transition={{ duration: 0.35 }} className="rounded-2xl bg-failed-bg px-4 py-3 text-sm font-semibold text-failed">
      {children}
    </motion.p>
  );
}

function Submit({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <button type="submit" disabled={pending} className="mt-1 flex min-h-14 items-center justify-center gap-2 rounded-full bg-ink text-base font-bold text-signal shadow-[0_14px_34px_-12px_#2E5BFF] disabled:opacity-70">
      {pending && <Loader2 className="size-5 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

/* ---------- step 2: the emailed code ---------- */
function CodeStep({ email, purpose, onBack }: { email: string; purpose: "signin" | "signup"; onBack: () => void }) {
  const [verify, verifySubmit, verifying] = useActionState<AuthState, FormData>(verifyCodeAction, { step: "code", email });
  const [resend, resendSubmit, resending] = useActionState<AuthState, FormData>(resendCodeAction, { step: "code", email });
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const [cooldown, setCooldown] = useState(30);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const formRef = useRef<HTMLFormElement>(null);
  const next = useSearchParams().get("next") ?? "";

  useEffect(() => {
    refs.current[0]?.focus();
  }, []);
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const fill = (start: number, value: string) => {
    const chars = value.replace(/\D/g, "").slice(0, 6 - start).split("");
    if (!chars.length) return;
    const nextDigits = [...digits];
    chars.forEach((c, i) => (nextDigits[start + i] = c));
    setDigits(nextDigits);
    const focusAt = Math.min(start + chars.length, 5);
    refs.current[focusAt]?.focus();
    if (nextDigits.every(Boolean)) setTimeout(() => formRef.current?.requestSubmit(), 60);
  };

  const error = verify.error ?? resend.error;
  return (
    <div>
      <span className="grid size-14 place-items-center rounded-2xl bg-verified-bg text-verified"><MailCheck className="size-7" aria-hidden /></span>
      <h2 className="display mt-6 text-[44px]">Check your email</h2>
      <p className="mt-2.5 text-body">
        We sent a 6-digit code to <strong className="text-ink">{email}</strong>. Enter it to {purpose === "signup" ? "confirm your account" : "finish signing in"}.
      </p>

      <form ref={formRef} action={verifySubmit} className="mt-7">
        <input type="hidden" name="code" value={digits.join("")} />
        <input type="hidden" name="next" value={next} />
        <fieldset>
          <legend className="sr-only">Verification code</legend>
          <div className="flex gap-2 sm:gap-3">
            {digits.map((d, i) => (
              <motion.input
                key={i}
                ref={(el) => { refs.current[i] = el; }}
                value={d}
                inputMode="numeric"
                autoComplete={i === 0 ? "one-time-code" : "off"}
                aria-label={`Digit ${i + 1}`}
                maxLength={i === 0 ? 6 : 1}
                animate={d ? { scale: [1.12, 1] } : { scale: 1 }}
                transition={{ duration: 0.18 }}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v.length > 1) return fill(i, v);
                  const nd = [...digits];
                  nd[i] = v.replace(/\D/g, "");
                  setDigits(nd);
                  if (nd[i] && i < 5) refs.current[i + 1]?.focus();
                  if (nd.every(Boolean)) setTimeout(() => formRef.current?.requestSubmit(), 60);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Backspace" && !digits[i] && i > 0) refs.current[i - 1]?.focus();
                  if (e.key === "ArrowLeft" && i > 0) refs.current[i - 1]?.focus();
                  if (e.key === "ArrowRight" && i < 5) refs.current[i + 1]?.focus();
                }}
                onPaste={(e) => {
                  e.preventDefault();
                  fill(i, e.clipboardData.getData("text"));
                }}
                className={cn("nums h-16 w-full min-w-0 rounded-2xl border-2 bg-white text-center text-2xl font-bold outline-none transition-colors focus:border-trail", error ? "border-failed/60" : d ? "border-ink" : "border-line")}
              />
            ))}
          </div>
        </fieldset>
        {error && <div className="mt-4"><ErrorText>{error}</ErrorText></div>}
        {resend.info && !error && <p role="status" className="mt-4 rounded-2xl bg-verified-bg px-4 py-3 text-sm font-semibold text-verified">{resend.info}</p>}
        <div className="mt-5">
          <Submit pending={verifying}>{purpose === "signup" ? "Confirm and continue" : "Sign in"}</Submit>
        </div>
      </form>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
        <form action={resendSubmit} onSubmit={() => setCooldown(30)}>
          <button type="submit" disabled={cooldown > 0 || resending} className="font-semibold text-trail disabled:text-faint">
            {resending ? "Sending…" : cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
          </button>
        </form>
        <button type="button" onClick={onBack} className="font-semibold text-muted hover:text-ink">Use a different email</button>
      </div>
      <p className="mt-6 text-[13px] text-muted">The code expires in 10 minutes. Can&apos;t find it? Check spam, or look for an email from FundTrail.</p>
    </div>
  );
}
