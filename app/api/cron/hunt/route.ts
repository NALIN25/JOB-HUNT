import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { configured } from "@/lib/auth";
import { one, q } from "@/lib/db";
import { Say } from "@/lib/errors";
import { work } from "@/lib/work";

export const maxDuration = 300;
/** Once a day, runs the agent for everyone who switched it on. Without a CRON_SECRET anyone could call this, so it then runs at most once in 20 hours. */
export async function GET(req: Request) {
  if (!configured()) return NextResponse.json({ error: "Not set up" }, { status: 503 });
  if (process.env.CRON_SECRET) {
    const want = Buffer.from(`Bearer ${process.env.CRON_SECRET}`), got = Buffer.from(req.headers.get("authorization") || "");
    if (want.length !== got.length || !timingSafeEqual(want, got)) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  } else if (!(await one("insert into hunt.site(last_daily) values(now()) on conflict(only_one) do update set last_daily=now() where site.last_daily is null or site.last_daily < now() - interval '20 hours' returning only_one"))) {
    return NextResponse.json({ done: 0, left: 0 });
  }
  await q("delete from hunt.event where at < now() - interval '180 days'");
  const end = Date.now() + 285_000, due = await q<{ id: string; user_id: string }>("select id, user_id from hunt.person where daily and (agent_at is null or agent_at < now() - interval '12 hours') order by agent_at nulls first");
  let done = 0;
  const run = async () => { for (let p; Date.now() < end - 100_000 && (p = due.shift());) try { await work(p.user_id, p.id, () => {}, end); done++; } catch (e) { if (!(e instanceof Say)) console.error("agent", p.id, (e as Error).message); } };
  await Promise.all([run(), run(), run()]);
  return NextResponse.json({ done, left: due.length });
}
