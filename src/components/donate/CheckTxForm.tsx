"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** "Already paid? Check your transaction" — opens the receipt for a pasted hash. */
export function CheckTxForm() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      id="check"
      className="scroll-mt-28 rounded-[22px] bg-ink p-5 text-white"
      onSubmit={(e) => {
        e.preventDefault();
        const h = value.trim().toLowerCase();
        if (!/^[0-9a-f]{8,64}$/.test(h)) {
          setError("That doesn't look like a Stellar transaction hash (64 letters and numbers).");
          return;
        }
        setError(null);
        router.push(`/tx/${h}`);
      }}
    >
      <label htmlFor="hash" className="text-base font-bold">Already paid? Check your transaction</label>
      <div className="mt-3 flex gap-2">
        <input
          id="hash"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Paste your transaction hash"
          aria-invalid={!!error}
          aria-describedby={error ? "hash-error" : undefined}
          className="nums min-h-12 min-w-0 flex-1 rounded-[14px] border border-white/20 bg-white/5 px-3.5 text-sm text-white outline-none placeholder:text-white/40 focus:border-signal"
        />
        <button type="submit" className="min-h-12 rounded-full bg-signal px-5 font-bold text-ink">Check</button>
      </div>
      {error && <p id="hash-error" className="mt-2.5 text-sm text-[#FECACA]">{error}</p>}
    </form>
  );
}
