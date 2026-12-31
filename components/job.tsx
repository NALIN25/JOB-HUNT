"use client";
import { useEffect, useState, type ReactNode } from "react";
import { covered, cvText } from "@/lib/cv";
import { siteOf } from "@/lib/sites";
import type { Job, Pack } from "@/lib/types";
import { Score } from "./jobs";
import { Marking } from "./loading";
import { Icon } from "./marks";
import { Pages } from "./pages";
import { Editor, Sheet } from "./sheet";
import { api, date, LABEL, posted, SENT_TABS, useHunt } from "./store";

const copy = (t: string, say: (s: string) => void) => navigator.clipboard.writeText(t).then(() => say("Copied."), () => say("Copying was blocked. Select the text and copy it."));
const site = (j: Job) => { try { const h = new URL(j.apply_url || j.url).hostname.replace(/^www\./, ""); return /indeed|naukri|workable|himalayas|workday|greenhouse|lever|ashby|smartrecruiters|icims|oraclecloud|successfactors|taleo|bamboohr|zoho|linkedin|darwinbox|keka/.test(h) ? "" : h.replace(/^(careers?|jobs?)\./, ""); } catch { return ""; } };

const dot = (t: string) => t.replace(/[.\s]*$/, ".");
const STEPS = [["about", "The job"], ["resume", "Your resume"], ["apply", "Apply"]] as const;
type Step = (typeof STEPS)[number][0];
export function JobPane({ job, back }: { job: Job; back: string }) {
  const { s, p, putJob, putPerson, dropJob, say, go } = useHunt(), done = SENT_TABS.includes(job.status);
  const [full, setFull] = useState<Job | null>(null), [step, setStep] = useState<Step>(done && job.has_pack ? "apply" : "about"), [busy, setBusy] = useState(""), [err, setErr] = useState(""), [paste, setPaste] = useState(""), [play, setPlay] = useState(false);
  useEffect(() => { let on = true; api<Job>("job/" + job.id).then(j => on && setFull(j), e => on && setErr(e.message)); return () => { on = false; }; }, [job.id]);
  const j = full ? { ...full, status: job.status } : job, k = j.pack;
  const put = (x: Job) => { setFull(x); putJob({ ...x, pack: null, description: "" }); };
  const act = async (name: string, f: () => Promise<void>) => { setBusy(name); setErr(""); try { await f(); } catch (e) { setErr((e as Error).message); } setBusy(""); };
  const patch = (b: object) => api<Job>("job/" + j.id, "PATCH", b).then(put);
  const status = (v: string) => act("status", () => patch({ status: v }));
  const tailor = (description?: string) => act("tailor", async () => { put(await api<Job>("job/" + j.id, "POST", { do: "tailor", description })); setPaste(""); setPlay(true); setStep("resume"); say("Your resume for this job is ready. Have a look."); });
  const link = /^https:/.test(j.apply_url || j.url) ? j.apply_url || j.url : "", wait = busy === "tailor";
  const facts = [j.pay || "Pay not given", j.exp && j.exp.replace("Yrs", "years"), posted(j), j.closes && `Closes ${date(j.closes)}`, `On ${j.portal}`].filter(Boolean);
  const sent = s.sent.filter(x => x.job_id === j.id);
  return <article className="job">
    <a className="back" href={"#" + back}><Icon n="back" />{back === "jobs" ? "All jobs" : "All applications"}</a>
    <header><Score n={j.score} /><div><h2 title={j.title}>{j.title}</h2><p>{[j.company, j.location].filter(Boolean).join(", ")}</p><p className="mute">{j.closed && <em className="due">Closed</em>}{facts.join(" · ")}</p></div>
      <div className="acts">{done ? <label className="how-goes">How is it going?<select value={j.status} onChange={e => status(e.target.value)}><option value="applied">Waiting for a reply</option><option value="interview">Got an interview</option><option value="offer">Got an offer</option><option value="rejected">Not selected</option><option value="ready">I haven’t applied yet</option></select></label>
        : j.status === "hidden" ? <><button className="chip" onClick={() => status("new")}>Show again</button><button className="chip" onClick={() => act("status", async () => { await api("job/" + j.id, "DELETE"); dropJob(j.id); go(back); })}>Delete</button></>
        : <>{!k && <button className="chip" aria-pressed={j.status === "saved"} onClick={() => status(j.status === "saved" ? "new" : "saved")}><Icon n="heart" />{j.status === "saved" ? "Saved" : "Save"}</button>}<button className="chip" onClick={() => act("status", async () => { await patch({ status: "hidden" }); go(back); say("Hidden. You won’t see this job in your list."); })}><Icon n="hide" />Hide</button></>}</div>
    </header>
    <ol className="steps" role="tablist" aria-label="Steps">{STEPS.map(([v, t], i) => <li key={v} role="presentation"><button role="tab" aria-selected={step === v} disabled={v !== "about" && !k} onClick={() => setStep(v)}><i>{i + 1}</i>{t}</button></li>)}</ol>
    {err && <p className="err" role="alert">{err}</p>}
    {wait && p && <Marking cv={p.cv} title={j.title} />}
    {full && !wait && step === "about" && <>
      <Pages key={"a" + !!k}>
        {j.why && <p className="why"><b>Why it fits you</b>{dot(j.why)}</p>}
        {j.gap && <p className="why gap"><b>What may be missing</b>{dot(j.gap)}</p>}
        {!k && err && <div className="paste"><label>Paste the job description here<textarea rows={5} value={paste} onChange={e => setPaste(e.target.value)} /></label><button className="btn" disabled={!!busy || paste.trim().length < 100} onClick={() => tailor(paste)}>Use this description</button></div>}
        {!!k?.requirements.length && <><h3>What the job asks for</h3><ul className="req">{k.requirements.map((r, i) => <li key={i} className={r.met}><i>{r.met === "no" ? <Icon n="hide" /> : <Icon n="tick" />}</i><span><b>{r.need}</b>{r.met === "partly" && " (partly)"}{r.met === "no" && " (missing)"}. {r.proof}</span></li>)}</ul></>}
        {!!k?.tips.length && <><h3>Good to know</h3><ul>{k.tips.map((t, i) => <li key={i}>{t}</li>)}</ul></>}
        <h3>Job description</h3><p className="jd">{j.description || j.snippet || "Open the job page to read the full description. We read it for you when you get your application ready."}</p>
      </Pages>
      <div className="foot">{k ? <button className="btn" onClick={() => setStep("resume")}>Next: your resume</button> : <button className="btn" disabled={!!busy || j.closed} onClick={() => tailor()}>Get my application ready</button>}{link && <a className="btn line" href={link} target="_blank" rel="noreferrer">See the job page</a>}{!k && <small>We write your resume and email for this job. Nothing is sent yet.</small>}</div>
    </>}
    {k && p && !wait && step === "resume" && <ResumeStep play={play} setPlay={setPlay} key={k.cv.summary} j={j} k={k} busy={busy} again={() => tailor()} next={() => setStep("apply")} save={cv => patch({ pack: { cv } })} confirm={term => act("fact", async () => { putPerson(await api("person/" + p.id, "PATCH", { confirmed: [...p.confirmed, term] })); })} />}
    {k && !wait && step === "apply" && <Apply j={j} k={k} put={put} link={link} applied={() => act("status", async () => { await patch({ status: "applied" }); say("Marked as applied. You’ll find it under Applied."); })} log={sent.length > 0 && <ul className="sentlog">{sent.map(x => <li key={x.id}><Icon n={x.state === "sent" ? "tick" : "hide"} />{x.state === "failed" ? "Not sent" : "Sent"} to {x.recipient} on {date(x.created_at)}{x.state !== "sent" && x.state !== "failed" ? ". Please check your Sent folder" : ""}</li>)}</ul>} />}
  </article>;
}

