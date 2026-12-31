import { one, q } from "./db";
import { open, seal } from "./crypto";
import { Say } from "./errors";
import type { AiKind, KeyInfo, KeyKind } from "./types";

const ENV: Record<KeyKind, string> = { gemini: "GEMINI_API_KEY", groq: "GROQ_API_KEY", firecrawl: "FIRECRAWL_API_KEY" };
export const KINDS = Object.keys(ENV) as KeyKind[];
export const kindOf = (v: unknown): KeyKind => { if (!KINDS.includes(v as KeyKind)) throw new Say("Unknown key."); return v as KeyKind; };
export const DEFAULT_MODEL: Record<AiKind, string> = { gemini: "gemini-3.8-flash", groq: "openai/gpt-oss-120b" };
const EVERYONE = "everyone"; // who a shared key is sealed for
type Saved = { kind: KeyKind; value: string; hint: string; model: string };

/** Free use per person each day: set on the Admin page, else in the environment, else 15 and 2. */
export async function limits() {
  const r = await one<{ free_ai: number | null; free_hunts: number | null }>("select free_ai, free_hunts from hunt.site");
  return { ai: r?.free_ai ?? +(process.env.FREE_AI_PER_DAY || 15), hunts: r?.free_hunts ?? +(process.env.FREE_HUNTS_PER_DAY || 2) };
}
/** The key the admin added for everyone, else the one in the environment. */
export async function getKey(kind: KeyKind) {
  const r = await one<Saved>("select * from hunt.shared_key where kind=$1", [kind]);
  if (r) return { key: open(r.value, EVERYONE), model: r.model };
  const env = process.env[ENV[kind]];
  return env ? { key: env, model: "" } : null;
}
export async function saveKey(kind: KeyKind, value: string, model: string) {
  await q("insert into hunt.shared_key(kind, value, hint, model) values($1,$2,$3,$4) on conflict(kind) do update set value=$2, hint=$3, model=$4", [kind, seal(value, EVERYONE), value.slice(-4), model]);
}
export async function keyList(): Promise<KeyInfo[]> {
  const rows = await q<Saved>("select kind, hint, model from hunt.shared_key");
  return KINDS.map(kind => { const r = rows.find(x => x.kind === kind); return { kind, hint: r?.hint || "", model: r?.model || "", saved: !!r, env: !!process.env[ENV[kind]] }; });
}
/** Keys were once kept per person. The admin's own become the site's, so they needn't be pasted again. */
export async function adoptKeys(admin: string) {
  const mine = await q<Saved>("select * from hunt.secret where user_id=$1", [admin]);
  if (!mine.length) return;
  const have = await keyList();
  for (const k of mine) if (have.some(h => h.kind === k.kind && !h.saved)) await saveKey(k.kind, open(k.value, admin), k.model);
  await q("delete from hunt.secret where user_id=$1", [admin]);
}
export const firstAi = async (): Promise<AiKind> => (await one<{ first_ai: AiKind | null }>("select first_ai from hunt.site"))?.first_ai || "gemini";
export const isAdmin = async (user: string) => !!(await one("select 1 from hunt.admin where user_id=$1", [user]));
/** Counts one use of the site's keys and refuses once the day's allowance is gone. The admin has no limit. */
export async function spend(user: string, kind: "ai" | "hunts") {
  const max = await isAdmin(user) ? 1e9 : (await limits())[kind];
  const r = max > 0 && await one(`insert into hunt.usage_day(user_id, day, kind, n) values($1, current_date, $2, 1)
    on conflict(user_id, day, kind) do update set n = usage_day.n + 1 where usage_day.n < $3 returning n`, [user, kind, max]);
  if (!r) throw new Say(kind === "ai" ? `You have used today's ${max} AI requests. Come back tomorrow for more.` : `You have used today's ${max} searches. Come back tomorrow for more.`, 429);
}
