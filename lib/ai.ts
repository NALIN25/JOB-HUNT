import { DEFAULT_MODEL, firstAi, getKey, spend } from "./keys";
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

async function ask(kind: AiKind, key: string, model: string, prompt: string) {
  const send = (json: boolean) => fetch(`${AI[kind].base}/chat/completions`, {
    method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, signal: AbortSignal.timeout(130_000),
    body: JSON.stringify({ model, messages: [{ role: "system", content: "You reply with one JSON object and nothing else." }, { role: "user", content: prompt }], ...(kind === "groq" && model.includes("gpt-oss") ? { reasoning_effort: "low" } : {}), ...(json ? { response_format: { type: "json_object" } } : {}) }),
  });
  let r = await send(true);
  if (r.status === 400) r = await send(false); // some models refuse JSON mode
  if (!r.ok) throw Object.assign(new Error(`${kind} ${r.status}`), { http: r.status });
  const d = await r.json() as { choices?: { message?: { content?: string } }[] };
  return parseJson(d.choices?.[0]?.message?.content || "");
}

/** Asks the AI the admin put first, then the other one if it fails. */
export async function ai(user: string, prompt: string): Promise<{ data: any; by: string }> {
  const order: AiKind[] = await firstAi() === "groq" ? ["groq", "gemini"] : ["gemini", "groq"];
  const found = (await Promise.all(order.map(async kind => ({ kind, k: await getKey(kind) })))).filter(x => x.k);
  if (!found.length) throw new Say("The AI is not switched on for this site yet. Its admin needs to add a Gemini or Groq key.");
  await spend(user, "ai");
  let last: any;
  for (const { kind, k } of found) {
    try { return { data: await ask(kind, k!.key, k!.model || DEFAULT_MODEL[kind], prompt), by: AI[kind].name }; }
    catch (e) { last = { e, kind }; console.error("ai", kind, (e as Error).message); }
  }
  const n = AI[last.kind as AiKind].name, h = last.e?.http;
  if (last.e instanceof Say) throw last.e;
  throw new Say(h === 401 || h === 403 ? `${n} did not accept the site's key. The admin needs to check it.` : h === 429 ? `${n} is over its limit right now. Wait a minute and try again.` : h === 413 ? `This is too long for the site's ${n} plan. The admin can use Gemini first or a larger ${n} plan.` : h === 404 ? `${n} no longer offers the chosen model. The admin needs to pick another.` : `${n} did not answer. Try again.`, 502);
}
