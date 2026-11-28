import { describe, expect, it } from "vitest";
import { hashPassword, passwordProblem, verifyPassword } from "./password";
import { createChallenge, createSession, matchCode, readSession } from "./session";
import { signToken, verifyToken } from "./tokens";

describe("signed tokens", () => {
  it("round-trips and rejects tampering or expiry", () => {
    const t = signToken({ a: 1, x: Date.now() + 1000 });
    expect(verifyToken<{ a: number; x: number }>(t)?.a).toBe(1);
    const [body, sig] = t.split(".");
    const forged = Buffer.from(JSON.stringify({ a: 2, x: Date.now() + 1000 })).toString("base64url");
    expect(verifyToken(`${forged}.${sig}`)).toBeNull();
    const flipped = (sig[0] === "A" ? "B" : "A") + sig.slice(1);
    expect(verifyToken(`${body}.${flipped}`)).toBeNull();
    expect(verifyToken(signToken({ x: Date.now() - 1 }))).toBeNull();
    expect(verifyToken("garbage")).toBeNull();
  });
});

describe("email verification codes", () => {
  it("matches only the right code, for the emailed address", () => {
    const { token, code, nonce } = createChallenge("a@b.org", "signin");
    expect(code).toMatch(/^\d{6}$/);
    expect(matchCode(token, code)).toEqual({ valid: true, matches: true, email: "a@b.org", purpose: "signin", nonce });
    const wrong = code === "000000" ? "111111" : "000000";
    expect(matchCode(token, wrong)).toMatchObject({ valid: true, matches: false });
    expect(matchCode("forged.token", code)).toEqual({ valid: false });
  });

  it("never puts the code itself in the cookie", () => {
    const { token, code } = createChallenge("e@f.org", "signin");
    const payload = Buffer.from(token.split(".")[0], "base64url").toString();
    expect(payload).not.toContain(code);
  });
});

describe("sessions", () => {
  it("issues and reads a session", () => {
    const s = readSession(createSession({ id: "usr_1", email: "a@b.org", orgId: "org_1" }));
    expect(s?.u).toBe("usr_1");
    expect(s?.o).toBe("org_1");
  });
});

describe("passwords", () => {
  it("hashes with scrypt and verifies", async () => {
    const h = await hashPassword("correct horse 42");
    expect(h.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("correct horse 42", h)).toBe(true);
    expect(await verifyPassword("wrong horse 42", h)).toBe(false);
  });

  it("enforces a basic strength rule", () => {
    expect(passwordProblem("short1")).not.toBeNull();
    expect(passwordProblem("longbutnodigits")).not.toBeNull();
    expect(passwordProblem("fundtrail-2026")).toBeNull();
  });
});
