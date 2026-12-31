"use client";
import { useEffect, useState, type ReactNode } from "react";
import { covered, cvText } from "@/lib/cv";
import type { Job, Pack } from "@/lib/types";
import { Score } from "./jobs";
import { Pages } from "./pages";
import { Editor, Sheet } from "./sheet";
import { api, date, LABEL, posted, SENT_TABS, useHunt } from "./store";

const copy = (t: string, say: (s: string) => void) => navigator.clipboard.writeText(t).then(() => say("Copied."), () => say("Copying was blocked. Select the text and copy it."));
const site = (j: Job) => { try { const h = new URL(j.apply_url || j.url).hostname.replace(/^www\./, ""); return /indeed|naukri|workable|himalayas|workday|greenhouse|lever|ashby|smartrecruiters|icims|oraclecloud|successfactors|taleo|bamboohr|zoho|linkedin|darwinbox|keka/.test(h) ? "" : h.replace(/^(careers?|jobs?)\./, ""); } catch { return ""; } };

export function JobPane({ job, back }: { job: Job; back: string }) {
  const { s, p, putJob, putPerson, dropJob, say, go } = useHunt();
  const [full, setFull] = useState<Job | null>(null), [tab, setTab] = useState("fit"), [busy, setBusy] = useState(""), [err, setErr] = useState(""), [paste, setPaste] = useState("");
  useEffect(() => { let on = true; api<Job>("job/" + job.id).then(j => on && setFull(j), e => on && setErr(e.message)); return () => { on = false; }; }, [job.id]);
  const j = full ? { ...full, status: job.status } : job, k = j.pack;
  const put = (x: Job) => { setFull(x); putJob({ ...x, pack: null, description: "" }); };
  const act = async (name: string, f: () => Promise<void>) => { setBusy(name); setErr(""); try { await f(); } catch (e) { setErr((e as Error).message); } setBusy(""); };
  const patch = (b: object) => api<Job>("job/" + j.id, "PATCH", b).then(put);
  const tailor = (description?: string) => act("tailor", async () => { put(await api<Job>("job/" + j.id, "POST", { do: "tailor", description })); setPaste(""); if (!k) setTab("resume"); say("Ready to review."); });
  const link = /^https:/.test(j.apply_url || j.url) ? j.apply_url || j.url : "";
  const facts = [j.pay || "Pay not given", posted(j), j.closes && `Closes ${date(j.closes)}`, j.exp && j.exp.replace("Yrs", "years"), j.portal].filter(Boolean);
  const sent = s.sent.filter(x => x.job_id === j.id), tabs = k ? [["fit", "Match"], ["resume", "Resume"], ["email", "Email"], ["form", "Form"], ["jd", "Description"]] : [["fit", "Match"], ["jd", "Description"]];
  const why = j.why && <p className="why">{j.why}{j.gap && <> <span>Gap: {j.gap}</span></>}</p>;
  return <article className="job">
    <header><Score n={j.score} /><div><h2 title={j.title}>{j.title}</h2><p>{[j.company, j.location].filter(Boolean).join(", ")}</p><p className="mute">{facts.join(" · ")}{j.closed && <em className="due">Closed</em>}</p></div>
      <div className="acts"><a className="back" href={"#" + back}>Back to the list</a>{link && <a href={link} target="_blank" rel="noreferrer">Open the posting</a>}
        <select aria-label="Status" value={j.status} onChange={e => act("status", () => patch({ status: e.target.value }))}>{Object.entries(LABEL).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
        {j.status !== "hidden" && !SENT_TABS.includes(j.status) && <button className="link" onClick={() => act("status", async () => { await patch({ status: "hidden" }); go(back); })}>Not for me</button>}
        {j.status === "hidden" && <button className="link danger" onClick={() => act("status", async () => { await api("job/" + j.id, "DELETE"); dropJob(j.id); go(back); })}>Delete</button>}</div>
    </header>
    {full && <div className="tabs" role="tablist">{tabs.map(([v, t]) => <button key={v} role="tab" aria-selected={tab === v} onClick={() => setTab(v)}>{t}</button>)}</div>}
    {err && <p className="err" role="alert">{err}</p>}
    {full && !k && tab === "fit" && <Pages key="start">
      {why}
      <button className="btn big" disabled={!!busy || j.closed} onClick={() => tailor()}>{busy === "tailor" ? "Marking up the resume" : "Tailor the resume for this job"}</button>
      <p className="mute">{busy === "tailor" ? "This takes up to a minute." : "You get a marked-up resume, an email to the hiring team and answers for the portal’s form."}</p>
      {(err || !j.description) && <details open={!!err}><summary>Paste the job description yourself</summary><textarea aria-label="Job description" rows={6} value={paste} onChange={e => setPaste(e.target.value)} /><button className="btn" disabled={!!busy || paste.trim().length < 100} onClick={() => tailor(paste)}>Use this description</button></details>}
    </Pages>}
    {k && p && tab === "fit" && <Match key={"m" + k.cv.summary} k={k} why={why} busy={busy} again={() => tailor()} confirm={term => act("fact", async () => { putPerson(await api("person/" + p.id, "PATCH", { confirmed: [...p.confirmed, term] })); })} />}
    {k && p && tab === "resume" && <ResumeTab key={k.cv.summary} j={j} k={k} save={cv => patch({ pack: { cv } })} />}
    {k && tab === "email" && <Email j={j} k={k} put={put} log={sent.length > 0 && <div className="sentlog"><h4>Emails sent for this job</h4><ul>{sent.map(x => <li key={x.id}>{date(x.created_at)}, to {x.recipient} from {x.mailbox}{x.state === "failed" ? " (not sent)" : x.state !== "sent" ? " (not confirmed, check your Sent folder)" : ""}</li>)}</ul></div>} />}
    {k && tab === "form" && <Form j={j} k={k} put={put} applied={() => act("status", () => patch({ status: "applied" }))} link={link} />}
    {full && tab === "jd" && <Pages key="jd"><p className="jd">{j.description || "The full description is read when you tailor the resume."}</p></Pages>}
  </article>;
}

function Match({ k, why, busy, again, confirm }: { k: Pack; why: ReactNode; busy: string; again: () => void; confirm: (t: string) => void }) {
  const { p } = useHunt(), before = covered(k.keywords, cvText(p!.cv)), after = covered(k.keywords, cvText(k.cv)), missing = k.keywords.filter(x => !after.includes(x.term));
  return <Pages>
    {why}
    <p className="count">The tailored resume uses <b>{after.length} of {k.keywords.length}</b> terms from this job. Your own used {before.length}.</p>
    {missing.length > 0 && <div className="missing"><p>Not on the resume. Add only what is true:</p><ul>{missing.map(x => { const yes = p!.confirmed.includes(x.term); return <li key={x.term}><button aria-pressed={yes} disabled={yes || busy === "fact"} onClick={() => confirm(x.term)}>{x.term}{yes ? ", confirmed" : <span> I have this</span>}</button></li>; })}</ul>
      {missing.some(x => p!.confirmed.includes(x.term)) && <button className="btn" disabled={!!busy} onClick={again}>{busy === "tailor" ? "Marking up again" : "Tailor again with these"}</button>}</div>}
    <h4>What the job asks for</h4>
    <ul className="req">{k.requirements.map((r, i) => <li key={i} className={r.met}><b>{r.need}</b><span>{{ yes: "Yes", partly: "Partly", no: "No" }[r.met]}. {r.proof}</span></li>)}</ul>
    {k.tips.length > 0 && <><h4>What this employer looks for</h4><ul>{k.tips.map((t, i) => <li key={i}>{t}</li>)}</ul></>}
    <p className="mute">Written by {k.by}. <button className="link" disabled={!!busy} onClick={again}>{busy === "tailor" ? "Working on it" : "Tailor again"}</button></p>
  </Pages>;
}

function ResumeTab({ j, k, save }: { j: Job; k: Pack; save: (cv: Pack["cv"]) => Promise<void> }) {
  const { p, say } = useHunt(), [mode, setMode] = useState<"marks" | "clean" | "edit">("marks");
  return <>
    <div className="row between"><div className="seg" role="group" aria-label="Resume view">{([["marks", "Marked up"], ["clean", "Final copy"], ["edit", "Edit"]] as const).map(([v, t]) => <button key={v} aria-pressed={mode === v} onClick={() => setMode(v)}>{t}</button>)}</div><div className="row"><a className="btn line" href={`/api/file?job=${j.id}&kind=pdf`}>PDF</a><a className="btn line" href={`/api/file?job=${j.id}&kind=docx`}>Word</a></div></div>
    {k.flags.length > 0 && mode !== "edit" && <p className="note">Yellow lines have a number that isn’t on your own resume. Fix them in Edit, or <button className="link" onClick={() => save(k.cv).catch(e => say(e.message))}>confirm they are correct</button>. The email can’t be sent until you do.</p>}
    {mode === "edit" ? <Editor cv={k.cv} onCancel={() => setMode("marks")} onSave={async cv => { try { await save(cv); setMode("clean"); say("Saved for this job only."); } catch (e) { say((e as Error).message); } }} /> : <Pages key={mode}><Sheet cv={k.cv} was={mode === "marks" ? p!.cv : undefined} flags={k.flags} /></Pages>}
  </>;
}

function Email({ j, k, put, log }: { j: Job; k: Pack; put: (j: Job) => void; log: ReactNode }) {
  const { s, say, reload } = useHunt(), sent = s.sent.find(x => x.job_id === j.id && x.state === "sent");
  const [m, set] = useState({ to: k.to, subject: k.subject, body: k.body }), [box, setBox] = useState(() => { let l = ""; try { l = localStorage.getItem("mailbox") || ""; } catch { /* private window */ } return (s.mailboxes.find(x => x.id === l) || s.mailboxes[0])?.id || ""; }), [attach, setAttach] = useState("pdf"), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [dup, setDup] = useState(false), [domain, setDomain] = useState(site(j));
  const keep = () => api<Job>("job/" + j.id, "PATCH", { pack: m }).then(put, e => setErr(e.message));
  async function send(again = false) {
    setBusy(true); setErr(""); setDup(false);
    try {
      put(await api<Job>("mail/send", "POST", { ...m, job: j.id, mailbox: box, attach, again }));
      try { localStorage.setItem("mailbox", box); } catch { /* private window */ }
      say(`Sent to ${m.to}.`);
    } catch (e: any) { setErr(e.message); setDup(!!e.dup); }
    await reload(); setBusy(false);
  }
  const follow = () => { const n = k.cv.name; set({ to: sent?.recipient || m.to, subject: /^re:/i.test(k.subject) ? k.subject : `Following up: ${j.title}`, body: `Hello,\n\nI applied for the ${j.title} role${j.company ? ` at ${j.company}` : ""}${j.applied_on ? ` on ${date(j.applied_on)}` : ""} and wanted to check whether it is still open. I remain interested and can share anything else you need.\n\nMy resume is attached again for convenience.\n\nRegards,\n${[n, k.cv.phone, k.cv.email].filter(Boolean).join("\n")}` }); };
  return <><Pages className="mail">
    {j.applied_on && <p className="row"><button className="btn line" onClick={follow}>Write a follow-up</button></p>}
    <div className="pair"><label>To<input type="email" value={m.to} placeholder="hr@company.com" onChange={e => set({ ...m, to: e.target.value })} onBlur={keep} /></label><label>Subject<input value={m.subject} onChange={e => set({ ...m, subject: e.target.value })} onBlur={keep} /></label></div>
    {!m.to && <p className="mute">The job doesn’t list an email. Look on the company’s careers page, or ask one of its recruiters below. Addresses are never guessed.</p>}
    <textarea aria-label="Message" rows={6} value={m.body} onChange={e => set({ ...m, body: e.target.value })} onBlur={keep} />
    {!s.mailboxes.length && <p className="note">{s.googleOn ? <><a href="#settings">Connect a Gmail account</a> to send from here.</> : "Gmail sending is not switched on yet. Copy the email, or open it in your mail app and attach the resume."}</p>}
    <h4>Recruiters at {j.company || "this company"}</h4>
    {j.contacts?.length ? <ul className="rows">{j.contacts.map((c, i) => <li key={i}><b>{c.name}</b><span>{c.title}</span>{/^https:/.test(c.url) && <a href={c.url} target="_blank" rel="noreferrer">LinkedIn</a>}</li>)}</ul> : j.contacts && <p className="mute">Nobody was found for that website. Check the spelling.</p>}
    <form className="row" onSubmit={async e => { e.preventDefault(); setBusy(true); setErr(""); try { put(await api<Job>("job/" + j.id, "POST", { do: "people", domain })); } catch (x) { setErr((x as Error).message); } setBusy(false); }}><input aria-label="Company website" placeholder="company.com" value={domain} onChange={e => setDomain(e.target.value)} /><button className="btn line" disabled={busy || !domain}>Find recruiters</button></form>
    {log}
  </Pages>
    {err && <p className="err" role="alert">{err} {dup && <button className="link" onClick={() => send(true)}>Send again anyway</button>}</p>}
    <div className="row">{s.mailboxes.length > 0 && <button className="btn" disabled={busy || !m.to || !box} onClick={() => send()}>{busy ? "Sending" : "Send"}</button>}{s.mailboxes.length > 0 && <label className="inline">from <select aria-label="Send from" value={box} onChange={e => setBox(e.target.value)}>{s.mailboxes.map(x => <option key={x.id} value={x.id}>{x.email}{x.broken ? " (reconnect in Settings)" : ""}</option>)}</select></label>}{s.mailboxes.length > 0 && <label className="inline"><select aria-label="Attach" value={attach} onChange={e => setAttach(e.target.value)}><option value="pdf">with resume PDF</option><option value="docx">with resume in Word</option><option value="none">without resume</option></select></label>}<button className="btn line" onClick={() => copy(`${m.subject}\n\n${m.body}`, say)}>Copy</button><a className="btn line" href={`mailto:${encodeURIComponent(m.to)}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}`}>Open in mail app</a></div>
  </>;
}

function Form({ j, k, put, applied, link }: { j: Job; k: Pack; put: (j: Job) => void; applied: () => void; link: string }) {
  const { say } = useHunt(), [a, setA] = useState(k.answers), [cover, setCover] = useState(k.cover);
  const keep = () => api<Job>("job/" + j.id, "PATCH", { pack: { answers: a, cover } }).then(put, e => say(e.message));
  const C = ({ t, label }: { t: string; label: string }) => <button type="button" className="link" aria-label={`Copy ${label}`} onClick={() => copy(t, say)}>Copy</button>;
  return <Pages className="form">
    <p>Open the form, upload the tailored resume and paste these in. The last click on the portal is yours.</p>
    <div className="row">{link && <a className="btn" href={link} target="_blank" rel="noreferrer">Open the application form</a>}<a className="btn line" href={`/api/file?job=${j.id}&kind=pdf`}>Resume PDF</a>{!SENT_TABS.includes(j.status) && <button className="btn line" onClick={applied}>I’ve applied</button>}</div>
    <ul className="rows">{([["Name", k.cv.name], ["Email", k.cv.email], ["Phone", k.cv.phone], ["Location", k.cv.location], ...k.cv.links.map(l => ["Link", l])] as [string, string][]).filter(x => x[1]).map(([t, v]) => <li key={t + v}><b>{t}</b><span>{v}</span>{C({ t: v, label: t })}</li>)}</ul>
    {a.map((x, i) => <label key={i} className={/^Fill in:/.test(x.a) ? "todo" : ""}><span className="row between">{x.q}{C({ t: x.a, label: x.q })}</span><textarea rows={1} value={x.a} onChange={e => setA(a.map((y, n) => n === i ? { ...y, a: e.target.value } : y))} onBlur={keep} /></label>)}
    <label><span className="row between">Cover note{C({ t: cover, label: "cover note" })}</span><textarea rows={5} value={cover} onChange={e => setCover(e.target.value)} onBlur={keep} /></label>
  </Pages>;
}
