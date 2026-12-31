import { betterAuth, type BetterAuthOptions } from "better-auth";
import { headers } from "next/headers";
import { pool, q } from "./db";
import { open } from "./crypto";
import { revoke } from "./gmail";
import { appSecret, databaseUrl } from "./pg-config.mjs";
import { authOptions } from "./auth-options.mjs";

const g = globalThis as unknown as { huntAuth?: ReturnType<typeof betterAuth> };
const options = (): BetterAuthOptions => {
  const o = authOptions(pool);
  // Gmail access must end with the account, not only disappear from our table.
  return { ...o, user: { ...o.user, deleteUser: { enabled: true, beforeDelete: async (u: { id: string }) => {
    const rows = await q<{ token: string }>("select token from hunt.mailbox where user_id=$1", [u.id]);
    await Promise.all(rows.map(async r => { try { await revoke(open(r.token, u.id)); } catch { /* unreadable token */ } }));
  } } } };
};
/** Built on first use, so the site can build before its settings exist. */
export const getAuth = () => (g.huntAuth ??= betterAuth(options()));
export const configured = () => !!(databaseUrl() && appSecret("BETTER_AUTH_SECRET") && appSecret("ENCRYPTION_KEY"));
export const googleOn = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
export const siteUrl = () => authOptions(pool).baseURL as string;
export async function getUser() {
  if (!configured()) return null;
  return (await getAuth().api.getSession({ headers: await headers() }))?.user ?? null;
}
