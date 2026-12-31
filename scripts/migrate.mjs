// Creates or updates the tables. Safe to run on every deploy.
import { readFileSync } from "node:fs";
import pg from "pg";
import { getMigrations } from "better-auth/db/migration";
import { authOptions } from "../lib/auth-options.mjs";
import { databaseUrl, pgConfig } from "../lib/pg-config.mjs";

if (!databaseUrl()) {
  console.warn("DATABASE_URL is not set, so no tables were created. The site will show a setup notice.");
  process.exit(0);
}
const pool = new pg.Pool({ ...pgConfig(), max: 1 });
await pool.query("create schema if not exists hunt");
const { runMigrations } = await getMigrations(authOptions(pool));
await runMigrations();
await pool.query(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
await pool.end();
console.log("Database is ready.");
