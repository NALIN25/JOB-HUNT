import { hunt, normRules, tailor, type Log } from "./agent";
import { one, q } from "./db";
import { Say } from "./errors";
import { alert } from "./push";
import { deliver } from "./send";
import type { Job, Notice, Person } from "./types";

const name = (j: { title: string; company: string }) => `${j.title}${j.company ? ` at ${j.company}` : ""}`;
/**
 * One round of the agent: search, get the best jobs ready and, only where the person switched it on, email the application.
 * Job sites have no official way to apply for someone, so those jobs are left ready for the person's own click.
 */
export async function work(user: string, personId: string, log: Log, end: number): Promise<{ added: number; missed: string[]; wider: string; ready: number; sent: number }> {
  // Two rounds never run for the same person at once.
  const p = await one<Person & { user_name: string }>(`update hunt.person p set agent_at=now() from hunt."user" u where p.id=$1 and p.user_id=$2 and u.id=p.user_id and p.daily and (p.agent_at is null or p.agent_at < now() - interval '6 minutes') returning p.*, u.name as user_name`, [personId, user]);
  if (!p) throw new Say("The agent is off, or already working for this resume.", 409);
  const rules = normRules(p.rules), tell = (kind: Notice["kind"], text: string, job?: string) => q("insert into hunt.notice(user_id, person_id, job_id, kind, text) values($1,$2,$3,$4,$5)", [user, p.id, job || null, kind, text.slice(0, 300)]);
  const start = new Date();
  let found = { added: 0, missed: [] as string[], wider: "" }, ready = 0, sent = 0, id = 1000;
  try { found = await hunt(user, p.id, log, true); }
  catch (e) { await tell("problem", e instanceof Say ? e.message : "The search stopped early. I will try again next time."); if (!(e instanceof Say)) console.error(e); }
  const good = await q<{ id: string; title: string; company: string }>("select id, title, company from hunt.job where person_id=$1 and created_at >= $2 and score >= $3 and not far order by score desc", [p.id, start, rules.min]);
  if (good.length) await tell("found", good.length === 1 ? `New match: ${name(good[0])}` : `${good.length} new matches, the best is ${name(good[0])}`, good[0].id);

  const done = (await one<{ n: number }>("select count(*)::int n from hunt.notice where person_id=$1 and kind in ('ready','sent') and at > now() - interval '20 hours'", [p.id]))!.n;
  const todo = await q<Job>("select * from hunt.job where person_id=$1 and status in ('new','saved') and not closed and pack is null and tries < 2 and score >= $2 and not far order by score desc, created_at desc limit $3", [p.id, rules.min, Math.max(0, rules.perDay - done)]);
  const run = async () => {
    for (let j; Date.now() < end - 90_000 && (j = todo.shift());) {
      const n = id++, what = `Preparing: ${name(j)}`;
      log({ id: n, what, result: "writing" });
      try {
        await q("update hunt.job set tries=tries+1 where id=$1", [j.id]);
        const x = await tailor(user, j.id), k = x.pack!;
        // Read again, so a switch turned off in the meantime counts at once.
        const now = await one<Person>("select rules, daily from hunt.person where id=$1", [p.id]), r = normRules(now?.rules);
        let why = "";
        if (!now?.daily) why = "";
        else if (r.send === "auto" && r.mailbox && k.to && !k.flags.length) {
          try { await deliver({ id: user, name: p.user_name }, { job: x.id, mailbox: r.mailbox, to: k.to, subject: k.subject, body: k.body, auto: true }); sent++; await tell("sent", `Applied for ${name(j)} by email to ${k.to}`, x.id); log({ id: n, what, result: "sent", done: true }); continue; }
          catch (e) { why = e instanceof Say ? " " + e.message : " The email did not go out."; if (!(e instanceof Say)) console.error(e); }
        } else if (k.flags.length) why = " Check the yellow lines in the resume first.";
        ready++; await tell("ready", `Ready to send: ${name(j)}.${why}`, x.id); log({ id: n, what, result: "ready", done: true });
      } catch (e) { log({ id: n, what, result: "did not finish", done: true }); if (!(e instanceof Say)) console.error(e); else if (/used up|limit|busy/i.test(e.message)) return; }
    }
  };
  await Promise.all([run(), run()]);
  await q("delete from hunt.notice where person_id=$1 and at < now() - interval '60 days'", [p.id]);
  if (good.length || ready || sent) {
    const bits = [good.length && `${good.length} new ${good.length === 1 ? "match" : "matches"}`, sent && `${sent} applied`, ready && `${ready} ready for you to send`].filter(Boolean).join(", ");
    await alert(user, good.length ? `New job: ${name(good[0])}` : "Your job agent", bits, good.length && !ready ? `/app#jobs/${good[0].id}` : "/app#agent");
  }
  return { ...found, ready, sent };
}
