import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/db/client", () => ({ hasDatabase: () => false, getDb: () => { throw new Error("no db in tests"); } }));

const load = async () => {
  delete (globalThis as { __ftChallenges?: unknown }).__ftChallenges;
  vi.resetModules();
  return import("./challenges");
};
const soon = () => new Date(Date.now() + 10 * 60 * 1000);

describe("auth challenges (shared limits; in-memory mode)", () => {
  beforeEach(() => vi.useRealTimers());

  it("accepts the right code exactly once", async () => {
    const c = await load();
    expect(await c.startChallenge({ nonce: "n1", email: "a@b.org", purpose: "signin", expiresAt: soon() })).toBe("ok");
    expect(await c.consumeChallenge("n1", true)).toEqual({ ok: true, pending: null });
    expect(await c.consumeChallenge("n1", true)).toEqual({ ok: false, reason: "expired" }); // replay blocked
  });

  it("locks after five wrong attempts, even with the right code afterwards", async () => {
    const c = await load();
    await c.startChallenge({ nonce: "n2", email: "c@d.org", purpose: "signin", expiresAt: soon() });
    for (let i = 0; i < 4; i++) expect(await c.consumeChallenge("n2", false)).toEqual({ ok: false, reason: "wrong" });
    expect(await c.consumeChallenge("n2", false)).toEqual({ ok: false, reason: "locked" });
    expect(await c.consumeChallenge("n2", true)).toEqual({ ok: false, reason: "locked" });
  });

  it("hands back sign-up details only on the right code, then forgets them", async () => {
    const c = await load();
    const pending = { name: "Ngozi", orgName: "Kano Clinics", passwordHash: "scrypt$x" };
    await c.startChallenge({ nonce: "n3", email: "e@f.org", purpose: "signup", expiresAt: soon(), pending });
    expect(await c.pendingFor("n3")).toEqual(pending);
    expect(await c.consumeChallenge("n3", true)).toEqual({ ok: true, pending });
    expect(await c.pendingFor("n3")).toBeNull();
  });

  it("rate-limits sends: 30 s between codes, 5 per 15 minutes", async () => {
    vi.useFakeTimers();
    const c = await load();
    const start = (n: string) => c.startChallenge({ nonce: n, email: "g@h.org", purpose: "signin", expiresAt: soon() });
    expect(await start("s1")).toBe("ok");
    expect(await start("s2")).toBe("too_soon");
    for (let i = 2; i <= 5; i++) {
      vi.advanceTimersByTime(31_000);
      expect(await start(`s${i}`)).toBe("ok");
    }
    vi.advanceTimersByTime(31_000);
    expect(await start("s6")).toBe("too_many");
  });
});
