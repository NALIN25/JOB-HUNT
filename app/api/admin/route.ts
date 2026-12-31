import { createHash, timingSafeEqual } from "node:crypto";
import { route, type Me } from "@/lib/api";
import { checkKey, listModels } from "@/lib/ai";
import { str } from "@/lib/cv";
import { one, q } from "@/lib/db";
import { Say } from "@/lib/errors";
import type { Act, Day, Member } from "@/lib/types";
import { adoptKeys, firstAi, getKey, isAdmin, keyList, kindOf, limits, saveKey } from "@/lib/keys";

const adminRoute = (fn: (req: Request, me: Me) => Promise<unknown>) => route(async (req, me) => { if (!(await isAdmin(me.id))) throw new Say("Not found.", 404); return fn(req, me); });
const hash = (s: string) => createHash("sha256").update(s).digest();

/** Makes this account the admin. Needs the site's ADMIN_CODE and works only while there is no admin. */
export const POST = route(async (req, me) => {
  const want = process.env.ADMIN_CODE || "", code = str((await req.json()).code);
  if (want.length < 16) throw new Say("Not found.", 404);
  const tries = await one("insert into hunt.usage_day(user_id, day, kind, n) values($1, current_date, 'code', 1) on conflict(user_id, day, kind) do update set n = usage_day.n + 1 where usage_day.n < 10 returning n", [me.id]);
  if (!tries) throw new Say("Too many tries. Try again tomorrow.", 429);
  if (!timingSafeEqual(hash(code), hash(want))) throw new Say("That is not the admin code.", 403);
  if (!(await one("insert into hunt.admin(user_id) values($1) on conflict do nothing returning user_id", [me.id]))) throw new Say("This site already has an admin.", 409);
});
const zone = (v: string | null) => { try { return new Intl.DateTimeFormat("en", { timeZone: v || "UTC" }).resolvedOptions().timeZone; } catch { return "UTC"; } };
/** Everything on the Admin page. Resume text, letters and email contents are never included. */
export const GET = adminRoute(async (req, me) => {
  const u = new URL(req.url).searchParams, kind = u.get("kind"), user = u.get("user");
  if (kind) { const k = kindOf(kind), s = await getKey(k); return { models: s && k !== "firecrawl" ? await listModels(k, s.key) : [] }; }
  if (user) {
    const [resumes, acts] = await Promise.all([
      q("select name, prefs->'roles' roles, prefs->'cities' cities, updated_at from hunt.person where user_id=$1 order by updated_at desc", [user]),
      q<Act>("select kind, detail, at from hunt.event where user_id=$1 order by at desc limit 200", [user])]);
    return { resumes, acts };
  }
  await adoptKeys(me.id);
  const tz = zone(u.get("tz"));
  const [keys, first, free, used, members, days, recent] = await Promise.all([keyList(), firstAi(), limits(),
    q<{ kind: string; n: number }>("select kind, sum(n)::int n from hunt.usage_day where day=current_date group by kind"),
    q<Member>(`select u.id, u.name, u.email, u."createdAt" joined,
        greatest(u."createdAt", (select max("updatedAt") from hunt."session" where "userId"=u.id), (select max(at) from hunt.event where user_id=u.id)) seen,
        exists(select 1 from hunt."account" where "userId"=u.id and "providerId"='google') google,
        (select count(*)::int from hunt.person where user_id=u.id) resumes,
        (select count(*)::int from hunt.event where user_id=u.id and kind='search') searches,
        j.jobs, j.tailored, j.applied,
        (select count(*)::int from hunt.sent where user_id=u.id and state='sent') emails,
        (select coalesce(sum(n),0)::int from hunt.usage_day where user_id=u.id and kind='ai') ai
      from hunt."user" u, lateral (select count(*)::int jobs, count(*) filter (where pack is not null)::int tailored, count(*) filter (where applied_on is not null)::int applied from hunt.job where user_id=u.id) j
      order by seen desc limit 2000`),
    q<Day>(`select d::date as day, count(e.id)::int n, count(e.id) filter (where e.kind='search')::int searches, count(e.id) filter (where e.kind='tailor')::int tailored, count(e.id) filter (where e.kind='email')::int emails, count(distinct e.user_id)::int people
      from generate_series((now() at time zone $1)::date - 13, (now() at time zone $1)::date, interval '1 day') d left join hunt.event e on (e.at at time zone $1)::date = d::date group by d order by d`, [tz]),
    q("select e.user_id, u.name, e.kind, e.detail, e.at from hunt.event e join hunt.\"user\" u on u.id=e.user_id order by e.at desc limit 60")]);
  const n = (k: string) => used.find(x => x.kind === k)?.n || 0;
  return { me: me.id, keys, firstAi: first, limits: free, today: { ai: n("ai"), hunts: n("hunts") }, members, days, recent };
});
export const PUT = adminRoute(async req => {
  const b = await req.json();
  if (b.limits) {
    const [ai, hunts] = [b.limits.ai, b.limits.hunts].map(Number);
    if (![ai, hunts].every(n => Number.isInteger(n) && n >= 0 && n <= 1000)) throw new Say("Use whole numbers from 0 to 1000.");
    await q("insert into hunt.site(free_ai, free_hunts) values($1,$2) on conflict(only_one) do update set free_ai=$1, free_hunts=$2", [ai, hunts]);
    return;
  }
  if (b.firstAi) {
    if (!["gemini", "groq"].includes(b.firstAi)) throw new Say("Unknown AI.");
    await q("insert into hunt.site(first_ai) values($1) on conflict(only_one) do update set first_ai=$1", [b.firstAi]);
    return;
  }
  const kind = kindOf(b.kind);
  if (typeof b.model === "string" && !b.value) { await q("update hunt.shared_key set model=$1 where kind=$2", [b.model.slice(0, 80), kind]); return; }
  const value = str(b.value), { models, model } = await checkKey(kind, value);
  await saveKey(kind, value, model);
  return { models, model };
});
export const DELETE = adminRoute(async req => { await q("delete from hunt.shared_key where kind=$1", [kindOf(new URL(req.url).searchParams.get("kind"))]); });