function ResumeStep({ j, k, busy, again, next, save, confirm, play, setPlay }: { play: boolean; setPlay: (v: boolean) => void; j: Job; k: Pack; busy: string; again: () => void; next: () => void; save: (cv: Pack["cv"]) => Promise<void>; confirm: (t: string) => void }) {
  const { p, say } = useHunt(), [edit, setEdit] = useState(false), [marks, setMarks] = useState(true);
  const before = covered(k.keywords, cvText(p!.cv)), after = covered(k.keywords, cvText(k.cv)), missing = k.keywords.filter(x => !after.includes(x.term)), added = missing.some(x => p!.confirmed.includes(x.term));
  if (edit) return <Editor cv={k.cv} onCancel={() => setEdit(false)} onSave={async cv => { try { await save(cv); setEdit(false); say("Saved for this job."); } catch (e) { say((e as Error).message); } }} />;
  return <>
    <Pages follow={play}>
      {k.flags.length > 0 && <div className="tip"><p><b>Please check the yellow lines.</b> They have a number that isn’t in your own resume.</p><div className="row"><button className="btn line" onClick={() => save(k.cv).catch(e => say(e.message))}>They are correct</button><button className="btn line" onClick={() => setEdit(true)}>Change them</button></div></div>}
      <div className="meter" aria-hidden="true"><i style={{ width: `${before.length / Math.max(1, k.keywords.length) * 100}%` }} /><i className={play ? "grow" : ""} style={{ width: `${Math.max(0, after.length - before.length) / Math.max(1, k.keywords.length) * 100}%` }} /></div>
      <p className="count">Your resume now shows <b>{after.length} of {k.keywords.length}</b> things this job looks for{after.length > before.length ? `, up from ${before.length}` : ""}.</p>
      {missing.length > 0 && <div className="missing"><p><b>Do you know any of these?</b> Tap only what is true and we’ll add it.</p><ul>{missing.map(x => { const yes = p!.confirmed.includes(x.term); return <li key={x.term}><button className="chip" aria-pressed={yes} disabled={yes || busy === "fact"} onClick={() => confirm(x.term)}>{yes ? <Icon n="tick" /> : "+ "}{x.term}</button></li>; })}</ul>
        <button className="btn" disabled={!!busy || !added} onClick={again}>Update my resume</button></div>}
      <div className="row"><label className="check"><input type="checkbox" checked={marks} disabled={play} onChange={e => setMarks(e.target.checked)} />Show what changed</label>{marks && <button className="link" onClick={() => setPlay(!play)}>{play ? "Skip to the end" : "Watch the corrections"}</button>}</div>
      <Sheet cv={k.cv} was={marks ? p!.cv : undefined} flags={k.flags} play={play && marks} done={() => setPlay(false)} />
    </Pages>
    <div className="foot"><button className="btn" onClick={next}>Next: apply</button><button className="btn line" onClick={() => setEdit(true)}>Edit</button><span className="files">Download <a href={`/api/file?job=${j.id}&kind=pdf`}>PDF</a><a href={`/api/file?job=${j.id}&kind=docx`}>Word</a></span></div>
  </>;
}

