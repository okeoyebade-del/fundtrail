import { hmac, newNonce, safeEqual, signToken, sixDigitCode, verifyToken } from "./tokens";

/** No "server-only" import here: src/proxy.ts uses readSession too (Node runtime). */

export const SESSION_COOKIE = "ft_session";
export const CHALLENGE_COOKIE = "ft_verify";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const CODE_TTL_MS = 10 * 60 * 1000;

export type Purpose = "signin" | "signup";

interface ChallengePayload {
  [k: string]: unknown;
  e: string; // email
  n: string; // nonce
  h: string; // HMAC(nonce|email|code): the code itself is never stored
  p: Purpose;
  s: number; // sent at
  x: number; // expires
}

export interface SessionPayload {
  [k: string]: unknown;
  u: string; // user id
  e: string; // email
  o: string; // org id
  x: number;
}

export function createChallenge(email: string, purpose: Purpose): { token: string; code: string; nonce: string; expiresAt: Date } {
  const code = sixDigitCode();
  const n = newNonce();
  const now = Date.now();
  const x = now + CODE_TTL_MS;
  const token = signToken({ e: email, n, h: hmac(`${n}|${email}|${code}`), p: purpose, s: now, x } satisfies ChallengePayload);
  return { token, code, nonce: n, expiresAt: new Date(x) };
}

export function readChallenge(token: string | undefined) {
  const c = verifyToken<ChallengePayload>(token);
  return c ? { email: c.e, purpose: c.p, sentAt: c.s, expiresAt: c.x, nonce: c.n } : null;
}

export type CodeMatch = { valid: false } | { valid: true; matches: boolean; email: string; purpose: Purpose; nonce: string };

/**
 * Pure cookie check: is the challenge cookie genuine and unexpired, and does the code match it?
 * Attempt limits and one-time use live in the shared `auth_challenges` table (./challenges.ts).
 */
export function matchCode(token: string | undefined, code: string): CodeMatch {
  const c = verifyToken<ChallengePayload>(token);
  if (!c) return { valid: false };
  return { valid: true, matches: safeEqual(c.h, hmac(`${c.n}|${c.e}|${code}`)), email: c.e, purpose: c.p, nonce: c.n };
}

export function createSession(user: { id: string; email: string; orgId: string }): string {
  return signToken({ u: user.id, e: user.email, o: user.orgId, x: Date.now() + SESSION_TTL_MS } satisfies SessionPayload);
}

export function readSession(token: string | undefined): SessionPayload | null {
  return verifyToken<SessionPayload>(token);
}
