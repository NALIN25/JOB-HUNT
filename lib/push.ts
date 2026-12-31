import { generateVAPIDKeys, sendNotification } from "web-push";
import { siteUrl } from "./auth";
import { open, seal } from "./crypto";
import { one, q } from "./db";

type Keys = { push_public: string | null; push_private: string | null };
/** The site's own key pair for browser alerts. Made once, on first use. */
async function keys() {
  const have = async () => { const r = await one<Keys>("select push_public, push_private from hunt.site"); return r?.push_public && r.push_private ? { publicKey: r.push_public, privateKey: open(r.push_private, "push") } : null; };
  const old = await have(); if (old) return old;
  const k = generateVAPIDKeys();
  await q("insert into hunt.site(push_public, push_private) values($1,$2) on conflict(only_one) do update set push_public=$1, push_private=$2 where site.push_public is null", [k.publicKey, seal(k.privateKey, "push")]);
  return (await have())!;
}
export const pushKey = async () => (await keys()).publicKey;
/** Only the browsers' own alert services, so the server never posts anywhere else. */
export const pushHost = (u: string) => { try { const x = new URL(u); return x.protocol === "https:" && !x.port && /^(fcm|android)\.googleapis\.com$|(^|\.)(push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/.test(x.hostname); } catch { return false; } };

export async function alert(user: string, title: string, body: string, to = "/app#home") {
  const list = await q<{ endpoint: string; p256dh: string; auth: string }>("select endpoint, p256dh, auth from hunt.push where user_id=$1", [user]);
  if (!list.length) return;
  const k = await keys(), site = siteUrl();
  await Promise.all(list.map(s => sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title, body, to }), { vapidDetails: { subject: site.startsWith("https") ? site : "https://example.com", ...k }, TTL: 86_400, timeout: 10_000 })
    .then(() => {}, async e => { if (e?.statusCode === 404 || e?.statusCode === 410) await q("delete from hunt.push where endpoint=$1", [s.endpoint]); else console.error("push", e?.statusCode || (e as Error).message); })));
}
