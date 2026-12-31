"use client";
import { useCallback, useEffect, useState } from "react";
import type { Act, Admin, Day, KeyInfo, Member, MemberMore } from "@/lib/types";
import { Rows } from "./jobs";
import { Pages } from "./pages";
import { api, date, useHunt } from "./store";

const count = (n: number, a: string, b = a + "s") => `${n} ${n === 1 ? a : b}`;
const local = (t: string) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
/** "10 min ago", "3 h ago", then the date. */
const ago = (t: string) => { const m = Math.max(0, Math.round((Date.now() - +new Date(t)) / 6e4)); return m < 2 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : date(local(t)); };
const DID: Record<string, string> = { resume: "Added a resume", search: "Searched", add: "Added a job", tailor: "Tailored a resume", email: "Emailed an application", status: "Changed a status" };
const INFO: Record<KeyInfo["kind"], { name: string; use: string; url: string }> = {
  gemini: { name: "Google Gemini", use: "Reads, scores and rewrites", url: "https://aistudio.google.com/apikey" },
  groq: { name: "Groq", use: "Reads, scores and rewrites", url: "https://console.groq.com/keys" },
  firecrawl: { name: "Firecrawl", use: "Searches Naukri, Indeed and Workable, and finds recruiters", url: "https://www.firecrawl.dev/app/api-keys" },
};

function Key({ k, after }: { k: KeyInfo; after: () => Promise<void> }) {
  const { say } = useHunt(), i = INFO[k.kind], [v, setV] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [open, setOpen] = useState(!k.saved && !k.env), [models, setModels] = useState<string[]>([]);
  const act = async (f: () => Promise<void>) => { setBusy(true); setErr(""); try { await f(); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  return <li className="key">
    <div><b>{i.name}</b><span>{i.use}</span></div>
    <div>
      <p>{k.saved ? `Key ending ${k.hint}` : k.env ? "Set in the hosting settings" : "No key yet"}</p>
      {k.saved && k.kind !== "firecrawl" && <label className="inline">Model <select value={k.model} disabled={busy} onFocus={() => { if (!models.length) api<{ models: string[] }>("admin?kind=" + k.kind).then(r => setModels(r.models), e => setErr(e.message)); }} onChange={e => { const model = e.target.value; act(async () => { await api("admin", "PUT", { kind: k.kind, model }); await after(); }); }}>{[...new Set([k.model, ...models])].map(m => <option key={m}>{m}</option>)}</select></label>}
      {open ? <form className="row" onSubmit={e => { e.preventDefault(); act(async () => { await api("admin", "PUT", { kind: k.kind, value: v.trim() }); setV(""); setOpen(false); await after(); say(`${i.name} key saved for everyone.`); }); }}>
        <input aria-label={`${i.name} API key`} type="password" autoComplete="off" placeholder="Paste the API key" value={v} onChange={e => setV(e.target.value)} /><button className="btn" disabled={busy || !v}>{busy ? "Checking" : "Save"}</button>
      </form> : <button className="link" onClick={() => setOpen(true)}>Change key</button>}
      {open && <a href={i.url} target="_blank" rel="noreferrer">Get a key from {i.name}</a>}
      {k.saved && <button className="link danger" disabled={busy} onClick={() => { if (window.confirm(`Remove the ${i.name} key? It stops working for everyone.`)) act(async () => { await api("admin?kind=" + k.kind, "DELETE"); await after(); }); }}>Remove</button>}
      {err && <p className="err" role="alert">{err}</p>}
    </div>
  </li>;
}

function Keys({ a, load }: { a: Admin; load: () => Promise<void> }) {
  const { say } = useHunt(), put = async (b: object, done: string) => { try { await api("admin", "PUT", b); await load(); say(done); } catch (e) { say((e as Error).message); } };
  return <Pages two className="settings">
    <section>
      <h2>Keys for everyone</h2>
      <p className="mute">Add each key once. Everyone who signs up uses it and nobody else can see it. You pay for that use.</p>
      <ul className="rows">{a.keys.map(k => <Key key={k.kind + k.hint} k={k} after={load} />)}</ul>
    </section>
    <section>
      <fieldset className="pickone"><legend>AI to use first</legend>{(["gemini", "groq"] as const).map(k => <label key={k}><input type="radio" name="first" checked={a.firstAi === k} onChange={() => put({ firstAi: k }, `${INFO[k].name} is used first.`)} />{INFO[k].name}</label>)}<small>If one doesn’t answer, the other takes over when it has a key. Groq’s free plan is too small for long resumes, so Gemini is the safer first choice there.</small></fieldset>
    </section>
    <section className="keep">
      <h2>Daily limit for each person</h2>
      <p className="mute">Reading a resume or tailoring one job is one AI request. A search uses one or more to score what it finds. You have no limit yourself.</p>
      <form className="limits" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); put({ limits: { ai: +f.get("ai")!, hunts: +f.get("hunts")! } }, "Limits saved."); }}>
        <label>AI requests<input name="ai" type="number" min={0} max={1000} required defaultValue={a.limits.ai} /></label><label>Job searches<input name="hunts" type="number" min={0} max={1000} required defaultValue={a.limits.hunts} /></label><button className="btn">Save limits</button>
      </form>
    </section>
  </Pages>;
}

