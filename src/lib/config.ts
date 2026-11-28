/**
 * Public, non-secret configuration shared by server and client.
 * Server-only secrets (DATABASE_URL, CRON_SECRET, PII key) live in src/lib/server-config.ts (added with the backend).
 */
export const config = {
  horizonUrl: process.env.NEXT_PUBLIC_HORIZON_URL ?? "https://horizon-testnet.stellar.org",
  explorerBase: process.env.NEXT_PUBLIC_EXPLORER_BASE_URL ?? "https://stellar.expert/explorer/testnet",
  usdc: {
    code: "USDC",
    issuer:
      process.env.NEXT_PUBLIC_USDC_ASSET_ISSUER ?? "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
  },
  /** Optional small badge for non-production builds. Empty string hides it. */
  environmentLabel: process.env.NEXT_PUBLIC_ENV_LABEL ?? "",
} as const;

export const explorer = {
  tx: (hash: string) => `${config.explorerBase}/tx/${hash}`,
  account: (key: string) => `${config.explorerBase}/account/${key}`,
  horizonTx: (hash: string) => `${config.horizonUrl}/transactions/${hash}`,
};
