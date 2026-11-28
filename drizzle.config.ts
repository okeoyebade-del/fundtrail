import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ path: ".env.local" });
config({ path: ".env" });

// Migrations use the DIRECT (unpooled) connection: PgBouncer transaction mode breaks session-level DDL.
// No fallback to DATABASE_URL (pooled), and empty values count as unset.
const url = process.env.DATABASE_URL_UNPOOLED || undefined;
if (!url) throw new Error("Set DATABASE_URL_UNPOOLED (run `neon env pull`)");
if (new URL(url).hostname.includes("-pooler")) throw new Error("DATABASE_URL_UNPOOLED points at the pooler; use the direct connection string");

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url },
  strict: true,
});
