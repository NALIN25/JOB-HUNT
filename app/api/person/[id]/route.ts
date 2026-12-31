import { route } from "@/lib/api";
import { normPrefs, normRules, reviewResume } from "@/lib/agent";
import { arr, normCv, str } from "@/lib/cv";
import { one, q } from "@/lib/db";
import { Say } from "@/lib/errors";
import type { Person } from "@/lib/types";

export const maxDuration = 300;
const get = async (id: string, user: string) => { const p = await one<Person>("select * from hunt.person where id=$1 and user_id=$2", [id, user]); if (!p) throw new Say("This resume no longer exists.", 404); return p; };

export const PATCH = route(async (req, me, id) => {
  const p = await get(id, me.id), b = await req.json();
  if (b.cv) p.cv = normCv(b.cv);
  if (b.prefs) p.prefs = normPrefs(b.prefs);
  if (b.confirmed) p.confirmed = [...new Set(arr(b.confirmed).map(x => str(x).slice(0, 200)).filter(Boolean))].slice(0, 100);
  if (typeof b.daily === "boolean") p.daily = b.daily;
  if (b.rules) {
    p.rules = normRules({ ...p.rules, ...b.rules });
    if (p.rules.mailbox && !(await one("select 1 from hunt.mailbox where id::text=$1 and user_id=$2", [p.rules.mailbox, me.id]))) p.rules.mailbox = "";
    if (p.rules.send === "auto" && !p.rules.mailbox) throw new Say("Connect a Gmail account first, so the agent has an address to send from.");
  }
  if (typeof b.name === "string" && b.name.trim()) p.name = b.name.trim().slice(0, 80);
  return one("update hunt.person set cv=$1, prefs=$2, confirmed=$3, daily=$4, name=$5, rules=$8, updated_at=now() where id=$6 and user_id=$7 returning *", [JSON.stringify(p.cv), JSON.stringify(p.prefs), JSON.stringify(p.confirmed), p.daily, p.name, id, me.id, JSON.stringify(p.rules)]);
});
/** Reviews the resume again after edits. */
export const POST = route(async (_r, me, id) => {
  const review = await reviewResume(me.id, (await get(id, me.id)).cv);
  return one("update hunt.person set review=$1, updated_at=now() where id=$2 and user_id=$3 returning *", [JSON.stringify(review), id, me.id]);
});
export const DELETE = route(async (_r, me, id) => { await q("delete from hunt.person where id=$1 and user_id=$2", [id, me.id]); });
