import { createHash, timingSafeEqual } from "node:crypto";
import { route, type Me } from "@/lib/api";
import { checkKey, listModels } from "@/lib/ai";
import { str } from "@/lib/cv";
import { one, q } from "@/lib/db";
import { Say } from "@/lib/errors";
import { isAdmin, kindOf, limits, saveKey, sharedKey, sharedList } from "@/lib/keys";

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
export const GET = adminRoute(async req => {
  const kind = new URL(req.url).searchParams.get("kind");
  if (kind) { const k = kindOf(kind), s = await sharedKey(k); return { models: s && k !== "firecrawl" ? await listModels(k, s.key) : [] }; }
  const [keys, free, users, used] = await Promise.all([sharedList(), limits(),
    one<{ n: number; week: number }>(`select count(*)::int n, count(*) filter (where "createdAt" > now() - interval '7 days')::int week from hunt."user"`),
    q<{ kind: string; n: number }>("select kind, sum(n)::int n from hunt.usage_day where day=current_date group by kind")]);
  const n = (k: string) => used.find(x => x.kind === k)?.n || 0;
  return { keys, limits: free, users: users!.n, week: users!.week, today: { ai: n("ai"), hunts: n("hunts") } };
});
export const PUT = adminRoute(async req => {
  const b = await req.json();
  if (b.limits) {
    const [ai, hunts] = [b.limits.ai, b.limits.hunts].map(Number);
    if (![ai, hunts].every(n => Number.isInteger(n) && n >= 0 && n <= 1000)) throw new Say("Use whole numbers from 0 to 1000.");
    await q("insert into hunt.site(free_ai, free_hunts) values($1,$2) on conflict(only_one) do update set free_ai=$1, free_hunts=$2", [ai, hunts]);
    return;
  }
  const kind = kindOf(b.kind);
  if (typeof b.model === "string" && !b.value) { await q("update hunt.shared_key set model=$1 where kind=$2", [b.model.slice(0, 80), kind]); return; }
  const value = str(b.value), { models, model } = await checkKey(kind, value);
  await saveKey(null, kind, value, model);
  return { models, model };
});
export const DELETE = adminRoute(async req => { await q("delete from hunt.shared_key where kind=$1", [kindOf(new URL(req.url).searchParams.get("kind"))]); });
