import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { readSession, SESSION_COOKIE, type SessionPayload } from "./session";

/** Server-side session check for console pages and actions. Call inside a <Suspense> boundary. */
export async function requireSession(): Promise<SessionPayload> {
  // Session expiry depends on the current time, so this must run at request time, never in a prefetch prerender.
  await connection();
  const session = readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) redirect("/signin");
  return session;
}
