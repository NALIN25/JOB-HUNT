"use client";
import { useState, type DragEvent } from "react";
import type { Person } from "@/lib/types";
import { Pages } from "./pages";
import { Editor, Sheet } from "./sheet";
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
      <b>{busy ? "Reading the resume. This takes up to a minute." : "Choose a resume or drop it here"}</b><span>PDF, Word or text, up to 4 MB</span>
      <input type="file" accept=".pdf,.docx,.txt,.md" disabled={busy} onChange={e => { const f = e.target.files?.[0]; if (f) send(f); e.target.value = ""; }} />
    </label>
    {err && <p className="err" role="alert">{err} {/key/i.test(err) && <a href="#settings">Open Settings</a>}</p>}
    <details><summary>Paste the text instead</summary><textarea aria-label="Resume text" rows={6} value={text} onChange={e => setText(e.target.value)} /><button className="btn" disabled={busy || text.trim().length < 200} onClick={() => send()}>Read this text</button></details>
  </div>;
}

export function AddResume() {
  const { s, putPerson, pick, go, say } = useHunt(), ai = s.keys.some(k => k.kind !== "firecrawl" && (k.own || k.shared));
  return <main className="screen"><Pages className="slim">
    <h1>{s.people.length ? "Whose resume is this?" : "Start with a resume"}</h1>
    <p className="lead">{s.people.length ? "Each person gets their own search, job list and applications." : "The search, the scores and every tailored version come from it."}</p>
    {!ai && <p className="note">First add a Gemini or Grok key, which does the reading and writing. <a href="#settings">Add a key in Settings</a></p>}
    <Upload onDone={p => { putPerson(p); pick(p.id); go("resume"); say("Resume added. Check it reads correctly, then search for jobs."); }} />
  </Pages></main>;
}

export function Resume() {
  const { p: person, putPerson, say, reload, go } = useHunt(), p = person!;
  const [edit, setEdit] = useState(false), [busy, setBusy] = useState(false), [replace, setReplace] = useState(false), [side, setSide] = useState("cv"), r = p.review;
  const act = async (f: () => Promise<void>) => { setBusy(true); try { await f(); } catch (e) { say((e as Error).message); } setBusy(false); };
  const save = (b: object) => api<Person>("person/" + p.id, "PATCH", b).then(putPerson);
  return <main className={`split show-${side}`}>
    <div className="phonebar seg" role="group" aria-label="View"><button aria-pressed={side === "cv"} onClick={() => setSide("cv")}>Resume</button><button aria-pressed={side === "tips"} onClick={() => setSide("tips")}>What to fix</button></div>
    <section>
      <div className="row between"><h1>{p.name}</h1>{!edit && <div className="row"><button className="btn line" onClick={() => setEdit(true)}>Edit</button><a className="btn line" href={`/api/file?person=${p.id}&kind=pdf`}>PDF</a><a className="btn line" href={`/api/file?person=${p.id}&kind=docx`}>Word</a></div>}</div>
            {edit ? <Editor cv={p.cv} onCancel={() => setEdit(false)} onSave={async cv => { try { await save({ cv }); setEdit(false); say("Resume saved."); } catch (e) { say((e as Error).message); } }} /> : <Pages><Sheet cv={p.cv} /></Pages>}
    </section>
    <aside><Pages>
      <h2>How it will do with hiring software</h2>
      {r?.verdict && <p>{r.verdict}</p>}
      {!!r?.fixes.length && <ol className="fixes">{[...r.fixes].sort((a, b) => ["high", "medium", "low"].indexOf(a.level) - ["high", "medium", "low"].indexOf(b.level)).map((f, i) => <li key={i} className={f.level}><b>{f.problem}</b><span>{f.fix}</span></li>)}</ol>}
      {!!r?.strengths.length && <><h3>Working well</h3><ul>{r.strengths.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
      <button className="btn line" disabled={busy} onClick={() => act(async () => putPerson(await api<Person>("person/" + p.id, "POST", {})))}>{busy ? "Checking" : "Check again after edits"}</button>
      {p.confirmed.length > 0 && <><h3>Facts you confirmed</h3><ul className="facts">{p.confirmed.map(x => <li key={x}>{x} <button className="link" onClick={() => act(() => save({ confirmed: p.confirmed.filter(y => y !== x) }))}>Remove</button></li>)}</ul></>}
      <h3>This resume</h3>
      <p className="mute">{p.file_name}, updated {date(p.updated_at)}</p>
      <p className="stack">
        <button className="link" onClick={() => setReplace(!replace)}>Replace it with a newer file</button>
        <button className="link" onClick={() => { const n = window.prompt("Name for this resume", p.name); if (n) act(() => save({ name: n })); }}>Rename</button>
        <button className="link danger" onClick={() => { if (window.confirm(`Delete ${p.name}’s resume, jobs and applications? This can’t be undone.`)) act(async () => { await api("person/" + p.id, "DELETE"); await reload(); go("jobs"); }); }}>Delete with all its jobs</button>
      </p>
      {replace && <Upload id={p.id} onDone={x => { putPerson(x); setReplace(false); say("Resume replaced."); }} />}
    </Pages></aside>
  </main>;
}