function Chart({ days }: { days: Day[] }) {
  const [at, setAt] = useState<number>(), top = Math.max(4, ...days.map(d => d.n)), d = days[at ?? days.length - 1];
  return <figure className="chart">
    <figcaption><b>{at == null ? "Today" : date(d.day)}</b> {count(d.n, "action")} by {count(d.people, "person", "people")}: {count(d.searches, "search", "searches")}, {count(d.tailored, "resume")} tailored, {count(d.emails, "email")} sent</figcaption>
    <ul onMouseLeave={() => setAt(undefined)}>{days.map((x, i) => <li key={x.day} tabIndex={0} aria-label={`${date(x.day)}: ${count(x.n, "action")} by ${count(x.people, "person", "people")}`} onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(undefined)} onClick={() => setAt(i)}><i style={{ height: `${x.n / top * 100}%` }} /></li>)}</ul>
    <p className="mute"><span>{date(days[0].day)}</span><span>{date(days[days.length - 1].day)}</span></p>
  </figure>;
}

const Log = ({ acts, who }: { acts: (Act & { user_id?: string; name?: string })[]; who?: boolean }) => <ul className="acts-log">{acts.map((x, i) => <li key={i}><span>{who && <><a href={"#admin/" + x.user_id}>{x.name || "No name"}</a>{" "}</>}{who ? (DID[x.kind] || x.kind).replace(/^./, c => c.toLowerCase()) : <b>{DID[x.kind] || x.kind}</b>}{x.detail && <>: {x.detail}</>}</span><time dateTime={x.at}>{ago(x.at)}</time></li>)}</ul>;

function Overview({ a }: { a: Admin }) {
  const m = a.members, week = Date.now() - 7 * 864e5, sum = (f: (x: Member) => number) => m.reduce((n, x) => n + f(x), 0), did = (f: (x: Member) => boolean) => m.filter(f).length;
  const steps: [string, number][] = [["Signed up", m.length], ["Added a resume", did(x => x.resumes > 0)], ["Got jobs", did(x => x.jobs > 0)], ["Tailored a resume", did(x => x.tailored > 0)], ["Applied", did(x => x.applied > 0)]];
  return <Pages two className="settings">
    <section>
      <h2>{count(m.length, "person has", "people have")} signed up</h2>
      <p>{did(x => +new Date(x.joined) > week)} joined and {did(x => +new Date(x.seen) > week)} used the site in the last 7 days.</p>
      <ul className="steps">{steps.map(([t, n]) => <li key={t}><span>{t}</span><i><i style={{ width: `${m.length ? n / m.length * 100 : 0}%` }} /></i><b>{n}</b></li>)}</ul>
    </section>
    <section className="keep">
      <h2>Last 14 days</h2>
      <Chart days={a.days} />
    </section>
    <section className="keep">
      <h2>Totals</h2>
      <dl className="totals">{([["Resumes", sum(x => x.resumes)], ["Jobs found", sum(x => x.jobs)], ["Resumes tailored", sum(x => x.tailored)], ["Applications", sum(x => x.applied)], ["Emails sent", sum(x => x.emails)], ["AI requests today", a.today.ai], ["Searches today", a.today.hunts]] as [string, number][]).map(([t, n]) => <div key={t}><dt>{t}</dt><dd>{n.toLocaleString("en-IN")}</dd></div>)}</dl>
    </section>
    <h2>What people did last</h2>
    {a.recent.length ? <Log acts={a.recent} who /> : <p className="mute">Nothing yet. Searches, tailored resumes and applications show here as they happen.</p>}
  </Pages>;
}

