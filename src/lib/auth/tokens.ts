import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

/**
 * HMAC-signed tokens: base64url(JSON payload) + "." + base64url(HMAC-SHA256).
 * Used for the verification-challenge cookie and the session cookie. Node runtime only.
 */
const DEV_SECRET = "fundtrail-dev-secret-do-not-use-in-production-0000";

function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET must be set (32+ characters) in production");
  return DEV_SECRET;
}

export function hmac(data: string): string {
  return createHmac("sha256", secret()).update(data).digest("base64url");
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export function signToken(payload: Record<string, unknown>): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${hmac(body)}`;
}

/** Returns the payload if the signature is valid and `x` (expiry, ms) hasn't passed. */
export function verifyToken<T extends { x: number }>(token: string | undefined | null): T | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig || !safeEqual(sig, hmac(body))) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T;
    if (typeof payload.x !== "number" || Date.now() > payload.x) return null;
    return payload;
  } catch {
    return null;
  }
}

export const sixDigitCode = () => randomInt(0, 1_000_000).toString().padStart(6, "0");
export const newNonce = () => randomBytes(12).toString("base64url");
