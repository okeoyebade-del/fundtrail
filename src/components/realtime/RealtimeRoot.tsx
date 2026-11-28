"use client";

import { createRealtimeClient, type RealtimeClient } from "@neon/realtime/client";
import { drizzleParsers } from "@neon/realtime-drizzle/client";
import { RealtimeProvider } from "@neon/realtime-react";
import { useState, type ReactNode } from "react";

/**
 * Realtime provider for live widgets.
 *
 * Wrap it around request-time UI only (inside a <Suspense> boundary that reads live data):
 * creating a client uses Math.random(), which Cache Components forbids in the prerendered shell.
 * In the browser every widget shares one client per tab, so all subscriptions share one connection.
 * On the server a throwaway client is created per render and never connects.
 */
const browser = globalThis as unknown as { __ftRealtimeClient?: RealtimeClient };

function makeClient(url: string) {
  return createRealtimeClient({ url, parsers: { ...drizzleParsers } });
}

export function RealtimeRoot({ url, children }: { url: string; children: ReactNode }) {
  const [client] = useState(() => (typeof window === "undefined" ? makeClient(url) : (browser.__ftRealtimeClient ??= makeClient(url))));
  return <RealtimeProvider client={client}>{children}</RealtimeProvider>;
}
