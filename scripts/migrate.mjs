// Applies Drizzle migrations from ./drizzle over the DIRECT (unpooled) connection.
// Uses Neon's serverless driver over WebSockets (port 443), so it also works on networks
// that block outbound Postgres (5432). Run: pnpm db:migrate
import { config } from "dotenv";
import { neonConfig, Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { migrate } from "drizzle-orm/neon-serverless/migrator";

config({ path: ".env.local", quiet: true });
config({ path: ".env", quiet: true });

const url = process.env.DATABASE_URL_UNPOOLED;
if (!url) {
  console.error("DATABASE_URL_UNPOOLED is not set. Run `neon env pull` first.");
  process.exit(1);
}
if (url.includes("-pooler")) {
  console.error("DATABASE_URL_UNPOOLED points at the pooler; migrations need the direct URL.");
  process.exit(1);
}

neonConfig.webSocketConstructor = globalThis.WebSocket;
const pool = new Pool({ connectionString: url });
try {
  const started = Date.now();
  await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
  console.log(`Migrations applied in ${Date.now() - started} ms`);
} catch (err) {
  console.error("Migration failed:", err);
  process.exitCode = 1;
} finally {
  await pool.end();
}
