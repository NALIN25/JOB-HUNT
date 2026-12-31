import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { hunt } from "@/lib/agent";
import { q } from "@/lib/db";

export const maxDuration = 300;
/** Once a day, searches again for everyone who switched the daily search on. */
export async function GET(req: Request) {
  const want = Buffer.from(`Bearer ${process.env.CRON_SECRET}`), got = Buffer.from(req.headers.get("authorization") || "");
  if (!process.env.CRON_SECRET || want.length !== got.length || !timingSafeEqual(want, got)) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  const end = Date.now() + 180_000, due = await q<{ id: string; user_id: string }>("select id, user_id from hunt.person where daily and (last_hunt is null or last_hunt < now() - interval '18 hours') order by last_hunt nulls first");
  let done = 0;
  const run = async () => { for (let p; Date.now() < end && (p = due.shift());) try { await hunt(p.user_id, p.id, () => {}); done++; } catch (e) { console.error("daily search", p.id, (e as Error).message); } };
  await Promise.all([run(), run(), run()]);
  return NextResponse.json({ done, left: due.length });
}
