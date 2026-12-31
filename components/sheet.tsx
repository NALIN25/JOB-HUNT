"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { diffWords, pairLines } from "@/lib/cv";
import { Pages } from "./pages";
import type { Cv } from "@/lib/types";

/** Shows `now` with everything that differs from `was` marked in red pen. */
const Red = ({ was, now }: { was?: string; now: string }) => was === undefined || was === now ? <>{now}</> : <>{diffWords(was, now).map((p, i) => p.k === "same" ? <span key={i}>{p.t} </span> : p.k === "del" ? <span key={i}><del>{p.t}</del> </span> : <span key={i}><ins>{p.t}</ins> </span>)}</>;

function Bullets({ now, was, flags }: { now: string[]; was?: string[]; flags: string[] }) {
  const d = was ? pairLines(was, now) : { pairs: now.map(n => ({ now: n, was: n })), dropped: [] };
  return <ul>{d.pairs.map((b, i) => <li key={i} className={flags.includes(b.now) ? "flag" : undefined}><Red was={b.was} now={b.now} /></li>)}{d.dropped.map((b, i) => <li key={"d" + i}><del>{b}</del></li>)}</ul>;
}
/** With `play`, the corrections are made one after another, as if by hand. */
export function Sheet({ cv, was, flags = [], play, done }: { cv: Cv; was?: Cv; flags?: string[]; play?: boolean; done?: () => void }) {
  const box = useRef<HTMLElement>(null), end = useRef(done);
  useEffect(() => { end.current = done; });
  useLayoutEffect(() => {
    if (!play) return;
    const list = [...box.current!.querySelectorAll<HTMLElement>("del, ins")], gap = Math.min(380, 11_000 / Math.max(1, list.length));
    list.forEach((e, i) => e.style.setProperty("--d", `${500 + i * gap}ms`));
    const t = setTimeout(() => end.current?.(), matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1900 + list.length * gap);
    return () => clearTimeout(t);
  }, [play]);
  const low = (a: string[]) => new Set(a.map(x => x.toLowerCase())), old = was && low(was.skills), cur = low(cv.skills);
  return <article className={play ? "sheet play" : "sheet"} ref={box}>
    <h3>{cv.name}</h3>
    {(cv.headline || was?.headline) && <p className="hl"><Red was={was?.headline} now={cv.headline} /></p>}
    <p className="ct">{[cv.email, cv.phone, cv.location, ...cv.links].filter(Boolean).join("  |  ")}</p>
    {(cv.summary || was?.summary) && <><h4>Summary</h4><p className={flags.includes(cv.summary) ? "flag" : undefined}><Red was={was?.summary} now={cv.summary} /></p></>}
    {cv.skills.length > 0 && <><h4>Skills</h4><p>{cv.skills.map((k, i) => <span key={k + i}>{old && !old.has(k.toLowerCase()) ? <ins>{k}</ins> : k}{i < cv.skills.length - 1 ? ", " : " "}</span>)}{was?.skills.filter(k => !cur.has(k.toLowerCase())).map(k => <span key={"d" + k}><del>{k}</del> </span>)}</p></>}
    {cv.experience.length > 0 && <h4>Experience</h4>}
    {cv.experience.map((e, i) => <div key={i} className="exp"><p><b>{[e.title, e.company].filter(Boolean).join(", ")}</b><span>{[e.location, e.dates].filter(Boolean).join("  |  ")}</span></p><Bullets now={e.bullets} was={was?.experience[i] ? was.experience[i].bullets : undefined} flags={flags} /></div>)}
    {cv.projects.length > 0 && <><h4>Projects</h4>{cv.projects.map((p, i) => <p key={i} className={flags.includes(p.detail) ? "flag" : undefined}><b>{p.name}</b>{p.detail && ": "}<Red was={was?.projects[i]?.detail} now={p.detail} /></p>)}</>}
    {cv.education.length > 0 && <><h4>Education</h4>{cv.education.map((e, i) => <p key={i}><b>{[e.degree, e.school].filter(Boolean).join(", ")}</b> {[e.dates, e.detail].filter(Boolean).join("  |  ")}</p>)}</>}
    {cv.certifications.length > 0 && <><h4>Certifications</h4>{cv.certifications.map((x, i) => <p key={i}>{x}</p>)}</>}
  </article>;
}

