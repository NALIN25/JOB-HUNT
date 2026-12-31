"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { COUNTRIES, PORTALS, type Job, type Prefs } from "@/lib/types";
import { JobPane } from "./job";
import { Ring } from "./marks";
import { Pager, Pages, useTurn } from "./pages";
import { api, date, days, LABEL, posted, SENT_TABS, useHunt } from "./store";

const PLACE: Record<string, (p: Prefs) => boolean> = { Naukri: p => p.country === "IN" };
/** The search, written as one sentence whose words can be changed. */
function Sentence({ done }: { done?: () => void }) {
  const { p, putPerson, say, hunt, hunting, go } = useHunt(), f = p!.prefs;
  const [roles, setRoles] = useState(f.roles.join(", ")), [cities, setCities] = useState(f.cities.join(", ")), [more, setMore] = useState(false);
  const on = PORTALS.filter(n => f.portals.includes(n) && (!PLACE[n] || PLACE[n](f)));
  const list = (t: string) => t.split(",").map(x => x.trim()).filter(Boolean);
  const save = async (v: Partial<Prefs>) => { try { putPerson(await api("person/" + p!.id, "PATCH", { prefs: { ...f, roles: list(roles), cities: list(cities), ...v } })); return true; } catch (e) { say((e as Error).message); return false; } };
  const word = (v: string, set: (x: string) => void, label: string, hint: string) => <span className="grow" data-v={v || hint}><input size={1} aria-label={label} value={v} placeholder={hint} onChange={e => set(e.target.value)} onBlur={() => save({})} onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }} /></span>;
  return <section className="ask" aria-label="Search">
    <p className="sentence">Find {word(roles, setRoles, "Job titles, up to three", "job titles")} jobs in {f.remote ? "" : <>{word(cities, setCities, "Cities, up to three", "any city")}, </>}
      <select aria-label="Country" value={f.country} onChange={e => save({ country: e.target.value })}>{Object.entries(COUNTRIES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>, posted in the last{" "}
      <select aria-label="Posted within" value={f.days} onChange={e => save({ days: +e.target.value })}>{[[1, "day"], [3, "3 days"], [7, "7 days"], [15, "15 days"], [30, "30 days"]].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>, with{" "}
      <select aria-label="Years of experience" value={Math.round(f.years)} onChange={e => save({ years: +e.target.value })}>{Array.from({ length: 41 }, (_, i) => <option key={i} value={i}>{i === 1 ? "1 year" : `${i} years`}</option>)}</select> of experience.</p>
    <div className="askside"><button className="btn line more" aria-expanded={more} onClick={() => setMore(!more)}>{f.remote ? "Remote, " : ""}{on.length === 1 ? on[0] : `${on.length} portals`}</button><button className="btn" disabled={hunting || !list(roles).length} onClick={async () => { if (await save({})) { go("jobs"); done?.(); hunt(); } }}>{hunting ? "Searching" : "Search now"}</button></div>
    <div className={more ? "opts open" : "opts"}>
      {PORTALS.map(n => { const off = PLACE[n] && !PLACE[n](f); return <label key={n} title={off ? "India only" : undefined}><input type="checkbox" checked={f.portals.includes(n) && !off} disabled={off} onChange={e => save({ portals: e.target.checked ? [...f.portals, n] : f.portals.filter(x => x !== n) })} />{n}</label>; })}
      <label className="gap"><input type="checkbox" checked={f.remote} onChange={e => save({ remote: e.target.checked })} />Remote only</label>
      <label><input type="checkbox" checked={p!.daily} onChange={async e => { try { putPerson(await api("person/" + p!.id, "PATCH", { daily: e.target.checked })); } catch (x) { say((x as Error).message); } }} />Search every morning</label>
    </div>
  </section>;
}

/** What the empty side of the screen shows: the search as it runs, or what to do next. */
function Progress({ any }: { any: boolean }) {
  const { s, p, hunting, log, huntError } = useHunt();
  const tries = log.filter(l => l.what.includes(":")), dead = tries.filter(l => l.done && !/found/.test(l.result)).length;
  return <Pages className="pad">
    {huntError && <p className="err" role="alert">{huntError}</p>}
    {log.length > 0 && <><h2>{hunting ? "Searching the portals" : `Searched ${tries.length} times${dead ? `, ${dead} did not answer` : ""}`}</h2><ul className="log" aria-live="polite">{log.map(l => <li key={l.id} className={l.done ? "" : "live"}><span>{l.what}</span><span>{l.result}</span></li>)}</ul></>}
    {!s.can.search && <p className="note">{s.admin ? <>Naukri, Indeed and Workable need a Firecrawl key. <a href="#admin/keys">Add one</a>. </> : "Naukri, Indeed and Workable are not switched on for this site yet. "}Himalayas works without it.</p>}
    {!hunting && <p className="mute">{any ? "Pick a job to see why it fits and what to change on the resume." : `Check the sentence above, then press Search now. Jobs that fit ${p!.name}’s resume are listed here with their dates and pay.`}</p>}
  </Pages>;
}

const ROW = 88;
/** A list cut into pages of as many rows as fit. Opens on the page that holds the selected job. */
export function Rows<T extends { id: string }>({ list, id, row, tail }: { list: T[]; id?: string; row: (j: T) => ReactNode; tail?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), [per, setPer] = useState(0), [page, setPage] = useState(0), at = list.findIndex(j => j.id === id);
  useEffect(() => { const f = () => setPer(Math.max(1, Math.floor(box.current!.clientHeight / ROW))), r = new ResizeObserver(f); r.observe(box.current!); f(); return () => r.disconnect(); }, []);
  useEffect(() => { if (at >= 0 && per) setPage(Math.floor(at / per)); }, [at, per]);
  const n = Math.max(1, Math.ceil(list.length / (per || 1))), now = Math.min(page, n - 1), go = (p: number) => setPage(Math.max(0, Math.min(n - 1, p)));
  return <div className="pages" {...useTurn(by => go(now + by))}><div className="pagebox" ref={box}><ul className="ads-list">{per > 0 && list.slice(now * per, now * per + per).map(row)}</ul></div><Pager page={now} n={n} go={go} what="list">{tail}</Pager></div>;
}

export const Score = ({ n }: { n: number | null }) => n == null ? <span className="score none" title="Not scored yet">–</span> : <span className="score" aria-label={`Match ${n} out of 100`}>{n}{n >= 80 && <Ring />}</span>;

function Row({ j, on, base, extra }: { j: Job; on: boolean; base: string; extra?: ReactNode }) {
  return <li><a href={`#${base}/${j.id}`} className={on ? "ad-row on" : "ad-row"} aria-current={on || undefined}>
    <Score n={j.score} />
    <span className="what"><b>{j.title}</b><span>{[j.company, j.location].filter(Boolean).join(", ")}</span>
      <span className="mute">{extra || <>{[j.pay, posted(j), j.portal].filter(Boolean).join(" · ")}{j.status !== "new" && <em>{LABEL[j.status]}</em>}{j.closed && <em>Closed</em>}</>}</span></span>
  </a></li>;
}

function csv(list: Job[], name: string) {
  const safe = (v: unknown) => { const s = String(v ?? ""); return `"${(/^[=+\-@\t]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`; };
  const rows = [["Match", "Job", "Company", "Location", "Pay", "Experience", "Posted", "Closes", "Portal", "Status", "Applied on", "Why it fits", "Gap", "Link"], ...list.map(j => [j.score, j.title, j.company, j.location, j.pay || "Not given", j.exp, j.posted, j.closes, j.portal, LABEL[j.status], j.applied_on, j.why, j.gap, j.apply_url || j.url])];
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + rows.map(r => r.map(safe).join(",")).join("\r\n")], { type: "text/csv" })); a.download = `${name} jobs.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function AddJob() {
  const { p, putJob, go, say } = useHunt(), [busy, setBusy] = useState(false);
  return <form className="job" onSubmit={async e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)); setBusy(true); try { const j = await api<Job>("job", "POST", { ...f, person: p!.id }); putJob(j); go("jobs/" + j.id); } catch (x) { say((x as Error).message); } setBusy(false); }}>
    <Pages><a className="back" href="#jobs">Back to the list</a><h2>Add a job</h2><p>LinkedIn and company sites can’t be searched from here. Paste a job you found there and it is scored and tailored like the rest.</p>
    <div className="pair"><label>Job title<input name="title" required /></label><label>Company<input name="company" /></label></div>
    <label>Link<input name="url" type="url" placeholder="https://" /></label><label>Full description<textarea name="description" rows={8} required minLength={100} /></label></Pages>
    <div className="row"><button className="btn" disabled={busy}>{busy ? "Adding" : "Add job"}</button><button type="button" className="btn line" onClick={() => go("jobs")}>Cancel</button></div>
  </form>;
}

export function Jobs({ id }: { id?: string }) {
  const { s, p, hunting } = useHunt(), [sort, setSort] = useState("match"), [show, setShow] = useState("open"), [text, setText] = useState("");
  const all = s.jobs.filter(j => j.person_id === p!.id && !SENT_TABS.includes(j.status)), [asking, setAsking] = useState(!all.length);
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const list = all.filter(j => (show === "open" ? j.status !== "hidden" : j.status === show) && words.every(w => `${j.title} ${j.company} ${j.location} ${j.portal}`.toLowerCase().includes(w)))
    .sort((a, b) => sort === "new" ? (b.posted || "").localeCompare(a.posted || "") : sort === "pay" ? b.pay_min - a.pay_min || (b.score ?? -1) - (a.score ?? -1) : (b.score ?? -1) - (a.score ?? -1));
  const sel = s.jobs.find(j => j.id === id), add = id === "add";
  // On a phone one part shows at a time: the search, the running search, the list or one job.
  const part = sel || add ? "job" : hunting ? "run" : asking ? "ask" : "list";
  return <main className={`board on-${part}`}>
    <Sentence done={() => setAsking(false)} />
    <div className="phonebar"><button className="btn line" onClick={() => setAsking(!asking)}>{asking ? `See ${all.length} jobs` : "Change the search"}</button></div>
    <div className="cols">
      <section className="list" aria-label="Jobs">
        <div className="tools">
          <input type="search" aria-label="Filter jobs" placeholder={`Filter ${list.length} jobs`} value={text} onChange={e => setText(e.target.value)} />
          <select aria-label="Show" value={show} onChange={e => setShow(e.target.value)}><option value="open">All open</option><option value="new">New</option><option value="saved">Saved</option><option value="ready">Ready to send</option><option value="hidden">Hidden</option></select>
          <select aria-label="Order" value={sort} onChange={e => setSort(e.target.value)}><option value="match">Best match</option><option value="new">Newest</option><option value="pay">Highest pay</option></select>
        </div>
        {!list.length && <p className="empty">{all.length ? "No jobs match this filter." : "No jobs yet."}</p>}
        <Rows key={sort + show + text} list={list} id={id} row={j => <Row key={j.id} j={j} on={j.id === id} base="jobs" />} tail={<span className="tail"><a href="#jobs/add">Add a job</a>{all.length > 0 && <button className="link" onClick={() => csv(list, p!.name)}>Download list</button>}</span>} />
      </section>
      <section className="pane" aria-label="Selected job">{sel ? <JobPane key={sel.id} job={sel} back="jobs" /> : add ? <AddJob /> : <Progress any={all.length > 0} />}</section>
    </div>
  </main>;
}

export function Applications({ id }: { id?: string }) {
  const { s, p } = useHunt(), list = s.jobs.filter(j => j.person_id === p!.id && SENT_TABS.includes(j.status)).sort((a, b) => (b.applied_on || "").localeCompare(a.applied_on || "")), sel = s.jobs.find(j => j.id === id);
  return <main className={`board on-${sel ? "job" : "list"}`}>
    <div className="cols">
      <section className="list" aria-label="Applications"><h1>Applications</h1>
        {!list.length && <p className="empty">Jobs you email or mark as applied are kept here, with the date and what comes next.</p>}
        <Rows list={list} id={id} row={j => { const wait = j.applied_on ? days(j.applied_on) : 0; return <Row key={j.id} j={j} on={j.id === id} base="applications" extra={<>{j.applied_on && `Applied ${date(j.applied_on)}`} <em>{LABEL[j.status]}</em>{j.status === "applied" && wait >= 7 && <em className="due">{wait} days, follow up</em>}</>} />; }} />
      </section>
      <section className="pane" aria-label="Selected application">{sel ? <JobPane key={sel.id} job={sel} back="applications" /> : list.length > 0 && <p className="empty">Pick an application to see what was sent or write a follow-up.</p>}</section>
    </div>
  </main>;
}
