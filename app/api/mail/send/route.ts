import { route, uuid } from "@/lib/api";
import { str } from "@/lib/cv";
import { deliver } from "@/lib/send";

export const maxDuration = 60;
export const POST = route(async (req, me) => {
  const b = await req.json();
  try { return await deliver(me, { job: uuid(b.job), mailbox: uuid(b.mailbox), to: str(b.to), subject: str(b.subject).slice(0, 300), body: str(b.body).slice(0, 20_000), attach: str(b.attach), again: !!b.again, sure: !!b.sure }); }
  catch (e: any) { if (e.dup) return Response.json({ error: e.message, dup: true }, { status: 409 }); throw e; }
});
