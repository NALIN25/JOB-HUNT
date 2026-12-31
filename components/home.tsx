"use client";
import type { Job } from "@/lib/types";
import { Row, Rows } from "./jobs";
import { Icon, Ring } from "./marks";
import { days, SENT_TABS, useHunt, weak } from "./store";

const say = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** The first screen: how the search stands, what to do next and the best jobs. */
export function Home() {
  const { s, p, hunting, hunt, go } = useHunt(), mine = s.jobs.filter(j => j.person_id === p!.id && j.status !== "hidden"), n = (f: (j: Job) => boolean) => mine.filter(f).length;
  const open = mine.filter(j => !SENT_TABS.includes(j.status) && !j.closed && !weak(j)).sort((a, b) => (b.score ?? -1) - (a.score ?? -1)), best = open.filter(j => (j.score ?? 0) >= 80), ready = open.filter(j => j.status === "ready");
  const sent = n(j => SENT_TABS.includes(j.status)), talks = n(j => j.status === "interview" || j.status === "offer"), late = mine.filter(j => j.status === "applied" && j.applied_on && days(j.applied_on) >= 7);
  const fresh = best.find(j => j.status !== "ready"), high = p!.review?.fixes.filter(f => f.level === "high").length || 0;
  const next: [string, string, "sent" | "search" | "resume" | "tick" | "agent"][] = [];
  if (hunting) next.push(["See how the search is going", "#jobs", "search"]);
  if (ready.length) next.push([`Send ${say(ready.length, "application that is ready", "applications that are ready")}`, "#jobs/" + ready[0].id, "sent"]);
  if (late.length) next.push([`Follow up on ${say(late.length, "job", "jobs")} with no reply for a week`, "#applications/" + late[0].id, "sent"]);
  if (fresh) next.push([`Apply for ${fresh.title}`, "#jobs/" + fresh.id, "tick"]);
  if (!p!.daily) next.push(["Switch on your agent to do this every morning", "#agent", "agent"]);
  if (high) next.push([`Fix ${say(high, "thing", "things")} in your resume first`, "#resume", "resume"]);
  if (!mine.length && !hunting) next.push(["Search for your first jobs", "#jobs", "search"]);
  const stand: [string, number][] = [["Jobs checked", mine.length], ["Worth a look", open.length + n(j => SENT_TABS.includes(j.status))], ["Great match", n(j => (j.score ?? 0) >= 80)], ["Applied", sent], ["Interview", talks]], top = Math.max(1, mine.length);
  return <main className="dash">
    <div className="tiles">
      <a className="main" href="#jobs"><b>{best.length}{best.length > 0 && <Ring />}</b><span>Great matches</span></a>
      <a href="#jobs"><b>{open.length}</b><span>Jobs to look at</span></a>
      <a href="#applications"><b>{sent}</b><span>Applied</span></a>
      <a href="#applications"><b>{talks}</b><span>Interviews and offers</span></a>
    </div>
    <div className="halves">
      <section aria-label="Best jobs"><h2>Best jobs for you</h2>
        {!open.length && <div className="empty"><p>{hunting ? "Looking for jobs now. They will show here." : mine.length ? "None of the jobs found so far is close to your resume." : "No jobs yet."}</p></div>}
        <Rows list={open} row={j => <Row key={j.id} j={j} on={false} base="jobs" />} tail={<span className="tail"><button className="btn" disabled={hunting || !p!.prefs.roles.length} onClick={() => { go("jobs"); hunt(); }}>{hunting ? "Searching" : "Search again"}</button></span>} />
      </section>
      <section className="side">
        {next.length > 0 && <div className="next"><h2>Do this next</h2><ul>{next.slice(0, 3).map(([t, h, i]) => <li key={t}><a href={h}><Icon n={i} /><span>{t}</span><Icon n="back" /></a></li>)}</ul></div>}
        <div className="stand"><h2>Where your jobs stand</h2><ul className="funnel">{stand.map(([t, x]) => <li key={t}><span>{t}</span><i><i style={{ width: `${x / top * 100}%` }} /></i><b>{x}</b></li>)}</ul></div>
      </section>
    </div>
  </main>;
}
