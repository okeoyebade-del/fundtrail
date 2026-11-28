import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, keylen: number, opts: { N: number; r: number; p: number; maxmem: number }) => Promise<Buffer>;

// OWASP-recommended scrypt cost (N=2^17, r=8, p=1). Built into Node, no native build step.
const PARAMS = { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };
const KEYLEN = 64;
export const MAX_PASSWORD_LENGTH = 200;

/**
 * Each scrypt call holds ~128 MB, so hashing is capped per instance: a burst of sign-in posts waits
 * its turn (or is turned away) instead of exhausting memory. Slots are handed straight to the next
 * waiter, so the cap is never exceeded.
 */
const MAX_CONCURRENT = 4;
const MAX_WAITING = 32;
let active = 0;
const waiting: (() => void)[] = [];

export class PasswordBusyError extends Error {
  constructor() {
    super("Too many password checks in progress");
  }
}

async function withHashSlot<T>(work: () => Promise<T>): Promise<T> {
  if (active < MAX_CONCURRENT) active++;
  else if (waiting.length >= MAX_WAITING) throw new PasswordBusyError();
  else await new Promise<void>((resolve) => waiting.push(resolve)); // slot handed over on release
  try {
    return await work();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else active--;
  }
}

/** Returns "scrypt$N$r$p$salt$hash" (all base64url). */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await withHashSlot(() => scrypt(password.normalize("NFKC"), salt, KEYLEN, PARAMS));
  return ["scrypt", PARAMS.N, PARAMS.r, PARAMS.p, salt.toString("base64url"), hash.toString("base64url")].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [alg, n, r, p, saltB64, hashB64] = stored.split("$");
  if (alg !== "scrypt" || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64url");
  if (password.length > MAX_PASSWORD_LENGTH) return false;
  const actual = await withHashSlot(() =>
    scrypt(password.normalize("NFKC"), Buffer.from(saltB64, "base64url"), expected.length, {
      N: Number(n),
      r: Number(r),
      p: Number(p),
      maxmem: PARAMS.maxmem,
    }),
  );
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** Basic strength rule shown in the sign-up form. */
export function passwordProblem(pw: string): string | null {
  if (pw.length < 10) return "Use at least 10 characters.";
  if (pw.length > MAX_PASSWORD_LENGTH) return `Use at most ${MAX_PASSWORD_LENGTH} characters.`;
  if (!/[a-zA-Z]/.test(pw) || !/\d/.test(pw)) return "Mix letters and numbers.";
  return null;
}
