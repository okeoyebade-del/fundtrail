import "server-only";
import { eq, isNull } from "drizzle-orm";
import { getDb, hasDatabase } from "@/db/client";
import { organizations, users } from "@/db/schema";

/**
 * Organizer accounts.
 *   With DATABASE_URL: Postgres (`users` + `organizations`, src/db/schema.ts).
 *   Development only: a built-in demo organizer (admin@ikoroduwater.org / fundtrail-demo-2026) that maps to
 *   the sample-data organization, so the console has campaigns to show before those tables exist.
 */
export interface UserRecord {
  id: string;
  email: string;
  name: string;
  orgId: string;
  orgName: string;
  passwordHash: string;
  emailVerifiedAt: string | null;
}

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

const DEMO_EMAIL = "admin@ikoroduwater.org";
const g = globalThis as unknown as { __ftUsers?: Map<string, UserRecord> };
const memory = (g.__ftUsers ??= new Map<string, UserRecord>());

async function demoUser(): Promise<UserRecord | null> {
  if (process.env.NODE_ENV === "production") return null;
  const existing = memory.get(DEMO_EMAIL);
  if (existing) return existing;
  const { hashPassword } = await import("./password");
  const demo: UserRecord = {
    id: "usr_demo",
    email: DEMO_EMAIL,
    name: "Tolu",
    orgId: "org_iwt",
    orgName: "Ikorodu Water Trust",
    passwordHash: await hashPassword(process.env.DEMO_PASSWORD ?? "fundtrail-demo-2026"),
    emailVerifiedAt: "2026-11-02T09:00:00Z",
  };
  memory.set(DEMO_EMAIL, demo);
  return demo;
}

export async function findUserByEmail(email: string): Promise<UserRecord | null> {
  const e = normalizeEmail(email);
  if (e === DEMO_EMAIL) {
    const demo = await demoUser();
    if (demo) return demo;
  }
  if (!hasDatabase()) return memory.get(e) ?? null;

  const [row] = await getDb()
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      orgId: users.org_id,
      orgName: organizations.name,
      passwordHash: users.password_hash,
      emailVerifiedAt: users.email_verified_at,
    })
    .from(users)
    .innerJoin(organizations, eq(organizations.id, users.org_id))
    .where(eq(users.email, e))
    .limit(1);
  return row ? { ...row, emailVerifiedAt: row.emailVerifiedAt?.toISOString() ?? null } : null;
}

/**
 * Creates the organization and its first member once the sign-up code is confirmed, already verified.
 * Returns null if a verified account already owns the email. A leftover unverified row for the email
 * (from before codes were confirmed first) is replaced by the person who just proved they own it.
 */
export async function createVerifiedUser(input: { email: string; name: string; orgName: string; passwordHash: string }): Promise<UserRecord | null> {
  const email = normalizeEmail(input.email);
  const name = input.name.trim();
  const orgName = input.orgName.trim();
  const verifiedAt = new Date();
  if (!hasDatabase()) {
    if (memory.get(email)?.emailVerifiedAt) return null;
    const user: UserRecord = { id: `usr_${crypto.randomUUID()}`, email, name, orgId: `org_${crypto.randomUUID()}`, orgName, passwordHash: input.passwordHash, emailVerifiedAt: verifiedAt.toISOString() };
    memory.set(email, user);
    return user;
  }
  const taken = Symbol("taken");
  try {
    // One transaction: the organization and its owner are created together, or not at all.
    return await getDb().transaction(async (tx) => {
      const [org] = await tx.insert(organizations).values({ name: orgName }).returning();
      const [user] = await tx
        .insert(users)
        .values({ email, name, org_id: org.id, password_hash: input.passwordHash, email_verified_at: verifiedAt })
        .onConflictDoUpdate({
          target: users.email,
          set: { name, org_id: org.id, password_hash: input.passwordHash, email_verified_at: verifiedAt },
          setWhere: isNull(users.email_verified_at),
        })
        .returning();
      if (!user) throw taken; // a verified account owns this email: roll back the new organization
      return { id: user.id, email: user.email, name: user.name, orgId: org.id, orgName: org.name, passwordHash: user.password_hash, emailVerifiedAt: verifiedAt.toISOString() };
    });
  } catch (err) {
    if (err === taken) return null;
    throw err;
  }
}

export async function markEmailVerified(email: string): Promise<void> {
  const e = normalizeEmail(email);
  if (!hasDatabase() || (e === DEMO_EMAIL && process.env.NODE_ENV !== "production")) {
    const u = memory.get(e);
    if (u && !u.emailVerifiedAt) u.emailVerifiedAt = new Date().toISOString();
    return;
  }
  await getDb().update(users).set({ email_verified_at: new Date() }).where(eq(users.email, e));
}
