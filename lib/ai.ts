import { DEFAULT_MODEL, firstAi, getKey, trouble, used } from "./keys";
import { Say } from "./errors";
import { BASE } from "./bases";
import type { AiKind, KeyKind } from "./types";

export const AI: Record<AiKind, { name: string; base: string }> = {
  gemini: { name: "Gemini", base: BASE.gemini },
  groq: { name: "Groq", base: BASE.groq },
};

/** Lists text models. Also how a new key is checked. */
export async function listModels(kind: AiKind, key: string): Promise<string[]> {
  const r = await fetch(`${AI[kind].base}/models`, { headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15_000) }).catch(() => null);
  if (!r) throw new Say(`${AI[kind].name} did not answer. Try again.`);
  if (!r.ok) throw new Say(r.status === 429 ? `${AI[kind].name} is limiting this key right now. Try again shortly.` : `${AI[kind].name} did not accept this key.`);
  const d = await r.json() as { data?: { id: string }[] };
  return (d.data || []).map(m => m.id.replace(/^models\//, "")).filter(m => (kind === "groq" || /^gemini-(\d|.*latest)/.test(m)) && !/image|embed|tts|audio|live|vision|video|voice|robotics|computer-use|whisper|orpheus|guard|compound/.test(m)).sort().reverse();
}

/** Checks a pasted key with its provider and picks a model for it. */
export async function checkKey(kind: KeyKind, value: string) {
  if (!/^[\x21-\x7e]{16,400}$/.test(value)) throw new Say("That does not look like a full key. Copy it again.");
  if (kind === "groq" && value.startsWith("xai-")) throw new Say("This is an xAI Grok key. Hunt Agent uses Groq, whose keys start with gsk_.");
  if (kind === "firecrawl") { if (!value.startsWith("fc-")) throw new Say("Firecrawl keys start with fc-. Copy it again."); return { models: [], model: "" }; }
  const models = await listModels(kind, value), d = DEFAULT_MODEL[kind];
  return { models, model: models.includes(d) || !models.length ? d : models[0] };
}

export function parseJson(text: string): unknown {
  const t = text.replace(/<think>[\s\S]*?<\/think>/g, "").trim(), f = t.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1];
  for (const s of [t, f, t.slice(t.search(/[[{]/), Math.max(t.lastIndexOf("}"), t.lastIndexOf("]")) + 1)]) if (s) try { return JSON.parse(s); } catch { /* try the next form */ }
  throw new Say("The AI's answer came back incomplete. Try again.");
}

type Fail = Error & { http?: number; wait?: number };
async function ask(kind: AiKind, key: string, model: string, prompt: string, ms: number) {
  const send = (json: boolean) => fetch(`${AI[kind].base}/chat/completions`, {
    method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, signal: AbortSignal.timeout(ms),
    body: JSON.stringify({ model, messages: [{ role: "system", content: "You reply with one JSON object and nothing else." }, { role: "user", content: prompt }], ...(kind === "groq" && model.includes("gpt-oss") ? { reasoning_effort: "low" } : {}), ...(json ? { response_format: { type: "json_object" } } : {}) }),
  });
  let r = await send(true);
  if (r.status === 400) r = await send(false); // some models refuse JSON mode
  if (!r.ok) throw Object.assign(new Error(`${kind} ${model} ${r.status}`), { http: r.status, wait: +(r.headers.get("retry-after") || 0) });
  const d = await r.json() as { choices?: { message?: { content?: string } }[] };
  return parseJson(d.choices?.[0]?.message?.content || "");
}

/** Other models the same key can use. Each has its own limit, so one can work while another is used up. */
const others = new Map<AiKind, { at: number; list: string[] }>();
async function spares(kind: AiKind, key: string, model: string) {
  let o = others.get(kind);
  if (!o || Date.now() - o.at > 36e5) {
    const all = await listModels(kind, key).catch(() => [] as string[]);
    o = { at: Date.now(), list: kind === "groq" ? ["openai/gpt-oss-120b", "llama-3.3-70b-versatile", "openai/gpt-oss-20b"].filter(m => all.includes(m)) : all.filter(m => /^gemini-[\d.]+-flash(-lite)?$/.test(m)) };
    if (all.length) others.set(kind, o);
  }
  return o.list.filter(m => m !== model).slice(0, 2);
}

const rest = new Map<string, number>(); // when a model that hit its limit may be asked again
const pause = (ms: number) => new Promise(r => setTimeout(r, ms));
type Ask = { good?: (data: any) => boolean; short?: string };
/**
 * Asks the AI the admin put first. A limit, an error, or an answer that `good` turns down moves on to the other AI,
 * then to other models of both. If all are only briefly over their limit it waits and goes round once more.
 * `short` is a smaller version of the prompt for plans that refuse the full one.
 */
export async function ai(user: string, prompt: string, { good = () => true, short }: Ask = {}): Promise<{ data: any; by: string }> {
  const order: AiKind[] = await firstAi() === "groq" ? ["groq", "gemini"] : ["gemini", "groq"];
  const found = (await Promise.all(order.map(async kind => ({ kind, k: await getKey(kind).catch(() => null) })))).flatMap(x => x.k ? [{ kind: x.kind, key: x.k.key, model: x.k.model || DEFAULT_MODEL[x.kind] }] : []);
  if (!found.length) throw new Say("The AI is not switched on for this site yet. Its admin needs to add a Gemini or Groq key.");
  await used(user, "ai");
  const end = Date.now() + 200_000, dead = new Set<AiKind>(), gone = new Set<string>(), seen: Fail[] = [];
  const attempt = async (t: { kind: AiKind; key: string; model: string }) => {
    const id = `${t.kind} ${t.model}`, left = end - Date.now();
    if (dead.has(t.kind) || gone.has(id) || left < 8000 || (rest.get(id) || 0) > Date.now()) return null;
    for (const text of short ? [prompt, short] : [prompt]) try {
      const data = await ask(t.kind, t.key, t.model, text, Math.min(90_000, end - Date.now()));
      if (!good(data)) throw new Error(`${id} gave an answer that can't be used`);
      return { data, by: AI[t.kind].name };
    } catch (x) {
      const e = x as Fail; seen.push(e); console.error("ai", id, e.message);
      if (e.http === 413 && text !== short && short) continue;
      if (e.http === 429) rest.set(id, Date.now() + Math.min(300, Math.max(5, e.wait || 20)) * 1000); else { gone.add(id); if (!e.http || e.http >= 500) rest.set(id, Date.now() + 30_000); }
      if (e.http === 401 || e.http === 403) dead.add(t.kind);
      if (e.http) await trouble(t.kind, e.http === 429 ? "Reached its limit" : e.http === 401 || e.http === 403 ? "Did not accept the key" : e.http === 404 ? `No longer offers ${t.model}` : e.http === 413 ? "Refused a long request" : "Did not answer").catch(() => {});
      return null;
    }
    return null;
  };
  let all = found;
  for (let round = 0; round < 3; round++) {
    for (const t of all) { const r = await attempt(t); if (r) return r; }
    if (!round) {
      const more = (await Promise.all(found.filter(t => !dead.has(t.kind)).map(async t => (await spares(t.kind, t.key, t.model)).map(model => ({ ...t, model }))))).flat();
      for (const t of more) { const r = await attempt(t); if (r) return r; }
      all = [...found, ...more];
    }
    const wake = all.filter(t => !dead.has(t.kind) && !gone.has(`${t.kind} ${t.model}`)).map(t => rest.get(`${t.kind} ${t.model}`) || 0), wait = Math.min(...wake) - Date.now();
    if (!wake.length || wait > 45_000 || Date.now() + wait > end - 10_000) break;
    await pause(Math.max(0, wait) + 300);
  }
  if (seen.length && seen.every(e => e.http === 401 || e.http === 403)) throw new Say("The AI is not working right now. The site's admin needs to check its key.", 502);
  throw new Say(!seen.length || seen.some(e => e.http === 429) ? "The AI is very busy right now. Wait a few minutes and try again." : "The AI could not finish this. Try again.", 502);
}
