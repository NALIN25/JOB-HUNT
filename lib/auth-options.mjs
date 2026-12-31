import { PostgresDialect } from "kysely";
import { appSecret, SCHEMA } from "./pg-config.mjs";

/** Shared by the site and the migration script. */
export function authOptions(pool) {
  const id = process.env.GOOGLE_CLIENT_ID, secret = process.env.GOOGLE_CLIENT_SECRET;
  const url = process.env.BETTER_AUTH_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
  return {
    database: { dialect: new PostgresDialect({ pool }), type: "postgres", schemaName: SCHEMA, transaction: true },
    baseURL: url,
    trustedOrigins: [url, ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : [])],
    secret: appSecret("BETTER_AUTH_SECRET") || undefined,
    emailAndPassword: { enabled: true, minPasswordLength: 10 },
    socialProviders: id && secret ? { google: { clientId: id, clientSecret: secret, prompt: "select_account" } } : {},
    // Emails are not verified at sign-up, so a Google login must never merge into a password account.
    account: { accountLinking: { enabled: false } },
    user: { deleteUser: { enabled: true } },
    rateLimit: { enabled: true, storage: "database" },
  };
}
