import { COUNTRIES, PORTALS, type Aim, type Contact, type FoundJob, type Prefs } from "./types.ts";
import { BASE } from "./bases.ts";
import { Say } from "./errors.ts";
import { arr, str } from "./cv.ts";

const day = (v: unknown) => { const d = new Date(v as string); return v && !isNaN(+d) ? d.toISOString().slice(0, 10) : null; };
export const daysAgo = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
export const https = (u: unknown) => (/^https:\/\/[^\s"'<>]+$/i.test(str(u)) ? str(u) : "");
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"', ndash: "-", mdash: "-", bull: "-", hellip: "..." };
const decode = (s: string) => s.replace(/&(#x?[\da-f]+|\w+);/gi, (m, e: string) => { if (e[0] !== "#") return ENT[e.toLowerCase()] ?? m; const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : +e.slice(1); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ""; });
export function plain(html: unknown) {
  let s = str(html);
  if (!/<\w/.test(s) && /&lt;\w/.test(s)) s = decode(s);
  return decode(s.replace(/<(script|style)[\s\S]*?<\/\1>/gi, "").replace(/<li[^>]*>/gi, "\n- ").replace(/<(\/p|\/div|\/ul|\/ol|br|\/h\d)[^>]*>/gi, "\n").replace(/<[^>]+>/g, "")).replace(/[ \t]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

async function firecrawl(key: string, body: object): Promise<any> {
  const r = await fetch(`${BASE.firecrawl}/scrape`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(75_000) }).catch(() => null);
  if (!r) throw new Say("did not answer in time", 502);
  if (r.status === 401 || r.status === 403) throw new Say("Firecrawl did not accept the site's key. The admin needs to check it.");
  if (r.status === 402) throw new Say("The site's Firecrawl key has run out of credits.");
  if (r.status === 429) throw new Say("is busy, try again in a minute", 429);
  const d = await r.json().catch(() => null);
  if (!r.ok || !d?.data) throw new Say("did not answer", 502);
  return d.data;
}
async function provider(key: string, name: string, capability: string, options: object): Promise<any> {
  const r = (await firecrawl(key, { alexandria: { provider: name, capability, options } })).alexandria, x = Array.isArray(r) ? r[0] : r;
  if (!x || x.error) throw Object.assign(new Say("did not answer", 502), { code: str(x?.error?.code) });
  return x.data || {};
}

export function parseNaukri(md: unknown): FoundJob[] {
  const un = (s: string) => s.replace(/\\([\\_|*[\]()#-])/g, "$1");
  return str(md).split(/\n(?=## \[)/).flatMap((b): FoundJob[] => {
    const m = b.match(/^## \[((?:\\.|[^\]\\])*)\]\((https:\/\/www\.naukri\.com\/job-listings-[^\s)]+)/);
    if (!m) return [];
    const L = b.split("\n").slice(1).map(x => x.trim()).filter(Boolean);
    const info = L.slice(1).find(x => /\d\s*Yrs|Lacs|Unpaid|\bCr\b/.test(x)) || "";
    const exp = info.match(/^\d+(?:-\d+)?\s*Yrs/)?.[0] || "", rest = info.slice(exp.length).replace(/^\d+ months? duration/, "");
    const pay = rest.match(/^(?:(?:\d[\d.,]*\s*-\s*)?\d[\d.,]*\s*(?:Lacs?|Cr|K)?(?:\s*-\s*\d[\d.,]*\s*(?:Lacs?|Cr))?(?:\s*and above)?\s*PA|Unpaid|Not disclosed)/)?.[0] || "";
    const a = b.match(/(\d+)\+?\s*(hour|day|week|month)s? ago/i);
    const n = a ? +a[1] * ({ hour: 0, day: 1, week: 7, month: 30 } as Record<string, number>)[a[2].toLowerCase()] : /just now|today|few hours/i.test(b) ? 0 : null;
    return [{
      portal: "Naukri", title: un(m[1]), url: m[2], apply_url: m[2], company: un((L[0] || "").replace(/^\[([^\]]*)\].*$/, "$1")), exp,
      pay: /disclosed/i.test(pay) ? "" : pay.replace(/\s*PA$/, " a year"), pay_min: /Lac/.test(pay) ? parseFloat(pay) * 1e5 : /Cr/.test(pay) ? parseFloat(pay) * 1e7 : 0,
      location: rest.slice(pay.length).trim(), posted: n == null ? null : daysAgo(n), posted_about: n != null,
      tags: L.filter(x => /^- /.test(x)).map(x => un(x.slice(2))).slice(0, 12), snippet: L.find(x => /\.\.\.$/.test(x)) || "",
    }];
  });
}

export type Step = { portal: string; q: string; city: string; terms?: string[]; cities?: string[]; limit?: number };
const NEEDS_KEY = new Set(["LinkedIn", "Naukri", "Indeed", "Workable"]);
export const needsKey = (s: Step) => NEEDS_KEY.has(s.portal);
/**
 * What to ask each site. Sites match words, so they get the short terms in `aim`, never long job titles.
 * `wide` is the second look, over the whole country, and asks the dearer sites only once.
 */
export function plan(p: Prefs, aim?: Pick<Aim, "terms" | "near" | "areas">, wide = false): Step[] {
  const terms = (aim?.terms.length ? aim.terms : p.roles).slice(0, 4), all = wide || p.remote || !p.cities.length, cities = all ? [""] : p.cities.slice(0, 3), max = (n: number) => terms.slice(0, wide ? Math.min(n, 1) : n);
  return PORTALS.filter(n => p.portals.includes(n) && (n !== "Naukri" || p.country === "IN")).flatMap((portal): Step[] => {
    if (portal === "LinkedIn") return [{ portal, q: terms.join(", "), city: cities.filter(Boolean).join(", "), terms, cities: all ? [] : [...cities, ...(aim?.near || []).slice(0, 6)] }];
    // Naukri lists a whole area, such as Delhi NCR, under its own name.
    if (portal === "Naukri") return terms.slice(0, 3).flatMap(q => [...new Set(cities.map((c, i) => c && (aim?.areas[i] || c)))].map(city => ({ portal, q, city })));
    if (portal === "Himalayas") return wide ? [] : terms.slice(0, 3).map(q => ({ portal, q, city: "" }));
    return max(2).flatMap(q => cities.map(city => ({ portal, q, city }))).slice(0, 4);
  });
}

export async function search(s: Step, p: Prefs, key: string, lean = false): Promise<FoundJob[]> {
  const { q, city } = s, country = COUNTRIES[p.country] || "India";
  if (s.portal === "Naukri") {
    const url = `https://www.naukri.com/${slug(q)}-jobs${city ? "-in-" + slug(city) : ""}?jobAge=${p.days}${p.remote ? "&wfhType=2" : ""}&experience=${Math.round(p.years)}`;
    const d = await firecrawl(key, { url, formats: ["markdown"], waitFor: 4000, includeTags: [".srp-jobtuple-wrapper"], excludeTags: ["img", "svg", "a.rating", "a.review", "a[href*=ambitionbox]", "a[title^=Posted]"] });
    return parseNaukri(d.markdown);
  }
  if (s.portal === "LinkedIn") {
    // LinkedIn itself is never opened. Hirebase indexes jobs that employers posted on LinkedIn and on their own sites. One call covers every term and city; each job costs 4 credits.
    const cities = s.cities || [];
    const d = await provider(key, "hirebase", "jobs/search", { job_titles: s.terms || [q], geo_locations: cities.length ? cities.map(c => ({ city: c, country })) : [{ country }], ...(p.remote ? { location_types: ["Remote"] } : {}), days_ago: p.days, sort_by: "relevance", limit: lean ? 5 : s.limit || 8 });
    return arr(d.jobs).filter(j => !j.expired).map(j => {
      const url = https(j.application_link), r = j.salary_annual || j.salary_range, yearly = !!j.salary_annual || j.salary_range?.period === "yearly", y = j.yoe_range;
      return { portal: /^https:\/\/([a-z]+\.)?linkedin\.com\//.test(url) ? "LinkedIn" : "Company site", title: str(j.job_title), company: str(j.company_name), location: arr(j.locations).length > 1 ? [...new Set(arr(j.locations).map(l => str(l?.city)).filter(Boolean))].slice(0, 6).join(", ") : str(j.location_raw) || str(j.locations?.[0]?.city), mode: str(j.location_type).toLowerCase(), posted: day(j.date_posted), url, apply_url: url,
        exp: y?.min != null ? `${y.min}${y.max ? "-" + y.max : "+"} Yrs` : "", pay: r?.min && yearly ? `${str(r.currency)} ${Number(r.min).toLocaleString("en")}${r.max ? " to " + Number(r.max).toLocaleString("en") : ""} a year` : "", pay_min: yearly ? +r?.min || 0 : 0,
        tags: arr(j.skills).map(str).slice(0, 12), snippet: str(j.requirements_summary) || plain(j.description).slice(0, 300), description: plain(j.description).slice(0, 14_000) };
    });
  }
  if (s.portal === "Indeed") {
    const d = await provider(key, "indeed-com", "jobs/search", { country: p.country, query: q, ...(city ? { location: city } : {}), ...(p.remote ? { remote: true } : {}), posted_within_days: p.days, limit: 14, include_attributes: false });
    return arr(d.jobs).map(j => ({ portal: "Indeed", title: str(j.title), company: str(j.employer?.name), location: str(j.location?.formatted), posted: day(j.posted_at), pay: str(j.salary?.formatted) + (j.salary && j.salary.kind && j.salary.kind !== "posted" ? " (Indeed's estimate)" : ""), pay_min: j.salary?.period === "year" ? +(j.salary.min || j.salary.max || 0) : 0, url: https(j.source_url), apply_url: https(j.apply_url) || https(j.source_url), snippet: plain(j.snippet), mode: str(j.workplace) }));
  }
  if (s.portal === "Workable") {
    const d = await provider(key, "workable", "jobs/search", { query: q, location: city ? `${city}, ${country}` : country, day_range: p.days <= 7 ? 7 : 30, ...(p.remote ? { workplace: ["remote"] } : {}) });
    return arr(d.items).map(j => ({ portal: "Workable", title: str(j.title), company: str(j.company?.name || j.company?.title), location: arr(j.locations).join(", "), posted: day(j.created_at), url: https(j.url), apply_url: https(j.url), mode: str(j.workplace) }));
  }
  const r = await fetch(`${BASE.himalayas}?${new URLSearchParams({ q, country: p.country, sort: "recent", page: "1" })}`, { signal: AbortSignal.timeout(30_000) }).catch(() => null);
  if (!r?.ok) throw new Say("did not answer", 502);
  return arr(((await r.json()) as any).jobs).map(j => ({
    portal: "Himalayas", title: str(j.title), company: str(j.companyName), location: ["Remote", arr(j.locationRestrictions).slice(0, 4).map(x => str(x?.name ?? x)).join(", ")].filter(Boolean).join(": "),
    posted: day(+j.pubDate * 1000), closes: j.expiryDate ? day(+j.expiryDate * 1000) : null,
    pay: j.minSalary ? `${str(j.currency)} ${Number(j.minSalary).toLocaleString("en")}${j.maxSalary ? " to " + Number(j.maxSalary).toLocaleString("en") : ""} ${({ annual: "a year", yearly: "a year", hourly: "an hour", monthly: "a month" } as Record<string, string>)[str(j.salaryPeriod)] || ""}`.trim() : "",
    pay_min: 0, url: https(j.guid) || https(j.applicationLink), apply_url: https(j.applicationLink), snippet: plain(j.excerpt), mode: "remote", description: plain(j.description).slice(0, 14_000),
  }));
}

/** Reads the full description from the portal. Throws Say with closed=true when the posting is gone. */
export async function details(job: { portal: string; url: string }, key: string): Promise<Partial<FoundJob>> {
  const gone = () => Object.assign(new Say("This job has closed."), { closed: true });
  const unread = new Say("The full details of this job could not be read. Open the job, copy its description and paste it below.");
  if (job.portal === "Naukri" && /^https:\/\/www\.naukri\.com\//.test(job.url)) {
    const d = await firecrawl(key, { url: job.url, formats: ["markdown"], waitFor: 3000 }), raw = d.metadata?.jsonLd;
    const ld = (Array.isArray(raw) ? raw : [raw]).flat().find((x: any) => x?.["@type"] === "JobPosting");
    if (!ld) throw /expJD/.test(str(d.metadata?.url)) ? gone() : unread;
    return { description: [plain(ld.description), arr(ld.skills).length ? "Key skills: " + arr(ld.skills).join(", ") : ""].join("\n\n").trim().slice(0, 14_000), ...(day(ld.datePosted) ? { posted: day(ld.datePosted), posted_about: false } : {}), closes: day(ld.validThrough) };
  }
  if (job.portal === "Indeed") {
    const d = await provider(key, "indeed-com", "jobs/job", { url: job.url }).catch(e => { throw e.code === "not_found" ? gone() : e; });
    if (d.expired) throw gone();
    if (!d.description_text && !d.description_html) throw unread;
    return { description: (str(d.description_text) || plain(d.description_html)).slice(0, 14_000), ...(https(d.apply_url) ? { apply_url: https(d.apply_url) } : {}) };
  }
  if (job.portal === "Workable") {
    const d = await provider(key, "workable", "jobs/board_job", { url: job.url }).catch(e => { throw e.code === "not_found" ? gone() : e; });
    if (!d.description_html) throw unread;
    return { description: [d.description_html, d.requirements_html, d.benefits_html].map(plain).filter(Boolean).join("\n\n").slice(0, 14_000), ...(https(d.linkout_url) ? { apply_url: https(d.linkout_url) } : {}) };
  }
  throw unread;
}

/** Recruiters at a company, by its website. Names and LinkedIn links only, never guessed emails. */
export async function recruiters(domain: string, key: string): Promise<Contact[]> {
  const v = (x: string) => ({ value: x });
  const d = await provider(key, "fullenrich", "people/search", { limit: 5, current_company_domains: [{ value: domain, exact_match: true }], current_position_titles: ["Recruiter", "Talent Acquisition", "HR Manager"].map(v) });
  return arr(d.people).map(p => ({ name: str(p.full_name), title: str(p.employment?.current?.title || p.headline).slice(0, 120), url: https(JSON.stringify(p.social_profiles || {}).match(/https:\/\/[a-z.]*linkedin\.com\/in\/[^"\\]+/)?.[0]) })).filter(p => p.name);
}
