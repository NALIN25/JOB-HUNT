import type { Cv, Keyword } from "./types.ts";

export const str = (v: unknown) => (v == null ? "" : String(v)).trim();
export const arr = (v: unknown): any[] => (Array.isArray(v) ? v : []);

export function normCv(raw: unknown): Cv {
  const c = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const list = (v: unknown) => arr(v).map(str).filter(Boolean).slice(0, 80);
  return {
    name: str(c.name), headline: str(c.headline), email: str(c.email), phone: str(c.phone), location: str(c.location), summary: str(c.summary),
    links: list(c.links), skills: list(c.skills), certifications: list(c.certifications),
    experience: arr(c.experience).slice(0, 30).map(e => ({ title: str(e?.title), company: str(e?.company), location: str(e?.location), dates: str(e?.dates), bullets: list(e?.bullets) })),
    projects: arr(c.projects).slice(0, 30).map(e => ({ name: str(e?.name), detail: str(e?.detail) })),
    education: arr(c.education).slice(0, 15).map(e => ({ degree: str(e?.degree), school: str(e?.school), dates: str(e?.dates), detail: str(e?.detail) })),
  };
}

export function cvText(c: Cv): string {
  const L = [c.name, c.headline, [c.email, c.phone, c.location, ...c.links].filter(Boolean).join(" | "), "", "SUMMARY", c.summary, "", "SKILLS", c.skills.join(", "), "", "EXPERIENCE"];
  for (const e of c.experience) L.push([e.title, e.company, e.location, e.dates].filter(Boolean).join(" | "), ...e.bullets.map(b => "- " + b), "");
  if (c.projects.length) L.push("PROJECTS", ...c.projects.map(p => `${p.name}: ${p.detail}`), "");
  if (c.education.length) L.push("EDUCATION", ...c.education.map(e => [e.degree, e.school, e.dates, e.detail].filter(Boolean).join(" | ")), "");
  if (c.certifications.length) L.push("CERTIFICATIONS", ...c.certifications);
  return L.join("\n");
}

const flat = (t: string) => " " + t.toLowerCase().replace(/[^\p{L}\p{N}+#.]+/gu, " ").replace(/\.(?=\s|$)/g, "") + " ";
function has(text: string, term: string) {
  const n = flat(term).trim();
  if (!n) return false;
  const single = n.endsWith("s") && n.length > 4 ? n.slice(0, -1) : n;
  return text.includes(` ${n} `) || text.includes(` ${single} `) || text.includes(` ${n}s `);
}
/** Which of the job's own terms appear in the resume. Counted here, never estimated by AI. */
export function covered(keywords: Keyword[], text: string): string[] {
  const t = flat(text);
  return keywords.filter(k => [k.term, ...k.also].some(x => has(t, x))).map(k => k.term);
}

export type Piece = { t: string; k: "same" | "add" | "del" };
/** Word-level difference between two short texts. */
export function diffWords(a: string, b: string): Piece[] {
  const A = a.split(/\s+/).filter(Boolean), B = b.split(/\s+/).filter(Boolean);
  if (A.length * B.length > 160_000) return [{ t: a, k: "del" }, { t: b, k: "add" }];
  const m = Array.from({ length: A.length + 1 }, () => new Uint16Array(B.length + 1));
  for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--) m[i][j] = A[i] === B[j] ? m[i + 1][j + 1] + 1 : Math.max(m[i + 1][j], m[i][j + 1]);
  const out: Piece[] = [], push = (t: string, k: Piece["k"]) => { const l = out.at(-1); if (l?.k === k) l.t += " " + t; else out.push({ t, k }); };
  let i = 0, j = 0;
  while (i < A.length && j < B.length) if (A[i] === B[j]) { push(A[i++], "same"); j++; } else if (m[i + 1][j] >= m[i][j + 1]) push(A[i++], "del"); else push(B[j++], "add");
  while (i < A.length) push(A[i++], "del");
  while (j < B.length) push(B[j++], "add");
  return out;
}
/** Pairs each new line with the old line it came from. Old lines nothing came from are returned as dropped. */
export function pairLines(oldL: string[], newL: string[]) {
  const words = (s: string) => new Set(flat(s).trim().split(" ").filter(w => w.length > 2)), left = new Set(oldL.map((_, i) => i));
  const pairs = newL.map(n => {
    const N = words(n); let best = -1, top = 0.3;
    for (const i of left) { const O = words(oldL[i]), hit = [...N].filter(w => O.has(w)).length, s = hit / Math.max(1, Math.min(N.size, O.size)); if (s > top) { top = s; best = i; } }
    if (best >= 0) left.delete(best);
    return { now: n, was: best >= 0 ? oldL[best] : "" };
  });
  return { pairs, dropped: [...left].map(i => oldL[i]) };
}
