import { covered, cvText } from "./cv.ts";
import type { Cv } from "./types.ts";

const key = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
/**
 * Keeps an AI-tailored resume to the facts. Employers, titles, dates, degrees and certificates always come from the
 * person's own resume. Skills it does not contain are removed. Numbers it does not contain are flagged for the person.
 */
export function grounded(own: Cv, confirmed: string[], draft: Cv): { cv: Cv; flags: string[] } {
  const source = cvText(own) + "\n" + confirmed.join("\n"), known = (t: string) => covered([{ term: t, also: [], must: false }], source).length > 0;
  const used = new Set<number>();
  const experience = own.experience.map((e, i) => {
    const score = (d: Cv["experience"][number]) => (key(d.company) === key(e.company) ? 2 : 0) + (key(d.title) === key(e.title) ? 1 : 0) + (key(d.dates) === key(e.dates) ? 1 : 0);
    let at = -1, top = 1;
    draft.experience.forEach((d, k) => { const s = used.has(k) ? 0 : score(d) + (k === i ? 0.5 : 0); if (s > top) { top = s; at = k; } });
    if (at >= 0) used.add(at);
    return { ...e, bullets: at >= 0 && draft.experience[at].bullets.length ? draft.experience[at].bullets : e.bullets };
  });
  const projects = own.projects.map(p => ({ name: p.name, detail: draft.projects.find(d => key(d.name) === key(p.name))?.detail || p.detail }));
  const skills = draft.skills.filter(known), flags: string[] = [];
  const nums = new Set(source.match(/\d+(?:[.,]\d+)*/g) || []);
  for (const line of [draft.headline, draft.summary, ...experience.flatMap(e => e.bullets), ...projects.map(p => p.detail)])
    if ((line.match(/\d+(?:[.,]\d+)*/g) || []).some(n => !nums.has(n))) flags.push(line);
  return { cv: { ...own, headline: draft.headline || own.headline, summary: draft.summary || own.summary, skills: skills.length ? skills : own.skills, experience, projects }, flags };
}

/** The address a job asks people to write to. Addresses for privacy, disability support, fraud reports and the like are never used. */
export function applyEmail(text: string) {
  for (const m of text.matchAll(/[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/gi)) {
    const near = text.slice(Math.max(0, m.index - 160), m.index);
    if (/no-?reply|donotreply|privacy|accommodat|accessib|support|abuse|legal|press|media|fraud|compliance|grievance|dpo|unsubscribe|security/i.test(m[0].split("@")[0])) continue;
    if (/accommodation|disabilit|fraud|scam|privacy|unsubscribe|never ask|do not (?:send|apply|email)/i.test(near)) continue;
    return m[0];
  }
  return "";
}
/** Anything still left for the person to fill in. */
export const hasBlank = (t: string) => /\[[^\]]{2,60}\]|Fill in:/.test(t);
