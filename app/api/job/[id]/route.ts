import { route } from "@/lib/api";
import { tailor } from "@/lib/agent";
import { arr, normCv, str } from "@/lib/cv";
import { note, one, q } from "@/lib/db";
import { Say } from "@/lib/errors";
import { getKey, spend } from "@/lib/keys";
import { recruiters } from "@/lib/portals";
import { STATUSES, type Job } from "@/lib/types";

export const maxDuration = 300;
const get = async (id: string, user: string) => { const j = await one<Job>("select *, pack is not null as has_pack from hunt.job where id=$1 and user_id=$2", [id, user]); if (!j) throw new Say("This job no longer exists.", 404); return j; };

export const GET = route((_r, me, id) => get(id, me.id));
export const PATCH = route(async (req, me, id) => {
  const j = await get(id, me.id), b = await req.json(), was = j.status;
  if (STATUSES.includes(b.status)) { j.status = b.status; if (b.status === "applied" && !j.applied_on) j.applied_on = new Date().toISOString().slice(0, 10); }
  if (b.pack && j.pack) {
    const p = b.pack;
    if (p.cv) { j.pack.cv = normCv(p.cv); j.pack.flags = []; }
    for (const k of ["cover", "to", "subject", "body"] as const) if (typeof p[k] === "string") j.pack[k] = p[k].slice(0, 20_000);
    if (p.answers) j.pack.answers = arr(p.answers).slice(0, 20).map(x => ({ q: str(x?.q), a: str(x?.a) }));
  }
  if (j.status !== was) await note(me.id, "status", `${j.title}${j.company ? " at " + j.company : ""}: ${j.status}`);
  return one("update hunt.job set status=$1, applied_on=$2, pack=$3 where id=$4 and user_id=$5 returning *, pack is not null as has_pack", [j.status, j.applied_on, j.pack && JSON.stringify(j.pack), id, me.id]);
});
export const POST = route(async (req, me, id) => {
  const b = await req.json();
  if (b.do === "tailor") return tailor(me.id, id, typeof b.description === "string" ? b.description : undefined);
  if (b.do !== "people") throw new Say("Unknown request.");
  await get(id, me.id);
  const domain = str(b.domain).toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain)) throw new Say("Enter the company's website, such as example.com.");
  const fc = await getKey("firecrawl");
  if (!fc) throw new Say("Finding recruiters is not switched on for this site yet.");
  await spend(me.id, "ai");
  const list = await recruiters(domain, fc.key).catch(e => { throw e instanceof Say && /^[A-Z]/.test(e.message) ? e : new Say("The people search did not answer. Try again.", 502); });
  return one("update hunt.job set contacts=$1 where id=$2 and user_id=$3 returning *, pack is not null as has_pack", [JSON.stringify(list), id, me.id]);
});
export const DELETE = route(async (_r, me, id) => { await q("delete from hunt.job where id=$1 and user_id=$2", [id, me.id]); });
