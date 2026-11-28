import { connection } from "next/server";
import { Suspense } from "react";
import { LiveSyncStatus } from "@/components/realtime/LiveSyncStatus";
import { RealtimeRoot } from "@/components/realtime/RealtimeRoot";
import { syncStatus } from "@/lib/data";
import { hasRealtime, loadLatestSync } from "@/lib/realtime/server";
import { Logo } from "./Logo";

async function SyncLine() {
  await connection(); // always the current ledger, never a build-time snapshot
  const live = hasRealtime() ? await loadLatestSync().catch((err) => (console.error("[footer] live sync status unavailable", err), null)) : null;
  if (live) {
    return (
      <RealtimeRoot url={process.env.NEON_REALTIME_URL!}>
        <LiveSyncStatus key={live.sealedQuery.queryFingerprint} initialData={live.initialData} sealedQuery={live.sealedQuery} />
      </RealtimeRoot>
    );
  }
  const s = await syncStatus();
  return (
    <span className="inline-flex items-center gap-2">
      <span className="size-2 rounded-full bg-verified animate-pulse-dot" aria-hidden />
      Synced with Stellar · ledger <span className="nums">#{s.ledger.toLocaleString("en-US")}</span>
    </span>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-muted lg:px-10">
        <div className="flex items-center gap-4">
          <Logo className="scale-90" />
          <span>Open giving, built on Stellar</span>
        </div>
        <Suspense fallback={<span className="skeleton h-4 w-56 rounded" />}>
          <SyncLine />
        </Suspense>
      </div>
    </footer>
  );
}
