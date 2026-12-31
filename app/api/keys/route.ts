import { route } from "@/lib/api";
import { listModels } from "@/lib/ai";
import { seal } from "@/lib/crypto";
import { str } from "@/lib/cv";
import { q } from "@/lib/db";
import { Say } from "@/lib/errors";
import { DEFAULT_MODEL, getKey, KINDS } from "@/lib/keys";
import type { AiKind, KeyKind } from "@/lib/types";

const kindOf = (v: unknown): KeyKind => { if (!KINDS.includes(v as KeyKind)) throw new Say("Unknown key."); return v as KeyKind; };

/** Models the saved key can use. */
export const GET = route(async (req, me) => {
  const kind = kindOf(new URL(req.url).searchParams.get("kind")), k = await getKey(me.id, kind);
  return { models: k?.own && kind !== "firecrawl" ? await listModels(kind, k.key) : [] };
});
export const PUT = route(async (req, me) => {
  const b = await req.json();
  if (b.firstAi) {
    if (!["gemini", "grok"].includes(b.firstAi)) throw new Say("Unknown AI.");
    await q("insert into setting(user_id, first_ai) values($1,$2) on conflict(user_id) do update set first_ai=$2", [me.id, b.firstAi]);
    return;
  }
  const kind = kindOf(b.kind);
  if (typeof b.model === "string" && !b.value) { await q("update secret set model=$1 where user_id=$2 and kind=$3", [b.model.slice(0, 80), me.id, kind]); return; }
  const value = str(b.value);
  if (!/^[\x21-\x7e]{16,400}$/.test(value)) throw new Say("That does not look like a full key. Copy it again.");
  let models: string[] = [], model = "";
  if (kind === "firecrawl") { if (!value.startsWith("fc-")) throw new Say("Firecrawl keys start with fc-. Copy it again."); }
  else { models = await listModels(kind as AiKind, value); const d = DEFAULT_MODEL[kind as AiKind]; model = models.includes(d) || !models.length ? d : models[0]; }
  await q("insert into secret(user_id, kind, value, hint, model) values($1,$2,$3,$4,$5) on conflict(user_id, kind) do update set value=$3, hint=$4, model=$5", [me.id, kind, seal(value, me.id), value.slice(-4), model]);
  return { models, model };
});
export const DELETE = route(async (req, me) => { await q("delete from secret where user_id=$1 and kind=$2", [me.id, kindOf(new URL(req.url).searchParams.get("kind"))]); });
