import { one, q } from "./db";
import { open } from "./crypto";
import { Say } from "./errors";
import type { AiKind, KeyInfo, KeyKind } from "./types";

const ENV: Record<KeyKind, string> = { gemini: "GEMINI_API_KEY", grok: "XAI_API_KEY", firecrawl: "FIRECRAWL_API_KEY" };
export const KINDS = Object.keys(ENV) as KeyKind[];
export const DEFAULT_MODEL: Record<AiKind, string> = { gemini: "gemini-3.8-flash", grok: "grok-4.7" };
export const limits = () => ({ ai: +(process.env.FREE_AI_PER_DAY || 15), hunts: +(process.env.FREE_HUNTS_PER_DAY || 2) });

export async function getKey(user: string, kind: KeyKind) {
  const r = await one<{ value: string; model: string }>("select value, model from secret where user_id=$1 and kind=$2", [user, kind]);
  if (r) return { key: open(r.value, user), model: r.model, own: true };
  const shared = process.env[ENV[kind]];
  return shared ? { key: shared, model: "", own: false } : null;
}
export async function keyList(user: string): Promise<KeyInfo[]> {
  const rows = await q<{ kind: KeyKind; hint: string; model: string }>("select kind, hint, model from secret where user_id=$1", [user]);
  return KINDS.map(kind => { const r = rows.find(x => x.kind === kind); return { kind, hint: r?.hint || "", model: r?.model || "", own: !!r, shared: !!process.env[ENV[kind]] }; });
}
/** Counts one use of a shared key and refuses once the day's allowance is gone. */
export async function spend(user: string, kind: "ai" | "hunts") {
  const max = limits()[kind];
  const r = max > 0 && await one(`insert into usage_day(user_id, day, kind, n) values($1, current_date, $2, 1)
    on conflict(user_id, day, kind) do update set n = usage_day.n + 1 where usage_day.n < $3 returning n`, [user, kind, max]);
  if (!r) throw new Say(kind === "ai" ? `You have used today's ${max} free AI requests. Add your own Gemini or Grok key in Settings to keep going.` : `You have used today's ${max} free searches. Add your own Firecrawl key in Settings to keep going.`, 429);
}
