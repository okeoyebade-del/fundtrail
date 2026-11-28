"use client";

/**
 * Browser-side donation client.
 *
 * The real implementation (backend phase) does:
 *   connect()            -> Stellar Wallets Kit modal (Freighter, xBull, Albedo, Lobstr…)
 *   prepare()            -> POST /api/v1/donations/prepare   (server builds the unsigned XDR)
 *   signAndSubmit()      -> wallet.signTransaction(xdr) -> POST /api/v1/donations/submit
 *   waitForVerification  -> polls GET /api/v1/campaigns/:id/updates until the SERVER says verified
 *
 * Trust rule: the UI only shows "Verified" when the server returns status "verified".
 * Until the backend lands this module simulates those steps so the UI can be built and tested.
 */

export interface WalletInfo {
  name: string;
  publicKey: string;
  usdcBalance: string;
  hasUsdcTrustline: boolean;
}

export interface SubmittedDonation {
  txHash: string;
}

export type VerificationResult =
  | { status: "verified"; txHash: string; ledger: number; newTotal: string; previousTotal: string }
  | { status: "pending"; txHash: string }
  | { status: "failed"; txHash: string; reason: string };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function randomHex(n: number) {
  const bytes = new Uint8Array(n / 2);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export const donationClient = {
  async connect(): Promise<WalletInfo> {
    await wait(650);
    return { name: "Freighter", publicKey: "GBT2QZ4HK7M3XW5N2PL8RVA6TY9CJE3UDF7SKB4NMH2QW6PLX29PLA", usdcBalance: "120.00", hasUsdcTrustline: true };
  },

  async signAndSubmit(args: { campaignId: string; amount: string; memo: string }): Promise<SubmittedDonation> {
    if (!args.memo) throw new Error("Missing campaign memo");
    await wait(1400); // wallet signature + Horizon submit
    return { txHash: randomHex(64) };
  },

  async waitForVerification(args: { txHash: string; amount: string; currentTotal: string }): Promise<VerificationResult> {
    await wait(2600); // next ledger + FundTrail checks
    const prev = Number(args.currentTotal.replace(/,/g, ""));
    const next = prev + Number(args.amount);
    const fmt = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return { status: "verified", txHash: args.txHash, ledger: 1234571, previousTotal: fmt(prev), newTotal: fmt(next) };
  },
};
