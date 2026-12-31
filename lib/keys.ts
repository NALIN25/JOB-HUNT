import { one, q } from "./db";
import { open, seal } from "./crypto";
import { Say } from "./errors";
import type { AiKind, KeyInfo, KeyKind } from "./types";

const ENV: Record<KeyKind, string> = { gemini: "GEMINI_API_KEY", groq: "GROQ_API_KEY", firecrawl: "FIRECRAWL_API_KEY" };
export const KINDS = Object.keys(ENV) as KeyKind[];
export const kindOf = (v: unknown): KeyKind => { if (!KINDS.includes(v as KeyKind)) throw new Say("Unknown key."); return v as KeyKind; };
export const DEFAULT_MODEL: Record<AiKind, string> = { gemini: "gemini-3.8-flash", groq: "openai/gpt-oss-120b" };
const EVERYONE = "everyone"; // who a shared key is sealed for
type Saved = { kind: KeyKind; value: string; hint: string; model: string; trouble?: string | null; trouble_at?: string | null };

/** The key the admin added for everyone, else the one in the environment. */
export async function getKey(kind: KeyKind) {
  const r = await one<Saved>("select * from hunt.shared_key where kind=$1", [kind]);
  if (r) return { key: open(r.value, EVERYONE), model: r.model };
  const env = process.env[ENV[kind]];
  return env ? { key: env, model: "" } : null;
}
export async function saveKey(kind: KeyKind, value: string, model: string) {
  await q("insert into hunt.shared_key(kind, value, hint, model) values($1,$2,$3,$4) on conflict(kind) do update set value=$2, hint=$3, model=$4, trouble=null, trouble_at=null", [kind, seal(value, EVERYONE), value.slice(-4), model]);
}
export async function keyList(): Promise<KeyInfo[]> {
  const rows = await q<Saved>("select kind, hint, model, trouble, trouble_at from hunt.shared_key");
  return KINDS.map(kind => { const r = rows.find(x => x.kind === kind); return { kind, hint: r?.hint || "", model: r?.model || "", saved: !!r, env: !!process.env[ENV[kind]], trouble: r?.trouble || "", troubleAt: r?.trouble_at || null }; });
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
/** Counts one use of the site's keys, for the Admin page. Nobody is stopped. */
export const used = (user: string, kind: "ai" | "hunts") => q("insert into hunt.usage_day(user_id, day, kind, n) values($1, current_date, $2, 1) on conflict(user_id, day, kind) do update set n = usage_day.n + 1", [user, kind]);
/** Remembers the last thing that went wrong with a service, so the admin can see it. */
export const trouble = (kind: KeyKind, what: string) => q("update hunt.shared_key set trouble=$2, trouble_at=now() where kind=$1", [kind, what]);
