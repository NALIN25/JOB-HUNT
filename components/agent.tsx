"use client";
import { useEffect, useState } from "react";
import type { Notice, Person, Rules } from "@/lib/types";
import { Rows } from "./jobs";
import { Icon } from "./marks";
import { Pages } from "./pages";
import { api, useHunt } from "./store";

const MARK = { found: "search", ready: "resume", sent: "sent", problem: "hide" } as const;
const when = (t: string) => { const d = new Date(t), m = (Date.now() - +d) / 6e4; return m < 60 ? `${Math.max(1, Math.round(m))} min ago` : d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }); };
const bytes = (k: string) => Uint8Array.from(atob(k.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));

export async function stopAlerts() {
  const sub = await (await navigator.serviceWorker?.getRegistration("/sw.js"))?.pushManager?.getSubscription();
  if (sub) { await api("me", "DELETE", { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); }
}
/** Alerts from the browser itself, which arrive even when the site is closed. */
function Alerts() {
  const { s, say } = useHunt(), [on, setOn] = useState<boolean | null>(null), [busy, setBusy] = useState(false);
  useEffect(() => { if ("serviceWorker" in navigator && "PushManager" in window && "Notification" in window) navigator.serviceWorker.getRegistration("/sw.js").then(async r => setOn(!!(await r?.pushManager.getSubscription()) && Notification.permission === "granted"), () => setOn(false)); }, []);
  if (on === null || !s.pushKey) return <p className="mute">New jobs show here and on Home. To get alerts on an iPhone, add this site to your Home Screen first and open it from there.</p>;
  const flip = async () => {
    setBusy(true);
    try {
      if (on) { await stopAlerts(); setOn(false); }
      else if (await Notification.requestPermission() !== "granted") say("Your browser is blocking alerts. Allow notifications for this site, then try again.");
      else {
        await navigator.serviceWorker.register("/sw.js"); const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(s.pushKey) });
        await api("me", "POST", sub.toJSON()); setOn(true); say("Alerts are on for this device.");
      }
    } catch (e) { console.error(e); say("Alerts could not be switched on in this browser."); }
    setBusy(false);
  };
  return <div className="row"><button className={on ? "btn line" : "btn"} disabled={busy} onClick={flip}><Icon n="bell" />{on ? "Turn off alerts here" : "Alert me on this device"}</button></div>;
}

export function Agent() {
  const { s, p, putPerson, say, hunt, hunting, seen } = useHunt(), r = { min: 80, perDay: 5, send: "ask", mailbox: "", ...(p!.rules as Partial<Rules>) } as Rules, [ask, setAsk] = useState(false), [box, setBox] = useState(r.mailbox || s.mailboxes[0]?.id || "");
  const mine = s.notices.filter(n => n.person_id === p!.id), from = s.mailboxes.find(m => m.id === r.mailbox);
  useEffect(() => { const t = setTimeout(seen, 2500); return () => clearTimeout(t); }, [seen]);
  const save = async (b: object) => { try { putPerson(await api<Person>("person/" + p!.id, "PATCH", b)); return true; } catch (e) { say((e as Error).message); return false; } };
  const on = p!.daily, link = (n: Notice) => n.job_id && s.jobs.some(j => j.id === n.job_id) ? (n.kind === "sent" ? "#applications/" : "#jobs/") + n.job_id : undefined;
  return <main className="board agent"><div className="cols">
    <section className="rules" aria-label="What the agent may do">
      <Pages>
        <div className={on ? "power on" : "power"}><div><h2>{on ? "Your agent is on" : "Your agent is off"}</h2><p>{on ? `Every morning it looks for new jobs for ${p!.name}.` : "Switch it on and it looks for jobs every morning, even when you’re away."}</p></div>
          <button role="switch" aria-checked={on} aria-label="Agent" className="switch" onClick={async () => { if (await save({ daily: !on }) && !on && p!.prefs.roles.length) { say("Your agent is on. It is starting its first round."); hunt(p!.id, true); } }}><i /></button></div>
        <h3>Which jobs should it get ready?</h3>
        <div className="pair"><label>Match of at least<select value={r.min} onChange={e => save({ rules: { min: +e.target.value } })}>{[...new Set([65, 70, 75, 80, 85, 90, r.min])].sort().map(v => <option key={v} value={v}>{v}%</option>)}</select></label>
          <label>At most<select value={r.perDay} onChange={e => save({ rules: { perDay: +e.target.value } })}>{[...new Set([1, 3, 5, 10, 20, r.perDay])].sort((a, b) => a - b).map(v => <option key={v} value={v}>{v} {v === 1 ? "job" : "jobs"} a day</option>)}</select></label></div>
        <fieldset className="how-send"><legend>When a job is ready</legend>
          <label className="check"><input type="radio" name="send" checked={r.send === "ask" && !ask} onChange={() => { setAsk(false); if (r.send !== "ask") save({ rules: { send: "ask" } }); }} /><span><b>Ask me first</b>I check it and press Send.</span></label>
          <label className="check"><input type="radio" name="send" checked={r.send === "auto" || ask} disabled={!s.mailboxes.length} onChange={() => setAsk(true)} /><span><b>Apply for me by email</b>{from && r.send === "auto" ? `Sends from ${from.email} without asking.` : "Sends without asking, when the job gives an email address."}</span></label>
          {!s.mailboxes.length && <p className="mute">To use this, <a href="#settings">connect your Gmail</a> first.</p>}
        </fieldset>
        {ask && r.send !== "auto" && <div className="tip"><p><b>Let it send in your name?</b> It will email your resume and a short letter to companies, up to {r.perDay} a day. A sent email can’t be taken back. It holds back any resume with a number that isn’t in yours, and writes to the same address only once a month.</p>
          <label>Send from<select value={box} onChange={e => setBox(e.target.value)}>{s.mailboxes.map(m => <option key={m.id} value={m.id}>{m.email}</option>)}</select></label>
          <div className="row"><button className="btn" onClick={async () => { if (await save({ rules: { send: "auto", mailbox: box } })) { setAsk(false); say("Your agent can now apply by email."); } }}>Yes, apply for me</button><button className="btn line" onClick={() => setAsk(false)}>No</button></div></div>}
        <p className="mute">LinkedIn, Naukri, Indeed and most company sites don’t let any app apply for you. For those, it writes your resume and answers, and you press Apply on their site.</p>
        <h3>Tell me about new jobs</h3><Alerts />
      </Pages>
      <div className="foot"><button className="btn" disabled={!on || hunting || !p!.prefs.roles.length} onClick={() => hunt(p!.id, true)}>{hunting ? "Working" : "Run it now"}</button>{!p!.prefs.roles.length && <a href="#jobs">Choose a job title first</a>}</div>
    </section>
    <section className="list did" aria-label="What it did"><div className="tools"><h2>What it did</h2></div>
      {!mine.length && <p className="empty">{hunting ? "Working on the first round now." : "New matches, prepared applications and sent emails will be listed here."}</p>}
      <Rows list={mine} row={n => { const h = link(n), body = <><i className={n.kind}><Icon n={MARK[n.kind]} /></i><span className="what"><b title={n.text}>{n.text}</b><span className="mute">{!n.seen && <em className="due">New</em>}{when(n.at)}</span></span></>; return <li key={n.id}>{h ? <a className="card" href={h}>{body}</a> : <span className="card">{body}</span>}</li>; }} />
    </section>
  </div></main>;
}
