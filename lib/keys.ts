import { one, q } from "./db";
import { open, seal } from "./crypto";
import { Say } from "./errors";
import type { AiKind, KeyInfo, KeyKind } from "./types";

const ENV: Record<KeyKind, string> = { gemini: "GEMINI_API_KEY", grok: "XAI_API_KEY", firecrawl: "FIRECRAWL_API_KEY" };
export const KINDS = Object.keys(ENV) as KeyKind[];
export const kindOf = (v: unknown): KeyKind => { if (!KINDS.includes(v as KeyKind)) throw new Say("Unknown key."); return v as KeyKind; };
export const DEFAULT_MODEL: Record<AiKind, string> = { gemini: "gemini-3.8-flash", grok: "grok-4.7" };
const EVERYONE = "everyone"; // who a shared key is sealed for
type Saved = { kind: KeyKind; value: string; hint: string; model: string };

/** Free use per person each day: set on the Admin page, else in the environment, else 15 and 2. */
export async function limits() {
  const r = await one<{ free_ai: number | null; free_hunts: number | null }>("select free_ai, free_hunts from hunt.site");
  return { ai: r?.free_ai ?? +(process.env.FREE_AI_PER_DAY || 15), hunts: r?.free_hunts ?? +(process.env.FREE_HUNTS_PER_DAY || 2) };
}
/** The person's own key first, then the one the admin added for everyone, then the environment's. */
export async function getKey(user: string, kind: KeyKind) {
  const mine = await one<Saved>("select * from hunt.secret where user_id=$1 and kind=$2", [user, kind]);
  if (mine) return { key: open(mine.value, user), model: mine.model, own: true };
  return sharedKey(kind);
}
export async function sharedKey(kind: KeyKind) {
  const r = await one<Saved>("select * from hunt.shared_key where kind=$1", [kind]);
  if (r) return { key: open(r.value, EVERYONE), model: r.model, own: false };
  const env = process.env[ENV[kind]];
  return env ? { key: env, model: "", own: false } : null;
}
export async function saveKey(user: string | null, kind: KeyKind, value: string, model: string) {
  const v = [kind, seal(value, user ?? EVERYONE), value.slice(-4), model];
  if (user) await q("insert into hunt.secret(kind, value, hint, model, user_id) values($1,$2,$3,$4,$5) on conflict(user_id, kind) do update set value=$2, hint=$3, model=$4", [...v, user]);
  else await q("insert into hunt.shared_key(kind, value, hint, model) values($1,$2,$3,$4) on conflict(kind) do update set value=$2, hint=$3, model=$4", v);
}
export async function keyList(user: string): Promise<KeyInfo[]> {
  const [rows, all] = await Promise.all([q<Saved>("select kind, hint, model from hunt.secret where user_id=$1", [user]), sharedList()]);
  return all.map(k => { const r = rows.find(x => x.kind === k.kind); return { kind: k.kind, hint: r?.hint || "", model: r?.model || "", own: !!r, shared: k.own || k.shared }; });
}
/** Keys for everyone, as the admin sees them. `own` means saved on the Admin page, `shared` means set in the environment. */
export async function sharedList(): Promise<KeyInfo[]> {
  const rows = await q<Saved>("select kind, hint, model from hunt.shared_key");
  return KINDS.map(kind => { const r = rows.find(x => x.kind === kind); return { kind, hint: r?.hint || "", model: r?.model || "", own: !!r, shared: !!process.env[ENV[kind]] }; });
}
export const isAdmin = async (user: string) => !!(await one("select 1 from hunt.admin where user_id=$1", [user]));
/** Counts one use of a shared key and refuses once the day's allowance is gone. */
export async function spend(user: string, kind: "ai" | "hunts") {
  if (await isAdmin(user)) return;
  const max = (await limits())[kind];
  const r = max > 0 && await one(`insert into hunt.usage_day(user_id, day, kind, n) values($1, current_date, $2, 1)
    on conflict(user_id, day, kind) do update set n = usage_day.n + 1 where usage_day.n < $3 returning n`, [user, kind, max]);
  if (!r) throw new Say(kind === "ai" ? `You have used today's ${max} AI requests. Add your own Gemini or Grok key in Settings to keep going.` : `You have used today's ${max} searches. Add your own Firecrawl key in Settings to keep going.`, 429);
}