function One({ m, me }: { m: Member; me: boolean }) {
  const [d, setD] = useState<MemberMore>(), [err, setErr] = useState("");
  useEffect(() => { api<MemberMore>("admin?user=" + encodeURIComponent(m.id)).then(setD, e => setErr(e.message)); }, [m.id]);
  return <div className="job"><Pages>
    <a className="back" href="#admin/people">Back to the list</a>
    <h2>{m.name || "No name"}{me && " (you)"}</h2>
    <p><a href={"mailto:" + m.email}>{m.email}</a><br /><span className="mute">Joined {date(local(m.joined))} with {m.google ? "Google" : "a password"}. Last here {ago(m.seen)}.</span></p>
    <dl className="totals">{([["Searches", m.searches], ["Jobs found", m.jobs], ["Tailored", m.tailored], ["Applied", m.applied], ["Emails sent", m.emails], ["AI requests", m.ai]] as [string, number][]).map(([t, n]) => <div key={t}><dt>{t}</dt><dd>{n}</dd></div>)}</dl>
    {err ? <p className="err">{err}</p> : !d ? <p>Loading</p> : <>
      <h3>Resumes</h3>
      {d.resumes.length ? <ul className="rows">{d.resumes.map((r, i) => <li key={i}><b>{r.name}</b><span>{r.roles.join(", ") || "No job titles yet"}{r.cities.length > 0 && ` in ${r.cities.join(", ")}`}</span></li>)}</ul> : <p className="mute">None added.</p>}
      <h3>What they did</h3>
      {d.acts.length ? <Log acts={d.acts} /> : <p className="mute">Nothing recorded yet.</p>}
    </>}
  </Pages></div>;
}

function csv(list: Member[]) {
  const safe = (v: unknown) => { const s = String(v ?? ""); return `"${(/^[=+\-@\t]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`; };
  const rows = [["Name", "Email", "Joined", "Last here", "Resumes", "Searches", "Jobs found", "Tailored", "Applied", "Emails sent", "AI requests"], ...list.map(m => [m.name, m.email, local(m.joined), local(m.seen), m.resumes, m.searches, m.jobs, m.tailored, m.applied, m.emails, m.ai])];
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + rows.map(r => r.map(safe).join(",")).join("\r\n")], { type: "text/csv" })); a.download = "people.csv"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function People({ a, id }: { a: Admin; id?: string }) {
  const [text, setText] = useState(""), sel = a.members.find(m => m.id === id), words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const list = a.members.filter(m => words.every(w => `${m.name} ${m.email}`.toLowerCase().includes(w)));
  return <div className="cols">
    <section className="list" aria-label="People">
      <div className="tools"><input type="search" aria-label="Find a person" placeholder={`Find among ${count(a.members.length, "person", "people")}`} value={text} onChange={e => setText(e.target.value)} /></div>
      {!list.length && <p className="empty">Nobody matches.</p>}
      <Rows key={text} list={list} id={id} row={m => <li key={m.id}><a href={"#admin/" + m.id} className={m.id === id ? "ad-row solo on" : "ad-row solo"} aria-current={m.id === id || undefined}><span className="what"><b>{m.name || "No name"}</b><span>{m.email}</span><span className="mute">{ago(m.seen)} · {count(m.jobs, "job")} · {m.tailored} tailored · {m.applied} applied</span></span></a></li>} tail={<span className="tail"><button className="link" onClick={() => csv(list)}>Download list</button></span>} />
    </section>
    <section className="pane" aria-label="Selected person">{sel ? <One key={sel.id} m={sel} me={sel.id === a.me} /> : <p className="empty">Pick a person to see their resumes and what they did.</p>}</section>
  </div>;
}

const VIEWS = [["", "Overview"], ["people", "People"], ["keys", "Keys and limits"]];
export function AdminPage({ at = "" }: { at?: string }) {
  const { reload } = useHunt(), [a, setA] = useState<Admin>(), [err, setErr] = useState("");
  const load = useCallback(async () => { try { setA(await api<Admin>("admin?tz=" + encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"))); } catch (e) { setErr((e as Error).message); } }, []);
  useEffect(() => { load(); }, [load, at === "keys"]);
  const view = VIEWS.some(v => v[0] === at) ? at : "people", id = view === at ? undefined : at;
  return <main className={`board admin on-${id ? "job" : "list"}`}>
    <nav className="tabs" aria-label="Admin">{VIEWS.map(([k, t]) => <a key={k} href={k ? "#admin/" + k : "#admin"} aria-current={view === k ? "page" : undefined}>{t}</a>)}</nav>
    {!a ? <p className="empty">{err || "Loading"}</p> : view === "people" ? <People a={a} id={id} /> : <div className="screen">{view === "keys" ? <Keys a={a} load={async () => { await load(); await reload(); }} /> : <Overview a={a} />}</div>}
  </main>;
}
