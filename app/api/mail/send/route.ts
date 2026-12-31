import { route, uuid } from "@/lib/api";
import { resumeFile } from "@/lib/attach";
import { open } from "@/lib/crypto";
import { str } from "@/lib/cv";
import { note, one, pool, q } from "@/lib/db";
import { Say } from "@/lib/errors";
import { isEmail, mime, send } from "@/lib/gmail";
import type { Job } from "@/lib/types";

export const maxDuration = 60;
const PER_DAY = 50;

export const POST = route(async (req, me) => {
  const b = await req.json(), to = str(b.to), subject = str(b.subject).slice(0, 300), body = str(b.body).slice(0, 20_000);
  if (!isEmail(to)) throw new Say("Enter one full email address to send to.");
  if (!subject || !body) throw new Say("Add a subject and a message.");
  if (/\[[^\]]{2,60}\]|Fill in:/.test(subject + body) && !b.sure) throw new Say("The message still has a blank to fill in, shown in [brackets]. Complete it first.");
  const box = await one<{ email: string; token: string }>("select email, token from hunt.mailbox where id=$1 and user_id=$2", [uuid(b.mailbox), me.id]);
  const job = await one<Job>("select * from hunt.job where id=$1 and user_id=$2", [uuid(b.job), me.id]);
  if (!box) throw new Say("Choose a connected Gmail account.");
  if (!job) throw new Say("This job no longer exists.", 404);
  if (b.attach !== "none" && job.pack?.flags.length) throw new Say("The tailored resume has a number that isn’t on your own resume. Check the yellow lines in the Resume tab before sending.");
  const file = b.attach === "none" ? undefined : await resumeFile(me.id, { job: job.id }, b.attach === "docx" ? "docx" : "pdf");
  const refresh = open(box.token, me.id);

  // The lock makes two quick clicks count as one.
  const c = await pool.connect(); let id = "";
  try {
    await c.query("begin");
    await c.query("select pg_advisory_xact_lock(hashtext($1))", [me.id]);
    const { rows: [n] } = await c.query("select count(*) filter (where mailbox=$2)::int today, bool_or(job_id=$3 and lower(recipient)=lower($4)) dup, bool_or(job_id=$3 and lower(recipient)=lower($4) and state='sending') busy from hunt.sent where user_id=$1 and state <> 'failed' and created_at > now() - interval '1 day'", [me.id, box.email, job.id, to]);
    if (n.busy) throw new Say("This email is being sent already.", 409);
    if (n.today >= PER_DAY) throw new Say(`${box.email} has sent ${PER_DAY} emails in the last day. Use another account or wait, so Gmail does not mark it as spam.`, 429);
    if (n.dup && !b.again) return Response.json({ error: `You already emailed ${to} about this job.`, dup: true }, { status: 409 });
    id = (await c.query("insert into hunt.sent(user_id, job_id, mailbox, recipient, subject, body, file_name) values($1,$2,$3,$4,$5,$6,$7) returning id", [me.id, job.id, box.email, to, subject, body, file?.name || ""])).rows[0].id;
    await c.query("commit");
  } finally { if (!id) await c.query("rollback").catch(() => {}); c.release(); }

  try { await send(refresh, mime({ from: box.email, name: job.pack?.cv.name || me.name, to, subject, body, file })); }
  catch (e: any) {
    await q("update hunt.sent set state=$1 where id=$2", [e.state || "failed", id]);
    if (e.broken) { await q("update hunt.mailbox set broken=true where user_id=$1 and email=$2", [me.id, box.email]); throw new Say(`Google has ended the link to ${box.email}. Reconnect it in Settings, then send again.`); }
    throw e;
  }
  await q("update hunt.sent set state='sent' where id=$1", [id]);
  await note(me.id, "email", `${job.title}${job.company ? " at " + job.company : ""}`);
  return one("update hunt.job set status=case when status in ('new','saved','ready') then 'applied' else status end, applied_on=coalesce(applied_on, current_date), pack=case when pack is null then null else pack || $1::jsonb end where id=$2 returning *, pack is not null as has_pack", [JSON.stringify({ to, subject, body }), job.id]);
});
