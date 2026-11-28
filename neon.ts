import { defineConfig } from "@neon/config/v1";

// Schedule triggers can't send headers, so the trigger's path carries the secret: /cron/<CRON_TOKEN>.
const cronToken = process.env.CRON_TOKEN;
if (!cronToken || cronToken.length < 32) throw new Error("Set CRON_TOKEN (32+ random characters) in .env.local, then `neon deploy --env .env.local`");

// Origins allowed to open live queries: local dev plus any deployed sites (comma-separated APP_ORIGINS).
const appOrigins = (process.env.APP_ORIGINS ?? "")
  .split(",")
  .map((o) => o.trim().replace(/\/$/, ""))
  .filter(Boolean);

export default defineConfig({
  preview: {
    // Live SQL queries for the browser. List every origin the web app runs on.
    realtime: {
      allowedOrigins: ["http://localhost:3000", ...appOrigins],
    },
  },
  // Organizer auth is the app's own (email + password + emailed code), not Neon Auth.
  auth: false,
  functions: {
    // Stellar sync job, next to the database. Slug is permanent: ^[a-z0-9]{1,20}$
    sync: {
      name: "Stellar sync",
      source: "./functions/sync.ts",
      env: {
        SYNC_SECRET: { value: process.env.SYNC_SECRET, required: true },
        CRON_TOKEN: { value: cronToken, required: true },
        HORIZON_URL: process.env.NEXT_PUBLIC_HORIZON_URL ?? "https://horizon-testnet.stellar.org",
      },
    },
  },
  triggers: {
    // Every 15 minutes keeps the free compute budget (docs/ARCHITECTURE.md §8.1).
    "stellar-sync": {
      type: "schedule",
      function: "sync",
      cron: "*/15 * * * *",
      functionPath: `/cron/${cronToken}`,
    },
  },
  // Branch policy: per-branch tuning
  branch: (branch) => {
    if (branch.isDefault) return {};
    // New non-default branches auto-expire (`neon checkout <name> --create`)
    if (!branch.exists) return { ttl: "7d" };
    return {};
  },
});
