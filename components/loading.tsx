"use client";
import { useEffect, useState } from "react";
import { ADS } from "@/lib/ads";
import type { Cv } from "@/lib/types";
import { Icon, Ring } from "./marks";
import type { Line } from "./store";

const Pen = () => <svg className="nib" viewBox="0 0 40 40" aria-hidden="true"><path d="M3 37l3.500-10L29 4.500a3.500 3.500 0 0 1 5 0l1.500 1.500a3.500 3.500 0 0 1 0 5L13 33.500z" /><path d="M3 37l3.500-10 6.500 6.500z" /></svg>;
/** Counts seconds while a wait is on screen. */
function useSeconds() { const [n, set] = useState(0); useEffect(() => { const t = setInterval(() => set(x => x + 1), 1000); return () => clearInterval(t); }, []); return n; }

/** The app opening: a newspaper spins in and a red pen circles the jobs worth having. */
export function Opening({ error }: { error?: string }) {
  return <div className="opening">
    <div className="paper" aria-hidden="true">
      <p className="mast"><b>The Daily Hunt</b><span>Jobs edition</span></p>
      <p className="headline">Your next job is in here</p>
      <div className="ads">{ADS.map(([t, d, hit]) => <div key={t} className={hit ? "ad hit" : "ad"}><b>{t}</b>{d}{hit && <Ring />}</div>)}</div>
    </div>
    {error ? <div className="say"><p>{error}</p><button className="btn" onClick={() => location.reload()}>Try again</button></div> : <p className="say" role="status">Opening your jobs</p>}
  </div>;
}

/** The search as it runs. The jobs that turn up are printed on the page as ads. */
export function Printing({ log }: { log: Line[] }) {
  const looks = log.filter(l => l.id < 1000 && l.what.includes(": ")), sites = [...new Set(looks.map(l => l.what.split(": ")[0]))], fit = log.find(l => l.id < 1000 && !l.what.includes(": ")), prep = log.filter(l => l.id >= 1000);
  const jobs = looks.flatMap(l => l.jobs || []), total = looks.reduce((a, l) => a + (parseInt(l.result.split(", ")[1] || "") || 0), 0), now = prep.findLast(l => !l.done);
  return <div className="printing" aria-live="polite">
    <div className="tell"><h2>{prep.length ? "Getting your best jobs ready" : fit ? "Checking which ones fit you" : total ? <><span key={total} className="pop">{total}</span> new jobs so far</> : "Looking for your next job"}</h2><p>{now ? now.what.replace("Preparing: ", "Writing your resume for ") : "This takes about a minute. You can look around while it runs."}</p></div>
    <div className={`paper live${fit ? " reading" : ""}`} aria-hidden="true">
      <p className="mast"><b>The Daily Hunt</b><span>Fresh off the press</span></p>
      <div className="ads">{jobs.slice(0, 24).map((j, i) => <div key={i + j.title} className="ad in" style={{ animationDelay: `${i % 8 * 90}ms` }}><b>{j.title}</b>{j.company}</div>)}{Array.from({ length: Math.max(0, 18 - jobs.length) }, (_, i) => <div key={"g" + i} className="ad grey" style={{ animationDelay: `${i * 110}ms` }}><i /><i /><i /></div>)}</div>
      {fit && <span className="roam"><Ring /></span>}
    </div>
    <ul className="sites">{sites.map(n => { const mine = looks.filter(l => l.what.startsWith(n + ": ")), busy = !fit && mine.some(l => !l.done), got = mine.reduce((a, l) => a + (parseInt(l.result) || 0), 0), dead = mine.every(l => /not answer/.test(l.result)); return <li key={n} className={busy ? "busy" : dead ? "" : "ok"}><i>{!busy && !dead && <Icon n="tick" />}</i><b>{n}</b> {busy ? "" : dead ? "not available now" : got || "nothing new"}</li>; })}</ul>
  </div>;
}

const WRITE = ["Reading what the job asks for", "Finding the proof in your resume", "Rewriting your points in their words", "Checking that every fact is yours", "Adding the finishing touches"], READ = ["Opening your resume", "Reading your work and skills", "Finding job titles that suit you", "Looking for things to make better", "Almost there"];
/** A resume being marked up in red pen, for the waits while the AI writes or reads. */
export function Marking({ cv, title }: { cv?: Cv; title?: string }) {
  const n = useSeconds(), steps = title ? WRITE : READ, at = Math.min(steps.length - 1, Math.floor(n / 9)), own = cv ? [cv.summary, ...cv.experience.flatMap(e => e.bullets)].filter(Boolean).slice(0, 7) : [];
  return <div className="marking">
    <div className="desk" aria-hidden="true"><div className="page"><b>{cv?.name || "Your resume"}</b>{own.length ? own.map((t, i) => <p key={i} style={{ "--i": i } as React.CSSProperties}><span>{t}</span></p>) : Array.from({ length: 7 }, (_, i) => <p key={i} className="grey" style={{ "--i": i } as React.CSSProperties}><i /><i style={{ width: `${88 - i * 7 % 40}%` }} /></p>)}</div><Pen /></div>
    <div className="tell" role="status"><h2 key={at} className="pop">{steps[at]}</h2><p>{title ? `For ${title}. This takes about a minute.` : "This takes about a minute. Your first jobs come right after."}</p></div>
    <div className="ink" aria-hidden="true"><i style={{ width: `${Math.round(96 * (1 - Math.exp(-(n + 1) / 28)))}%` }} /></div>
  </div>;
}
