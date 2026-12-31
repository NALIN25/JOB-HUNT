import { one } from "./db";
import { DEFAULT_MODEL, getKey, spend } from "./keys";
import { Say } from "./errors";
import { BASE } from "./bases";
import type { AiKind, KeyKind } from "./types";

export const AI: Record<AiKind, { name: string; base: string }> = {
  gemini: { name: "Gemini", base: BASE.gemini },
  grok: { name: "Grok", base: BASE.grok },
};

/** Lists text models. Also how a new key is checked. */
export async function listModels(kind: AiKind, key: string): Promise<string[]> {
  const r = await fetch(`${AI[kind].base}/models`, { headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15_000) }).catch(() => null);
  if (!r) throw new Say(`${AI[kind].name} did not answer. Try again.`);
  if (!r.ok) throw new Say(r.status === 429 ? `${AI[kind].name} is limiting this key right now. Try again shortly.` : `${AI[kind].name} did not accept this key.`);
  const d = await r.json() as { data?: { id: string }[] };
  return (d.data || []).map(m => m.id.replace(/^models\//, "")).filter(m => /^(gemini-\d|gemini-.*latest|grok-)/.test(m) && !/image|imagine|embed|tts|audio|live|vision|video|voice|robotics|computer-use|multi-agent/.test(m)).sort().reverse();
}

/** Checks a pasted key with its provider and picks a model for it. */
export async function checkKey(kind: KeyKind, value: string) {
  if (!/^[\x21-\x7e]{16,400}$/.test(value)) throw new Say("That does not look like a full key. Copy it again.");
  if (kind === "firecrawl") { if (!value.startsWith("fc-")) throw new Say("Firecrawl keys start with fc-. Copy it again."); return { models: [], model: "" }; }
  const models = await listModels(kind, value), d = DEFAULT_MODEL[kind];
  return { models, model: models.includes(d) || !models.length ? d : models[0] };
}

export function parseJson(text: string): unknown {
  const t = text.replace(/<think>[\s\S]*?<\/think>/g, "").trim(), f = t.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1];
  for (const s of [t, f, t.slice(t.search(/[[{]/), Math.max(t.lastIndexOf("}"), t.lastIndexOf("]")) + 1)]) if (s) try { return JSON.parse(s); } catch { /* try the next form */ }
  throw new Say("The AI's answer came back incomplete. Try again.");
}

async function ask(kind: AiKind, key: string, model: string, prompt: string) {
  const send = (json: boolean) => fetch(`${AI[kind].base}/chat/completions`, {
    method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, signal: AbortSignal.timeout(130_000),
    body: JSON.stringify({ model, messages: [{ role: "system", content: "You reply with one JSON object and nothing else." }, { role: "user", content: prompt }], ...(json ? { response_format: { type: "json_object" } } : {}) }),
  });
  let r = await send(true);
  if (r.status === 400) r = await send(false); // some models refuse JSON mode
  if (!r.ok) throw Object.assign(new Error(`${kind} ${r.status}`), { http: r.status });
  const d = await r.json() as { choices?: { message?: { content?: string } }[] };
  return parseJson(d.choices?.[0]?.message?.content || "");
}

/** Asks the person's preferred AI, then the other one if the first fails. */
export async function ai(user: string, prompt: string): Promise<{ data: any; by: string }> {
  const first = (await one<{ first_ai: AiKind }>("select first_ai from hunt.setting where user_id=$1", [user]))?.first_ai || "gemini";
  const order: AiKind[] = first === "grok" ? ["grok", "gemini"] : ["gemini", "grok"];
  const found = (await Promise.all(order.map(async kind => ({ kind, k: await getKey(user, kind) })))).filter(x => x.k).sort((a, b) => +b.k!.own - +a.k!.own);
  if (!found.length) throw new Say("Add a Gemini or Grok key in Settings first.");
  let last: any, paid = false;
  for (const { kind, k } of found) {
    if (!k!.own && !paid) { await spend(user, "ai"); paid = true; }
    try { return { data: await ask(kind, k!.key, k!.model || DEFAULT_MODEL[kind], prompt), by: AI[kind].name }; }
    catch (e) { last = { e, kind }; console.error("ai", kind, (e as Error).message); }
  }
  const n = AI[last.kind as AiKind].name, h = last.e?.http;
  if (last.e instanceof Say) throw last.e;
  throw new Say(h === 401 || h === 403 ? `${n} did not accept the key. Check it in Settings.` : h === 429 ? `${n} says this key is over its limit. Wait a little or switch AI in Settings.` : h === 404 ? `${n} does not offer the chosen model. Pick another in Settings.` : `${n} did not answer. Try again.`, 502);
}
