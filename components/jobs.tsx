"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { COUNTRIES, PORTALS, type Job, type Prefs } from "@/lib/types";
import { JobPane } from "./job";
import { Icon, Ring } from "./marks";
import { Pager, Pages, useTurn } from "./pages";
import { api, date, days, LABEL, posted, SENT_TABS, useHunt } from "./store";

const PLACE: Record<string, (p: Prefs) => boolean> = { Naukri: p => p.country === "IN" };
/** Two boxes and a button, like any job site. Everything else is under Filters. */
function Search({ done }: { done: () => void }) {
  const { p, putPerson, say, hunt, hunting, go } = useHunt(), f = p!.prefs, box = useRef<HTMLFormElement>(null);
  const [roles, setRoles] = useState(f.roles.join(", ")), [cities, setCities] = useState(f.cities.join(", ")), [more, setMore] = useState(false);
  const list = (t: string) => t.split(",").map(x => x.trim()).filter(Boolean);
  const save = async (v: Partial<Prefs>) => { try { putPerson(await api("person/" + p!.id, "PATCH", { prefs: { ...f, roles: list(roles), cities: list(cities), ...v } })); return true; } catch (e) { say((e as Error).message); return false; } };
  useEffect(() => {
    if (!more) return;
    const out = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setMore(false); };
    addEventListener("pointerdown", out); addEventListener("keydown", out);
    return () => { removeEventListener("pointerdown", out); removeEventListener("keydown", out); };
  }, [more]);
  return <form className="search" ref={box} role="search" onSubmit={async e => { e.preventDefault(); setMore(false); if (await save({})) { go("jobs"); done(); hunt(); } }}>
    <label className="field">What job?<input value={roles} placeholder="For example: Accountant" title="Up to 3 job titles, with commas between them" onChange={e => setRoles(e.target.value)} /></label>
    <label className="field">Where?<input value={cities} placeholder={f.remote ? "Work from home" : "Any city"} title="Up to 3 cities, with commas between them" onChange={e => setCities(e.target.value)} /></label>
    <button type="button" className="filters" aria-expanded={more} onClick={() => setMore(!more)}><Icon n="filter" />Filters</button>
    <button className="btn go" disabled={hunting || !list(roles).length}>{hunting ? "Searching" : "Search"}</button>
    <div className={more ? "opts open" : "opts"}>
      <label>Country<select value={f.country} onChange={e => save({ country: e.target.value })}>{Object.entries(COUNTRIES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
      <label>Posted<select value={f.days} onChange={e => save({ days: +e.target.value })}>{[[1, "Since yesterday"], [3, "In the last 3 days"], [7, "In the last week"], [15, "In the last 15 days"], [30, "In the last month"]].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
      <label>My experience<select value={Math.round(f.years)} onChange={e => save({ years: +e.target.value })}>{Array.from({ length: 41 }, (_, i) => <option key={i} value={i}>{i === 0 ? "Fresher" : i === 1 ? "1 year" : `${i} years`}</option>)}</select></label>
      <fieldset><legend>Look on</legend>{PORTALS.map(n => { const off = PLACE[n] && !PLACE[n](f); return <label key={n} className="check"><input type="checkbox" checked={f.portals.includes(n) && !off} disabled={off} onChange={e => save({ portals: e.target.checked ? [...f.portals, n] : f.portals.filter(x => x !== n) })} />{n}{off && " (India only)"}</label>; })}</fieldset>
      <fieldset><label className="check"><input type="checkbox" checked={f.remote} onChange={e => save({ remote: e.target.checked })} />Work from home only</label>
        <label className="check"><input type="checkbox" checked={p!.daily} onChange={async e => { try { putPerson(await api("person/" + p!.id, "PATCH", { daily: e.target.checked })); } catch (x) { say((x as Error).message); } }} />Search for me every morning</label></fieldset>
      <button type="button" className="btn done" onClick={() => setMore(false)}>Done</button>
    </div>
  </form>;
}

/** The search as it runs, one line for each job site. */
function Progress({ any }: { any: boolean }) {
  const { p, hunting, log, huntError } = useHunt(), sites = [...new Set(log.filter(l => l.what.includes(": ")).map(l => l.what.split(": ")[0]))], fit = log.find(l => !l.what.includes(": "));
  if (!hunting) return <div className="calm">
    {huntError ? <p className="err" role="alert">{huntError}</p> : any ? <p>Choose a job from the list to see more about it.</p> : <><h2>No jobs yet</h2><p>Check the job and the place above, then press Search. We compare each job with {p!.name}’s resume and put the best ones first.</p></>}
  </div>;
  return <div className="calm run" aria-live="polite">
    <h2>{fit ? "Checking which jobs fit you" : "Looking for jobs"}</h2><p>This takes about a minute. You can look around while it runs.</p>
    <ul>{sites.map(n => { const mine = log.filter(l => l.what.startsWith(n + ": ")), busy = !fit && mine.some(l => !l.done), got = mine.reduce((a, l) => a + (parseInt(l.result) || 0), 0), dead = mine.every(l => /not answer/.test(l.result)); return <li key={n} className={busy ? "busy" : "ok"}><i>{!busy && !dead && <Icon n="tick" />}</i><b>{n}</b><span>{busy ? "Looking" : dead ? "Not available now" : got ? `${got} jobs` : "Nothing new"}</span></li>; })}
      <li className={fit && !fit.done ? "busy" : fit ? "ok" : ""}><i>{fit?.done && <Icon n="tick" />}</i><b>Best matches first</b><span>{fit && !fit.done ? "Comparing" : ""}</span></li></ul>
  </div>;
}

const ROW = 88;
/** A list cut into pages of as many rows as fit. Opens on the page that holds the selected job. */
export function Rows<T extends { id: string }>({ list, id, row, tail }: { list: T[]; id?: string; row: (j: T) => ReactNode; tail?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), [per, setPer] = useState(0), [page, setPage] = useState(0), at = list.findIndex(j => j.id === id);
  useEffect(() => { const f = () => setPer(Math.max(1, Math.floor(box.current!.clientHeight / ROW))), r = new ResizeObserver(f); r.observe(box.current!); f(); return () => r.disconnect(); }, []);
  useEffect(() => { if (at >= 0 && per) setPage(Math.floor(at / per)); }, [at, per]);
  const n = Math.max(1, Math.ceil(list.length / (per || 1))), now = Math.min(page, n - 1), go = (p: number) => setPage(Math.max(0, Math.min(n - 1, p)));
  return <div className="pages" {...useTurn(by => go(now + by))}><div className="pagebox" ref={box}><ul className="cards">{per > 0 && list.slice(now * per, now * per + per).map(row)}</ul></div><Pager page={now} n={n} go={go} what="list">{tail}</Pager></div>;
}

export const Score = ({ n }: { n: number | null }) => n == null ? <span className="score none" title="Not compared with the resume yet"><b>–</b>match</span> : <span className={n >= 80 ? "score hi" : n >= 60 ? "score mid" : "score"} aria-label={`${n} percent match`}><b>{n}%{n >= 80 && <Ring />}</b>match</span>;

export function Row({ j, on, base, extra }: { j: Job; on: boolean; base: string; extra?: ReactNode }) {
  return <li><a href={`#${base}/${j.id}`} className={on ? "card on" : "card"} aria-current={on || undefined}>
    <Score n={j.score} />
    <span className="what"><b>{j.title}</b><span>{[j.company, j.location].filter(Boolean).join(", ")}</span>
      <span className="mute">{extra || <>{(j.status === "saved" || j.status === "ready") && <em>{LABEL[j.status]}</em>}{j.closed && <em className="due">Closed</em>}{[j.pay, posted(j)].filter(Boolean).join(" · ")}</>}</span></span>
  </a></li>;
}

function csv(list: Job[], name: string) {
  const safe = (v: unknown) => { const s = String(v ?? ""); return `"${(/^[=+\-@\t]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`; };
  const rows = [["Match", "Job", "Company", "Location", "Pay", "Experience", "Posted", "Closes", "Found on", "Status", "Applied on", "Why it fits", "What is missing", "Link"], ...list.map(j => [j.score, j.title, j.company, j.location, j.pay || "Not given", j.exp, j.posted, j.closes, j.portal, LABEL[j.status], j.applied_on, j.why, j.gap, j.apply_url || j.url])];
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + rows.map(r => r.map(safe).join(",")).join("\r\n")], { type: "text/csv" })); a.download = `${name} jobs.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function AddJob() {
  const { p, putJob, go, say } = useHunt(), [busy, setBusy] = useState(false);
  return <form className="job" onSubmit={async e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)); setBusy(true); try { const j = await api<Job>("job", "POST", { ...f, person: p!.id }); putJob(j); go("jobs/" + j.id); } catch (x) { say((x as Error).message); } setBusy(false); }}>
    <a className="back" href="#jobs"><Icon n="back" />All jobs</a>
    <Pages><h2>Add a job you found</h2><p>Saw a job on LinkedIn or somewhere else? Copy it here and we’ll get your application ready.</p>
    <div className="pair"><label>Job title<input name="title" required /></label><label>Company<input name="company" /></label></div>
    <label>Link to the job<input name="url" type="url" placeholder="https://" /></label><label>Job description<textarea name="description" rows={8} required minLength={100} placeholder="Copy all the text from the job page and paste it here" /></label></Pages>
    <div className="foot"><button className="btn" disabled={busy}>{busy ? "Adding" : "Add this job"}</button><button type="button" className="btn line" onClick={() => go("jobs")}>Cancel</button></div>
  </form>;
}

const SHOW = [["open", "All"], ["saved", "Saved"], ["ready", "Ready to apply"], ["hidden", "Hidden"]];
export function Jobs({ id }: { id?: string }) {
  const { s, p, hunting, missed, huntError } = useHunt(), [sort, setSort] = useState("match"), [show, setShow] = useState("open");
  const all = s.jobs.filter(j => j.person_id === p!.id && !SENT_TABS.includes(j.status)), [asking, setAsking] = useState(!all.length);
  const of = (k: string) => all.filter(j => k === "open" ? j.status !== "hidden" : j.status === k);
  const list = of(show).sort((a, b) => sort === "new" ? (b.posted || "").localeCompare(a.posted || "") : sort === "pay" ? b.pay_min - a.pay_min || (b.score ?? -1) - (a.score ?? -1) : (b.score ?? -1) - (a.score ?? -1));
  const add = id === "add", open = s.jobs.find(j => j.id === id), sel = open || (hunting || add ? undefined : list[0]), f = p!.prefs;
  // On a phone one part shows at a time: the search, the running search, the list or one job.
  const part = open || add ? "job" : hunting ? "run" : asking ? "ask" : "list";
  return <main className={`board on-${part}`}>
    <div className="band"><button className="recap" onClick={() => setAsking(true)}><Icon n="search" /><span>{f.roles.join(", ") || "Any job"}{f.cities.length > 0 && !f.remote && ` in ${f.cities.join(", ")}`}</span>Change</button><Search done={() => setAsking(false)} />{all.length > 0 && <button className="link seelist" onClick={() => setAsking(false)}>Back to my {all.length} jobs</button>}</div>
    <div className="cols">
      <section className="list" aria-label="Jobs">
        <div className="tools">
          <div className="chips" role="group" aria-label="Show">{SHOW.filter(([k]) => k === "open" || k === show || of(k).length > 0).map(([k, t]) => <button key={k} aria-pressed={show === k} onClick={() => setShow(k)}>{t} {of(k).length}</button>)}</div>
          <select aria-label="Order" value={sort} onChange={e => setSort(e.target.value)}><option value="match">Best match</option><option value="new">Newest</option><option value="pay">Highest pay</option></select>
        </div>
        {huntError && all.length > 0 && <p className="tip" role="alert">{huntError}</p>}
        {missed.length > 0 && !hunting && <p className="tip">{missed.join(" and ")} could not be reached this time, so we searched the other sites.</p>}
        {!list.length && <p className="empty">{all.length ? "No jobs here." : "Your jobs will show here."}</p>}
        <Rows key={sort + show} list={list} id={sel?.id} row={j => <Row key={j.id} j={j} on={j.id === sel?.id} base="jobs" />} tail={<span className="tail"><a href="#jobs/add">Add a job</a>{all.length > 0 && <button className="link" onClick={() => csv(list, p!.name)}>Download</button>}</span>} />
      </section>
      <section className="pane" aria-label="Selected job">{sel ? <JobPane key={sel.id} job={sel} back="jobs" /> : add ? <AddJob /> : <Progress any={all.length > 0} />}</section>
    </div>
  </main>;
}

export function Applications({ id }: { id?: string }) {
  const { s, p } = useHunt(), list = s.jobs.filter(j => j.person_id === p!.id && SENT_TABS.includes(j.status)).sort((a, b) => (b.applied_on || "").localeCompare(a.applied_on || "")), open = s.jobs.find(j => j.id === id), sel = open || list[0];
  if (!list.length && !open) return <main className="calm"><h2>Nothing sent yet</h2><p>When you apply for a job, it is kept here with the date, so you know when to follow up.</p><a className="btn" href="#jobs">Find jobs</a></main>;
  return <main className={`board on-${open ? "job" : "list"}`}>
    <div className="cols">
      <section className="list" aria-label="Applications"><div className="tools"><h1>Applied to {list.length} {list.length === 1 ? "job" : "jobs"}</h1></div>
        <Rows list={list} id={sel?.id} row={j => { const wait = j.applied_on ? days(j.applied_on) : 0; return <Row key={j.id} j={j} on={j.id === sel?.id} base="applications" extra={<>{j.status !== "applied" && <em>{LABEL[j.status]}</em>}{j.status === "applied" && wait >= 7 && <em className="due">Time to follow up</em>}{j.applied_on && `Applied ${date(j.applied_on)}`}</>} />; }} />
      </section>
      <section className="pane" aria-label="Selected application"><JobPane key={sel.id} job={sel} back="applications" /></section>
    </div>
  </main>;
}
