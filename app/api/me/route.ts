import { route } from "@/lib/api";
import { str } from "@/lib/cv";
import { q } from "@/lib/db";
import { Say } from "@/lib/errors";
import { https } from "@/lib/portals";
import { alert, pushHost } from "@/lib/push";
import { SITES } from "@/lib/sites";
import type { Accounts } from "@/lib/types";

/** Small things about the person: which job sites they use, seen notices and browser alerts. */
export const PATCH = route(async (req, me) => {
  const b = await req.json();
  if (b.accounts) {
    const a: Accounts = {};
    for (const s of SITES) { const x = b.accounts[s.name]; if (x) a[s.name] = { has: !!x.has, url: https(x.url).slice(0, 300) }; }
    await q("insert into hunt.setting(user_id, accounts) values($1,$2) on conflict(user_id) do update set accounts=$2", [me.id, JSON.stringify(a)]);
  }
  if (b.seen) await q("update hunt.notice set seen=true where user_id=$1 and not seen", [me.id]);
});
export const POST = route(async (req, me) => {
  const b = await req.json(), end = str(b.endpoint), p = str(b.keys?.p256dh), a = str(b.keys?.auth);
  if (end.length > 1000 || !pushHost(end) || !/^[\w-]{80,100}={0,2}$/.test(p) || !/^[\w-]{16,32}={0,2}$/.test(a)) throw new Say("This browser’s alerts are not supported.");
  await q("insert into hunt.push(endpoint, user_id, p256dh, auth) values($1,$2,$3,$4) on conflict(endpoint) do update set user_id=$2, p256dh=$3, auth=$4", [end, me.id, p, a]);
  await q("delete from hunt.push where user_id=$1 and endpoint not in (select endpoint from hunt.push where user_id=$1 order by created_at desc limit 8)", [me.id]);
  await alert(me.id, "Alerts are on", "You will hear about new jobs that match you.", "/app#agent");
});
export const DELETE = route(async (req, me) => { await q("delete from hunt.push where user_id=$1 and endpoint=$2", [me.id, str((await req.json()).endpoint)]); });
