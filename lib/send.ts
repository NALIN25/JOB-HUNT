import { resumeFile } from "./attach";
import { open } from "./crypto";
import { note, one, pool, q } from "./db";
import { Say } from "./errors";
import { isEmail, mime, send } from "./gmail";
import { hasBlank } from "./truth";
import type { Job } from "./types";

const PER_DAY = 50;
type Mail = { job: string; mailbox: string; to: string; subject: string; body: string; attach?: string; again?: boolean; sure?: boolean; auto?: boolean };

/** Sends one application through the person's own Gmail. Used by the Send button and by the agent. */
export async function deliver(me: { id: string; name: string }, m: Mail) {
  const { to, subject, body } = m;
  if (!isEmail(to)) throw new Say("Enter one full email address to send to.");
  if (!subject || !body) throw new Say("Add a subject and a message.");
  if (hasBlank(subject + body) && !m.sure) throw new Say("The message still has a blank to fill in, shown in [brackets]. Complete it first.");
  const box = await one<{ email: string; token: string }>("select email, token from hunt.mailbox where id=$1 and user_id=$2", [m.mailbox, me.id]);
  const job = await one<Job>("select * from hunt.job where id=$1 and user_id=$2", [m.job, me.id]);
  if (!box) throw new Say("Choose a connected Gmail account.");
  if (!job) throw new Say("This job no longer exists.", 404);
  if (m.attach !== "none" && job.pack?.flags.length) throw new Say("The tailored resume has a number that isn’t on your own resume. Check the yellow lines under Your resume before sending.");
  const file = m.attach === "none" ? undefined : await resumeFile(me.id, { job: job.id }, m.attach === "docx" ? "docx" : "pdf");
  const refresh = open(box.token, me.id);

  // The lock makes two quick clicks count as one.
  const c = await pool.connect(); let id = "";
  try {
    await c.query("begin");
    await c.query("select pg_advisory_xact_lock(hashtext($1))", [me.id]);
    const { rows: [n] } = await c.query(`select count(*) filter (where mailbox=$2 and created_at > now() - interval '1 day')::int today, bool_or(job_id=$3 and lower(recipient)=lower($4) and created_at > now() - interval '1 day') dup,
      bool_or(job_id=$3 and lower(recipient)=lower($4) and state='sending' and created_at > now() - interval '1 day') busy, bool_or(job_id=$3 or lower(recipient)=lower($4)) before from hunt.sent where user_id=$1 and state <> 'failed' and created_at > now() - interval '30 days'`, [me.id, box.email, job.id, to]);
    if (n.busy) throw new Say("This email is being sent already.", 409);
    if (n.today >= PER_DAY) throw new Say(`${box.email} has sent ${PER_DAY} emails in the last day. Use another account or wait, so Gmail does not mark it as spam.`, 429);
    if (m.auto && n.before) throw new Say(`You wrote to ${to} in the last month, so this one is left for you to send.`, 409);
    if (n.dup && !m.again) throw Object.assign(new Say(`You already emailed ${to} about this job.`, 409), { dup: true });
    id = (await c.query("insert into hunt.sent(user_id, job_id, mailbox, recipient, subject, body, file_name) values($1,$2,$3,$4,$5,$6,$7) returning id", [me.id, job.id, box.email, to, subject, body, file?.name || ""])).rows[0].id;
    await c.query("commit");
  } finally { if (!id) await c.query("rollback").catch(() => {}); c.release(); }

  try { await send(refresh, mime({ from: box.email, name: job.pack?.cv.name || me.name, to, subject, body, file })); }
  catch (e: any) {
    await q("update hunt.sent set state=$1 where id=$2", [e.state || "failed", id]);
    if (e.broken) { await q("update hunt.mailbox set broken=true where user_id=$1 and email=$2", [me.id, box.email]); throw new Say(`Google has ended the link to ${box.email}. Reconnect it in Account, then send again.`); }
    throw e;
  }
  await q("update hunt.sent set state='sent' where id=$1", [id]);
  await note(me.id, "email", `${job.title}${job.company ? " at " + job.company : ""}`);
  return one("update hunt.job set status=case when status in ('new','saved','ready') then 'applied' else status end, applied_on=coalesce(applied_on, current_date), pack=case when pack is null then null else pack || $1::jsonb end where id=$2 returning *, pack is not null as has_pack", [JSON.stringify({ to, subject, body }), job.id]);
}
