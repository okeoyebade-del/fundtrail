import { getRealtime, hasRealtime, latestSyncQuery } from "@/lib/realtime/server";

/**
 * Renews the sealed "latest sync" live query before it expires (called by useLiveQuery's refreshQuery).
 * Seals exactly the same query as the server render, so the fingerprint matches.
 * The data is public (the footer heartbeat), so no session is required.
 */
export async function POST() {
  if (!hasRealtime()) return Response.json({ error: "Realtime is not configured" }, { status: 503 });
  const sealed = await getRealtime().seal({ query: latestSyncQuery() });
  return Response.json(sealed, { headers: { "Cache-Control": "no-store" } });
}
