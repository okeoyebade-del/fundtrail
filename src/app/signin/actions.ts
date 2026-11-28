"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { type PendingSignup, pendingFor, RESEND_AFTER_MS, startChallenge, consumeChallenge } from "@/lib/auth/challenges";
import { hashPassword, PasswordBusyError, passwordProblem, verifyPassword } from "@/lib/auth/password";
import { CHALLENGE_COOKIE, CODE_TTL_MS, createChallenge, createSession, matchCode, type Purpose, readChallenge, SESSION_COOKIE, SESSION_TTL_MS } from "@/lib/auth/session";
import { createVerifiedUser, findUserByEmail, markEmailVerified, normalizeEmail } from "@/lib/auth/users";
import { sendEmail } from "@/lib/email/send";
import { verificationCodeEmail } from "@/lib/email/templates";

export interface AuthState {
  step: "details" | "code";
  email?: string;
  error?: string;
  info?: string;
  fields?: Record<string, string>;
}

const secure = process.env.NODE_ENV === "production";
const safeNext = (v: FormDataEntryValue | null) => (typeof v === "string" && v.startsWith("/console") ? v : "/console");

let dummyHash: Promise<string> | null = null;
const getDummyHash = () => (dummyHash ??= hashPassword("timing-equaliser-not-a-real-password"));

const BUSY = "We're handling a lot of sign-ins right now. Please try again in a moment.";

async function issueCode(email: string, purpose: Purpose, pending: PendingSignup | null = null): Promise<string | null> {
  const { token, code, nonce, expiresAt } = createChallenge(email, purpose);
  const allowed = await startChallenge({ nonce, email, purpose, expiresAt, pending });
  if (allowed === "too_many") return "Too many codes requested. Wait a few minutes and try again.";
  if (allowed === "too_soon") return "We just sent you a code. Wait 30 seconds before asking for another.";
  try {
    await sendEmail(verificationCodeEmail(email, code, purpose));
  } catch (err) {
    console.error("[auth] could not send code", err);
    return "We couldn't send the email just now. Please try again.";
  }
  (await cookies()).set(CHALLENGE_COOKIE, token, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: CODE_TTL_MS / 1000 });
  return null;
}

/* ---------- sign in: email + password, then a code ---------- */
export async function signInAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const email = normalizeEmail(String(form.get("email") ?? ""));
  const password = String(form.get("password") ?? "");
  if (!z.email().safeParse(email).success || !password) return { step: "details", error: "Enter your email and password.", fields: { email } };

  const user = await findUserByEmail(email);
  let ok: boolean;
  try {
    // Always run a hash check so response time doesn't reveal whether the email exists
    ok = await verifyPassword(password, user?.passwordHash ?? (await getDummyHash()));
  } catch (err) {
    if (err instanceof PasswordBusyError) return { step: "details", error: BUSY, fields: { email } };
    throw err;
  }
  if (!user || !ok) return { step: "details", error: "Email or password is incorrect.", fields: { email } };

  const problem = await issueCode(email, "signin");
  if (problem) return { step: "details", error: problem, fields: { email } };
  return { step: "code", email };
}

/* ---------- sign up: details, then a code to confirm the email ---------- */
const SignUp = z.object({
  name: z.string().trim().min(2, "Enter your name."),
  orgName: z.string().trim().min(2, "Enter your organization's name."),
  email: z.email("Enter a valid email."),
  password: z.string(),
});

export async function signUpAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const raw = { name: String(form.get("name") ?? ""), orgName: String(form.get("orgName") ?? ""), email: normalizeEmail(String(form.get("email") ?? "")), password: String(form.get("password") ?? "") };
  const fields = { name: raw.name, orgName: raw.orgName, email: raw.email };
  const parsed = SignUp.safeParse(raw);
  if (!parsed.success) return { step: "details", error: parsed.error.issues[0]?.message ?? "Check your details.", fields };
  const weak = passwordProblem(raw.password);
  if (weak) return { step: "details", error: `Password: ${weak}`, fields };

  const existing = await findUserByEmail(raw.email);
  if (existing?.emailVerifiedAt) return { step: "details", error: "An account with this email already exists. Sign in instead.", fields };

  // Nothing is created yet: the details wait with the code and become an account only once the
  // email is confirmed, so nobody can claim an address they can't read.
  let passwordHash: string;
  try {
    passwordHash = await hashPassword(raw.password);
  } catch (err) {
    if (err instanceof PasswordBusyError) return { step: "details", error: BUSY, fields };
    throw err;
  }
  const problem = await issueCode(raw.email, "signup", { name: parsed.data.name, orgName: parsed.data.orgName, passwordHash });
  if (problem) return { step: "details", error: problem, fields };
  return { step: "code", email: raw.email };
}

/* ---------- verify the emailed code ---------- */
export async function verifyCodeAction(prev: AuthState, form: FormData): Promise<AuthState> {
  const code = String(form.get("code") ?? "").replace(/\D/g, "");
  if (code.length !== 6) return { ...prev, step: "code", error: "Enter the 6-digit code from your email." };

  const jar = await cookies();
  const match = matchCode(jar.get(CHALLENGE_COOKIE)?.value, code);
  const result = match.valid ? await consumeChallenge(match.nonce, match.matches) : ({ ok: false, reason: "expired" } as const);
  if (!match.valid || !result.ok) {
    const reason = result.ok ? "expired" : result.reason;
    const error = reason === "wrong" ? "That code isn't right. Check the email and try again." : reason === "locked" ? "Too many wrong tries. Request a new code." : "That code has expired. Request a new one.";
    return { ...prev, step: "code", error };
  }

  let user;
  if (match.purpose === "signup") {
    if (!result.pending) return { step: "details", error: "Something went wrong. Please start again." };
    user = await createVerifiedUser({ email: match.email, ...result.pending });
    if (!user) {
      jar.delete(CHALLENGE_COOKIE);
      return { step: "details", error: "An account with this email already exists. Sign in instead.", fields: { email: match.email } };
    }
  } else {
    user = await findUserByEmail(match.email);
    if (!user) return { step: "details", error: "Something went wrong. Please start again." };
    if (!user.emailVerifiedAt) await markEmailVerified(user.email);
  }

  jar.delete(CHALLENGE_COOKIE);
  jar.set(SESSION_COOKIE, createSession({ id: user.id, email: user.email, orgId: user.orgId }), { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: SESSION_TTL_MS / 1000 });
  redirect(safeNext(form.get("next")));
}

/* ---------- resend ---------- */
export async function resendCodeAction(prev: AuthState): Promise<AuthState> {
  const challenge = readChallenge((await cookies()).get(CHALLENGE_COOKIE)?.value);
  if (!challenge) return { step: "details", error: "Your code expired. Please enter your details again." };
  const wait = challenge.sentAt + RESEND_AFTER_MS - Date.now();
  if (wait > 0) return { ...prev, step: "code", error: `You can ask for a new code in ${Math.ceil(wait / 1000)} seconds.` };
  const pending = challenge.purpose === "signup" ? await pendingFor(challenge.nonce) : null;
  if (challenge.purpose === "signup" && !pending) return { step: "details", error: "Your sign-up expired. Please enter your details again." };
  const problem = await issueCode(challenge.email, challenge.purpose, pending);
  if (problem) return { ...prev, step: "code", error: problem };
  return { step: "code", email: challenge.email, info: "New code sent. Check your inbox." };
}

export async function signOutAction() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/signin");
}