const lines = (t: string) => t.split("\n").map(x => x.trim()).filter(Boolean);
export function Editor({ cv, onSave, onCancel }: { cv: Cv; onSave: (c: Cv) => Promise<void>; onCancel: () => void }) {
  const [c, set] = useState(cv), [busy, setBusy] = useState(false), [raw, setRaw] = useState<Record<string, string>>({});
  const txt = (k: string, v: string[], sep = "\n") => raw[k] ?? v.join(sep);
  const F = (k: "name" | "headline" | "email" | "phone" | "location", t: string) => <label key={k}>{t}<input value={c[k]} onChange={e => set({ ...c, [k]: e.target.value })} /></label>;
  const patch = <K extends "experience" | "projects" | "education">(k: K, i: number, v: Partial<Cv[K][number]>) => set({ ...c, [k]: c[k].map((x, n) => n === i ? { ...x, ...v } : x) });
  const cut = (k: "experience" | "projects" | "education", i: number) => { set({ ...c, [k]: (c[k] as unknown[]).filter((_, n) => n !== i) }); setRaw(r => Object.fromEntries(Object.entries(r).filter(([x]) => !x.startsWith("b")))); };
  return <form className="edit" onSubmit={async e => { e.preventDefault(); setBusy(true); await onSave(c); setBusy(false); }}>
    <Pages><div className="pair">{F("name", "Name")}{F("headline", "Headline")}{F("email", "Email")}{F("phone", "Phone")}{F("location", "Location")}<label>Links, one per line<textarea rows={2} value={txt("links", c.links)} onChange={e => { setRaw({ ...raw, links: e.target.value }); set({ ...c, links: lines(e.target.value) }); }} /></label></div>
    <label>Summary<textarea rows={4} value={c.summary} onChange={e => set({ ...c, summary: e.target.value })} /></label>
    <label>Skills, separated by commas<textarea rows={3} value={txt("skills", c.skills, ", ")} onChange={e => { setRaw({ ...raw, skills: e.target.value }); set({ ...c, skills: e.target.value.split(/[,\n]/).map(x => x.trim()).filter(Boolean) }); }} /></label>
    <h4>Experience</h4>
    {c.experience.map((x, i) => <fieldset key={i}><div className="pair"><label>Title<input value={x.title} onChange={e => patch("experience", i, { title: e.target.value })} /></label><label>Company<input value={x.company} onChange={e => patch("experience", i, { company: e.target.value })} /></label><label>Dates<input value={x.dates} onChange={e => patch("experience", i, { dates: e.target.value })} /></label><label>Location<input value={x.location} onChange={e => patch("experience", i, { location: e.target.value })} /></label></div>
      <label>What you did, one point per line<textarea rows={3} value={txt("b" + i, x.bullets)} onChange={e => { setRaw({ ...raw, ["b" + i]: e.target.value }); patch("experience", i, { bullets: lines(e.target.value) }); }} /></label><button type="button" className="link" onClick={() => cut("experience", i)}>Remove this job</button></fieldset>)}
    <button type="button" className="btn line" onClick={() => set({ ...c, experience: [...c.experience, { title: "", company: "", location: "", dates: "", bullets: [] }] })}>Add a job</button>
    <h4>Projects</h4>
    {c.projects.map((x, i) => <fieldset key={i}><label>Name<input value={x.name} onChange={e => patch("projects", i, { name: e.target.value })} /></label><label>Detail<textarea rows={3} value={x.detail} onChange={e => patch("projects", i, { detail: e.target.value })} /></label><button type="button" className="link" onClick={() => cut("projects", i)}>Remove this project</button></fieldset>)}
    <button type="button" className="btn line" onClick={() => set({ ...c, projects: [...c.projects, { name: "", detail: "" }] })}>Add a project</button>
    <h4>Education</h4>
    {c.education.map((x, i) => <fieldset key={i}><div className="pair">{(["degree", "school", "dates", "detail"] as const).map(k => <label key={k}>{{ degree: "Degree", school: "School", dates: "Dates", detail: "Grade or detail" }[k]}<input value={x[k]} onChange={e => patch("education", i, { [k]: e.target.value })} /></label>)}</div><button type="button" className="link" onClick={() => cut("education", i)}>Remove this entry</button></fieldset>)}
    <button type="button" className="btn line" onClick={() => set({ ...c, education: [...c.education, { degree: "", school: "", dates: "", detail: "" }] })}>Add education</button>
    <label>Certifications, one per line<textarea rows={3} value={txt("certs", c.certifications)} onChange={e => { setRaw({ ...raw, certs: e.target.value }); set({ ...c, certifications: lines(e.target.value) }); }} /></label>
    </Pages><div className="row stick"><button className="btn" disabled={busy}>{busy ? "Saving" : "Save"}</button><button type="button" className="btn line" onClick={onCancel}>Cancel</button></div>
  </form>;
}
