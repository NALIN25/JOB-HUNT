// Creates or updates the tables. Safe to run on every deploy.
import { readFileSync } from "node:fs";
import pg from "pg";
import { getMigrations } from "better-auth/db/migration";
import { authOptions } from "../lib/auth-options.mjs";

if (!process.env.DATABASE_URL) {
  console.warn("DATABASE_URL is not set, so no tables were created. The site will show a setup notice.");
  process.exit(0);
}
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
const { runMigrations } = await getMigrations(authOptions(pool));
await runMigrations();
await pool.query(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
await pool.end();
console.log("Database is ready.");
