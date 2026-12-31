import { route } from "@/lib/api";
import { checkKey, listModels } from "@/lib/ai";
import { str } from "@/lib/cv";
import { q } from "@/lib/db";
import { Say } from "@/lib/errors";
import { getKey, kindOf, saveKey } from "@/lib/keys";

/** Models the saved key can use. */
export const GET = route(async (req, me) => {
  const kind = kindOf(new URL(req.url).searchParams.get("kind")), k = await getKey(me.id, kind);
  return { models: k?.own && kind !== "firecrawl" ? await listModels(kind, k.key) : [] };
});
export const PUT = route(async (req, me) => {
  const b = await req.json();
  if (b.firstAi) {
    if (!["gemini", "grok"].includes(b.firstAi)) throw new Say("Unknown AI.");
    await q("insert into hunt.setting(user_id, first_ai) values($1,$2) on conflict(user_id) do update set first_ai=$2", [me.id, b.firstAi]);
    return;
  }
  const kind = kindOf(b.kind);
  if (typeof b.model === "string" && !b.value) { await q("update hunt.secret set model=$1 where user_id=$2 and kind=$3", [b.model.slice(0, 80), me.id, kind]); return; }
  const value = str(b.value), { models, model } = await checkKey(kind, value);
  await saveKey(me.id, kind, value, model);
  return { models, model };
});
export const DELETE = route(async (req, me) => { await q("delete from hunt.secret where user_id=$1 and kind=$2", [me.id, kindOf(new URL(req.url).searchParams.get("kind"))]); });
