"use client";
import { useState, type DragEvent } from "react";
import type { Person } from "@/lib/types";
import { Pages } from "./pages";
import { Editor, Sheet } from "./sheet";
import { Icon } from "./marks";
import { api, date, useHunt } from "./store";

function Upload({ id, onDone }: { id?: string; onDone: (p: Person) => void }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [text, setText] = useState(""), [over, setOver] = useState(false);
  async function send(file?: File) {
    if (busy) return;
    const f = new FormData(); if (file) f.set("file", file); else f.set("text", text); if (id) f.set("id", id);
    setBusy(true); setErr("");
    try { onDone(await api<Person>("person", "POST", f)); } catch (e) { setErr((e as Error).message); setBusy(false); }
  }
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) send(f); };
  return <div>
    <label className={over ? "drop over" : "drop"} onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
      <Icon n="resume" /><b>{busy ? "Reading your resume" : "Choose your resume"}</b><span>{busy ? "This takes about a minute." : "Or drop the file here. PDF or Word, up to 4 MB."}</span>
      <input type="file" accept=".pdf,.docx,.txt,.md" disabled={busy} onChange={e => { const f = e.target.files?.[0]; if (f) send(f); e.target.value = ""; }} />
    </label>
    {err && <p className="err" role="alert">{err}</p>}
    <details><summary>No file? Paste the text instead</summary><textarea aria-label="Resume text" rows={6} value={text} onChange={e => setText(e.target.value)} /><button className="btn" disabled={busy || text.trim().length < 200} onClick={() => send()}>Use this text</button></details>
  </div>;
}

export function AddResume() {
  const { s, putPerson, pick, go, say, hunt } = useHunt(), more = s.people.length > 0;
  return <main className="screen"><Pages className="slim">
    <h1>{more ? "Add a resume for someone else" : "First, add your resume"}</h1>
    <p className="lead">{more ? "They get their own jobs and applications. You can switch between people at the top." : "We read it and find jobs that fit you. You can change anything later."}</p>
    {!s.can.ai && <p className="tip">{s.admin ? <>Before this works, <a href="#admin/keys">add a Gemini or Groq key</a>.</> : "This site isn’t ready yet. Please try again later."}</p>}
    <Upload onDone={x => { putPerson(x); pick(x.id); go("jobs"); if (x.prefs.roles.length) { say("Got your resume. Looking for jobs now."); hunt(x.id); } else say("Got your resume. Type the job you want, then press Search."); }} />
  </Pages></main>;
}

const LEVEL = { high: "Fix this first", medium: "Worth fixing", low: "Small thing" };
export function Resume() {
  const { s, p: person, putPerson, say, reload, go } = useHunt(), p = person!;
  const [edit, setEdit] = useState(false), [busy, setBusy] = useState(false), [replace, setReplace] = useState(false), [side, setSide] = useState("cv"), r = p.review;
  const act = async (f: () => Promise<void>) => { setBusy(true); try { await f(); } catch (e) { say((e as Error).message); } setBusy(false); };
  const save = (b: object) => api<Person>("person/" + p.id, "PATCH", b).then(putPerson);
  return <main className={`split show-${side}`}>
    <div className="seg" role="group" aria-label="View"><button aria-pressed={side === "cv"} onClick={() => setSide("cv")}>My resume</button><button aria-pressed={side === "tips"} onClick={() => setSide("tips")}>Make it better</button></div>
    <section>
      {edit ? <Editor cv={p.cv} onCancel={() => setEdit(false)} onSave={async cv => { try { await save({ cv }); setEdit(false); say("Resume saved."); } catch (e) { say((e as Error).message); } }} /> : <><Pages><Sheet cv={p.cv} /></Pages>
        <div className="foot"><button className="btn" onClick={() => setEdit(true)}>Edit</button><button className="btn line" onClick={() => { setReplace(true); setSide("tips"); }}>Upload a new one</button><span className="files">Download <a href={`/api/file?person=${p.id}&kind=pdf`}>PDF</a><a href={`/api/file?person=${p.id}&kind=docx`}>Word</a></span></div></>}
    </section>
    <aside><Pages key={String(replace)}>
      {replace ? <><h2>Upload a new resume</h2><Upload id={p.id} onDone={x => { putPerson(x); setReplace(false); setSide("cv"); say("Your new resume is saved."); }} /><button className="btn line" onClick={() => setReplace(false)}>Cancel</button></> : <>
      <h2>Make it better</h2>
      {r?.verdict && <p>{r.verdict}</p>}
      {!!r?.fixes.length && <ol className="fixes">{[...r.fixes].sort((a, b) => ["high", "medium", "low"].indexOf(a.level) - ["high", "medium", "low"].indexOf(b.level)).map((f, i) => <li key={i} className={f.level}><small>{LEVEL[f.level]}</small><b>{f.problem}</b><span>{f.fix}</span></li>)}</ol>}
      {!!r?.strengths.length && <><h3>Already good</h3><ul className="good">{r.strengths.map((x, i) => <li key={i}><Icon n="tick" />{x}</li>)}</ul></>}
      <button className="btn line" disabled={busy} onClick={() => act(async () => putPerson(await api<Person>("person/" + p.id, "POST", {})))}>{busy ? "Checking" : "Check my resume again"}</button>
      {p.confirmed.length > 0 && <><h3>Skills you told us about</h3><ul className="facts">{p.confirmed.map(x => <li key={x}>{x}<button aria-label={`Remove ${x}`} onClick={() => act(() => save({ confirmed: p.confirmed.filter(y => y !== x) }))}>×</button></li>)}</ul></>}
      <h3>{s.people.length > 1 ? "People" : "Looking for someone else too?"}</h3>
      <p className="stack">
        <a href="#resume/new">Add a resume for someone else</a>
        <button className="link" onClick={() => { const n = window.prompt("Name for this resume", p.name); if (n) act(() => save({ name: n })); }}>Rename “{p.name}”</button>
        <button className="link danger" onClick={() => { if (window.confirm(`Delete ${p.name}’s resume, jobs and applications? This can’t be undone.`)) act(async () => { await api("person/" + p.id, "DELETE"); await reload(); go("jobs"); }); }}>Delete this resume and its jobs</button>
      </p><p className="mute">Last changed {date(p.updated_at)}</p></>}
    </Pages></aside>
  </main>;
}