function Apply(x: { j: Job; k: Pack; put: (j: Job) => void; link: string; applied: () => void; log: ReactNode }) {
  const [how, setHow] = useState(x.k.to || !x.link ? "email" : "form");
  return <>
    <div className="seg" role="group" aria-label="How to apply">{[["email", "By email"], ["form", "On the job site"]].map(([v, t]) => <button key={v} aria-pressed={how === v} onClick={() => setHow(v)}>{t}</button>)}</div>
    {how === "email" ? <Email {...x} /> : <Form {...x} />}
  </>;
}

function Email({ j, k, put, log, applied }: { j: Job; k: Pack; put: (j: Job) => void; log: ReactNode; applied: () => void }) {
  const { s, say, reload } = useHunt(), sent = s.sent.find(x => x.job_id === j.id && x.state === "sent");
  const [m, set] = useState({ to: k.to, subject: k.subject, body: k.body }), [box, setBox] = useState(() => { let l = ""; try { l = localStorage.getItem("mailbox") || ""; } catch { /* private window */ } return (s.mailboxes.find(x => x.id === l) || s.mailboxes[0])?.id || ""; }), [attach, setAttach] = useState("pdf"), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [dup, setDup] = useState(false), [domain, setDomain] = useState(site(j)), [writing, setWriting] = useState(false);
  const keep = () => api<Job>("job/" + j.id, "PATCH", { pack: m }).then(put, e => setErr(e.message));
  async function send(again = false) {
    setBusy(true); setErr(""); setDup(false);
    try {
      put(await api<Job>("mail/send", "POST", { ...m, job: j.id, mailbox: box, attach, again: again || writing }));
      try { localStorage.setItem("mailbox", box); } catch { /* private window */ }
      setWriting(false); say(`Sent to ${m.to}.`);
    } catch (e: any) { setErr(e.message); setDup(!!e.dup); }
    await reload(); setBusy(false);
  }
  const follow = () => { const n = k.cv.name; set({ to: sent?.recipient || m.to, subject: /^re:/i.test(k.subject) ? k.subject : `Following up: ${j.title}`, body: `Hello,\n\nI applied for the ${j.title} role${j.company ? ` at ${j.company}` : ""}${j.applied_on ? ` on ${date(j.applied_on)}` : ""} and wanted to check whether it is still open. I remain interested and can share anything else you need.\n\nMy resume is attached again for convenience.\n\nRegards,\n${[n, k.cv.phone, k.cv.email].filter(Boolean).join("\n")}` }); };
  const on = s.mailboxes.length > 0;
  if (sent && !writing) return <><Pages><>{log}</><p>{j.status === "applied" ? "Now give them some time. If you hear nothing in a week, send a short follow-up." : "Write again whenever you need to."}</p></Pages><div className="foot"><button className="btn line" onClick={() => { follow(); setWriting(true); }}>Write a follow-up email</button></div></>;
  return <><Pages className="mail">
    {log}
    {j.applied_on && !writing && <p><button className="btn line" onClick={follow}>Write a follow-up email</button></p>}
    <div className="pair"><label>To<input type="email" value={m.to} placeholder="Email address of the company" onChange={e => set({ ...m, to: e.target.value })} onBlur={keep} /></label>
    <label>Subject<input value={m.subject} onChange={e => set({ ...m, subject: e.target.value })} onBlur={keep} /></label></div>
    {!m.to && <p className="tip">This job doesn’t show an email address. Apply on the job site instead, or look for one on the company’s website.</p>}
    <label>Message<textarea rows={6} value={m.body} onChange={e => set({ ...m, body: e.target.value })} onBlur={keep} /></label>
    {on ? <div className="pair"><label>Send from<select aria-label="Send from" value={box} onChange={e => setBox(e.target.value)}>{s.mailboxes.map(x => <option key={x.id} value={x.id}>{x.email}{x.broken ? " (connect again in Account)" : ""}</option>)}</select></label><label>Resume<select aria-label="Attach" value={attach} onChange={e => setAttach(e.target.value)}><option value="pdf">Attach as PDF</option><option value="docx">Attach as Word</option><option value="none">Don’t attach</option></select></label></div>
      : <p className="tip">{s.googleOn ? <><a href="#settings">Connect your Gmail</a> to send from here with the resume attached. Or </> : ""}<a href={`/api/file?job=${j.id}&kind=pdf`}>Download your resume</a>, open the email in your own mail app and attach it there.</p>}
    <details><summary>Find someone who hires at {j.company || "this company"}</summary>
      {j.contacts?.length ? <ul className="rows">{j.contacts.map((c, i) => <li key={i}><b>{c.name}</b><span>{c.title}</span>{/^https:/.test(c.url) && <a href={c.url} target="_blank" rel="noreferrer">LinkedIn</a>}</li>)}</ul> : j.contacts && <p className="mute">Nobody was found. Check the website address.</p>}
      <form className="row" onSubmit={async e => { e.preventDefault(); setBusy(true); setErr(""); try { put(await api<Job>("job/" + j.id, "POST", { do: "people", domain })); } catch (x) { setErr((x as Error).message); } setBusy(false); }}><input aria-label="Company website" placeholder="Company website, like company.com" value={domain} onChange={e => setDomain(e.target.value)} /><button className="btn line" disabled={busy || !domain}>Find people</button></form></details>
  </Pages>
    {err && <p className="err" role="alert">{err} {dup && <button className="link" onClick={() => send(true)}>Send it again anyway</button>}</p>}
    <div className="foot">{on ? <button className="btn" disabled={busy || !m.to || !box} onClick={() => send()}>{busy ? "Sending" : writing ? "Send follow-up" : "Send application"}</button> : <><a className="btn" href={`mailto:${encodeURIComponent(m.to)}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}`}>Open in my mail app</a>{!SENT_TABS.includes(j.status) && <button className="btn line" onClick={applied}>I’ve sent it</button>}</>}<button className="btn line" onClick={() => copy(`${m.subject}\n\n${m.body}`, say)}>Copy</button></div>
  </>;
}

