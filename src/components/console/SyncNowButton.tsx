"use client";

import { Loader2, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { syncNowAction } from "@/app/console/actions";

/** Reads new payments for the organization's receiving accounts from Stellar right now, then refreshes. */
export function SyncNowButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [note, setNote] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={() =>
          start(async () => {
            const r = await syncNowAction().catch(() => ({ ok: false as const, error: "Couldn't reach Stellar. Try again." }));
            setNote(r.ok ? r.summary : r.error);
            router.refresh();
          })
        }
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-bold hover:border-ink/40"
      >
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <RefreshCw className="size-4" aria-hidden />}
        Sync now
      </button>
      {note && <span role="status" className="text-sm font-semibold text-body">{note}</span>}
    </span>
  );
}
