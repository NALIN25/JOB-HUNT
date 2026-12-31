import { route } from "@/lib/api";
import { googleOn } from "@/lib/auth";
import { one, q } from "@/lib/db";
import { adoptKeys, isAdmin, keyList } from "@/lib/keys";

export const GET = route(async (_r, me) => {
  const admin = await isAdmin(me.id);
  if (admin) await adoptKeys(me.id);
  const [people, jobs, mailboxes, sent, keys, taken] = await Promise.all([
    q("select * from hunt.person where user_id=$1 order by updated_at", [me.id]),
    q(`select id, person_id, portal, title, company, location, mode, posted, posted_about, closes, pay, pay_min, exp, url, apply_url, snippet, tags, score, why, gap, status, closed, applied_on, contacts, created_at,
       pack is not null as has_pack, '' as description, null as pack from hunt.job where user_id=$1 order by created_at desc limit 1500`, [me.id]),
    q("select id, email, broken from hunt.mailbox where user_id=$1 order by created_at", [me.id]),
    q("select id, job_id, mailbox, recipient, subject, state, created_at from hunt.sent where user_id=$1 order by created_at desc limit 500", [me.id]),
    keyList(), one("select 1 from hunt.admin"),
  ]);
  const has = (kind: string) => keys.some(k => k.kind === kind && (k.saved || k.env));
  return { user: { name: me.name, email: me.email }, people, jobs, mailboxes, sent, can: { ai: has("gemini") || has("groq"), search: has("firecrawl") }, googleOn: googleOn(), admin, claimable: !taken && (process.env.ADMIN_CODE || "").length >= 16 };
});