function Form({ j, k, put, applied, link }: { j: Job; k: Pack; put: (j: Job) => void; applied: () => void; link: string }) {
  const { s, say } = useHunt(), at = siteOf(link), mine = at && s.accounts[at.name], [a, setA] = useState(k.answers), [cover, setCover] = useState(k.cover);
  const keep = () => api<Job>("job/" + j.id, "PATCH", { pack: { answers: a, cover } }).then(put, e => say(e.message));
  const C = ({ t, label }: { t: string; label: string }) => <button type="button" className="link" aria-label={`Copy ${label}`} onClick={() => copy(t, say)}>Copy</button>;
  return <><Pages className="form">
    <ol className="todo"><li>{at ? <>Open the job on {at.name}. {mine?.has ? `Sign in with your ${at.name} account if it asks.` : <>You need a {at.name} account. <a href={at.login} target="_blank" rel="noreferrer">Sign in or join</a></>}</> : "Open the job site and start the application."}</li><li>Upload <a href={`/api/file?job=${j.id}&kind=pdf`}>your resume for this job</a>.</li><li>Copy the answers below into the form and submit it.</li></ol>
    <ul className="rows">{([["Name", k.cv.name], ["Email", k.cv.email], ["Phone", k.cv.phone], ["Location", k.cv.location], ...k.cv.links.map(l => ["Link", l]), ...Object.entries(s.accounts).filter(([, x]) => x.has && x.url).map(([n, x]) => [n, x.url])] as [string, string][]).filter(x => x[1]).map(([t, v]) => <li key={t + v}><b>{t}</b><span>{v}</span>{C({ t: v, label: t })}</li>)}</ul>
    {a.map((x, i) => <label key={i} className={/^Fill in:/.test(x.a) ? "blank" : ""}><span className="row between">{x.q}{C({ t: x.a, label: x.q })}</span><textarea rows={1} value={x.a} onChange={e => setA(a.map((y, n) => n === i ? { ...y, a: e.target.value } : y))} onBlur={keep} /></label>)}
    <label><span className="row between">Cover letter{C({ t: cover, label: "cover letter" })}</span><textarea rows={5} value={cover} onChange={e => setCover(e.target.value)} onBlur={keep} /></label>
  </Pages>
    <div className="foot">{link && <a className="btn" href={link} target="_blank" rel="noreferrer">Open the job site</a>}{!SENT_TABS.includes(j.status) && <button className="btn line" onClick={applied}>I’ve applied</button>}</div></>;
}
