import { route } from "@/lib/api";
import { googleOn } from "@/lib/auth";
import { one, q } from "@/lib/db";
import { isAdmin, keyList, limits } from "@/lib/keys";

export const GET = route(async (_r, me) => {
  const [people, jobs, mailboxes, sent, keys, set, admin, taken, free] = await Promise.all([
    q("select * from hunt.person where user_id=$1 order by updated_at", [me.id]),
    q(`select id, person_id, portal, title, company, location, mode, posted, posted_about, closes, pay, pay_min, exp, url, apply_url, snippet, tags, score, why, gap, status, closed, applied_on, contacts, created_at,
       pack is not null as has_pack, '' as description, null as pack from hunt.job where user_id=$1 order by created_at desc limit 1500`, [me.id]),
    q("select id, email, broken from hunt.mailbox where user_id=$1 order by created_at", [me.id]),
    q("select id, job_id, mailbox, recipient, subject, state, created_at from hunt.sent where user_id=$1 order by created_at desc limit 500", [me.id]),
    keyList(me.id),
    one<{ first_ai: string }>("select first_ai from hunt.setting where user_id=$1", [me.id]),
    isAdmin(me.id), one("select 1 from hunt.admin"), limits(),
  ]);
  return { user: { name: me.name, email: me.email }, people, jobs, mailboxes, sent, keys, firstAi: set?.first_ai || "gemini", googleOn: googleOn(), limits: free, admin, claimable: !taken && (process.env.ADMIN_CODE || "").length >= 16 };
});
