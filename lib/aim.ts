import { createHash } from "node:crypto";
import { arr, str } from "./cv.ts";
import { COUNTRIES, type Aim, type Person, type Prefs } from "./types.ts";

const flat = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}+#]+/gu, " ").trim();
const words = (s: string) => flat(s).split(" ").filter(Boolean);
// On their own these bring up every trade, so they are never searched for alone.
const WIDE = new Set("lead leader manager management consultant architect engineer engineering developer senior junior sr jr specialist expert executive associate assistant officer analyst head director technical technology tech marketing sales cloud data digital software solution solutions operations support team it business professional intern fresher job jobs work remote".split(" "));
export const tooWide = (t: string) => words(t).every(w => WIDE.has(w) || /^\d+$/.test(w));

/** Changes when the person changes what they look for or their resume, so the search terms are worked out again. */
export const aimKey = (p: Pick<Person, "prefs" | "cv">) => createHash("sha256").update(JSON.stringify([2, p.prefs.roles, p.prefs.cities, p.prefs.country, p.cv.headline, p.cv.skills])).digest("hex").slice(0, 16);

export function normAim(x: any, prefs: Prefs, key: string): Aim {
  const uniq = (l: string[]) => l.filter((t, i) => t && l.findIndex(o => flat(o) === flat(t)) === i);
  const own = prefs.roles.filter(r => words(r).length <= 2);
  const terms = uniq([...own, ...arr(x?.terms).map(t => str(t).replace(/[^\p{L}\p{N}+#.&/ -]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 40)).filter(t => words(t).length && words(t).length <= 4 && !tooWide(t))]).slice(0, 4);
  const place = (l: unknown) => arr(l).map(c => str(c).slice(0, 40).trim());
  return { key, terms: terms.length ? terms : prefs.roles.slice(0, 3), near: uniq(place(x?.near)).filter(c => !prefs.cities.some(o => flat(o) === flat(c))).slice(0, 10), areas: prefs.cities.map((_, i) => place(x?.areas)[i] || "") };
}

/** True when a job is somewhere the person did not ask for. Unknown places and work from home are not far. */
export function isFar(j: { location?: string; mode?: string }, prefs: Prefs, aim: Aim) {
  const at = ` ${flat(j.location || "")} `, has = (c: string) => !!flat(c) && at.includes(` ${flat(c)} `);
  if (prefs.remote || !prefs.cities.length || !at.trim() || /remote|work from home/i.test(`${j.mode} ${j.location}`)) return false;
  if (flat(j.location!) === flat(COUNTRIES[prefs.country] || "") || /^(hybrid )?(india|anywhere)$/.test(at.trim())) return false;
  return ![...prefs.cities, ...aim.near, ...aim.areas].some(has);
}

/** The part of a job description that says what is needed, past the paragraphs about the company. */
export function gist(text: string, n: number) {
  if (text.length <= n) return text;
  const at = text.search(/\b(role overview|job summary|about the (role|job|opportunity)|(key |your )?responsibilities|requirements|qualifications|required skills|must have|what you.{0,3}ll (do|bring|need)|who you are|key skills)\b/i);
  const from = at < 0 ? 0 : Math.min(at, text.length - n), need = text.slice(from + n / 2).search(/\b(requirements|qualifications|required skills|must have|skills and experience|what you.{0,3}ll (bring|need)|years of)\b/i);
  // Duties first, then what they ask for if that comes much later.
  return need > n / 2 ? `${text.slice(from, from + n / 2)}\n...\n${text.slice(from + n / 2 + need, from + n + need)}` : text.slice(from, from + n);
}
