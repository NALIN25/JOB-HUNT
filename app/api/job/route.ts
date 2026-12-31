import { route, uuid } from "@/lib/api";
import { score } from "@/lib/agent";
import { str } from "@/lib/cv";
import { note, one } from "@/lib/db";
import { Say } from "@/lib/errors";
import { https } from "@/lib/portals";
import type { Job, Person } from "@/lib/types";

export const maxDuration = 300;
/** Adds a job found elsewhere, such as LinkedIn, from its pasted description. */
export const POST = route(async (req, me) => {
  const b = await req.json(), title = str(b.title).slice(0, 300), description = str(b.description).slice(0, 14_000), url = https(b.url);
  if (!title || description.length < 100) throw new Say("Add the job title and paste the full description.");
  const p = await one<Person>("select * from hunt.person where id=$1 and user_id=$2", [uuid(b.person), me.id]);
  if (!p) throw new Say("Add a resume first.");
  const j = await one<Job>(`insert into hunt.job(user_id, person_id, portal, title, company, url, apply_url, description, snippet, checked) values($1,$2,$3,$4,$5,$6,$6,$7,$8,true)
    on conflict(person_id, url) where url <> '' do update set description=excluded.description returning *`,
    [me.id, p.id, /linkedin\.com/.test(url) ? "LinkedIn" : "Added by you", title, str(b.company).slice(0, 200), url, description, description.slice(0, 300)]);
  await note(me.id, "add", title);
  await score(me.id, p, null, 0, () => {});
  return one("select *, pack is not null as has_pack from hunt.job where id=$1", [j!.id]);
});
