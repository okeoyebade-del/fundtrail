"use client";

import { History, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { rescanAccountAction } from "@/app/console/actions";

/** Re-checks the account's full history on Stellar. Proves nothing is counted twice: re-reads add no new rows. */
export function RescanButton({ accountId }: { accountId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [note, setNote] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={() =>
          start(async () => {
            const r = await rescanAccountAction(accountId).catch(() => ({ ok: false as const, error: "Couldn't reach Stellar. Try again." }));
            setNote(r.ok ? r.summary : r.error);
            router.refresh();
          })
        }
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-bold hover:border-ink/40"
      >
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <History className="size-4" aria-hidden />}
        Re-check full history on Stellar
      </button>
      {note && <p role="status" className="text-sm font-semibold text-body">{note}</p>}
    </div>
  );
}
