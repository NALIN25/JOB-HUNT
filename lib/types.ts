export type Cv = {
  name: string; headline: string; email: string; phone: string; location: string; summary: string;
  links: string[]; skills: string[]; certifications: string[];
  experience: { title: string; company: string; location: string; dates: string; bullets: string[] }[];
  projects: { name: string; detail: string }[];
  education: { degree: string; school: string; dates: string; detail: string }[];
};
export type Prefs = { roles: string[]; cities: string[]; country: string; days: number; years: number; remote: boolean; portals: string[] };
export type Review = { verdict: string; strengths: string[]; fixes: { level: "high" | "medium" | "low"; problem: string; fix: string }[] };
export type Person = { id: string; name: string; cv: Cv; review: Review | null; prefs: Prefs; confirmed: string[]; file_name: string; daily: boolean; last_hunt: string | null; updated_at: string };
export type Keyword = { term: string; also: string[]; must: boolean };
export type Pack = {
  cv: Cv; keywords: Keyword[]; requirements: { need: string; met: "yes" | "partly" | "no"; proof: string }[];
  tips: string[]; cover: string; to: string; subject: string; body: string; answers: { q: string; a: string }[]; by: string; flags: string[];
};
export type Contact = { name: string; title: string; url: string };
export const STATUSES = ["new", "saved", "ready", "applied", "interview", "offer", "rejected", "hidden"] as const;
export type Status = (typeof STATUSES)[number];
export type Job = {
  id: string; person_id: string; portal: string; title: string; company: string; location: string; mode: string;
  posted: string | null; posted_about: boolean; closes: string | null; pay: string; pay_min: number; exp: string;
  url: string; apply_url: string; snippet: string; tags: string[]; description: string; score: number | null; why: string; gap: string;
  status: Status; closed: boolean; applied_on: string | null; pack: Pack | null; contacts: Contact[] | null; created_at: string; has_pack: boolean;
};
export type FoundJob = Partial<Omit<Job, "id" | "person_id" | "has_pack">> & { portal: string; title: string; url: string };
export type Mailbox = { id: string; email: string; broken: boolean };
export type Sent = { id: string; job_id: string | null; mailbox: string; recipient: string; subject: string; state: string; created_at: string };
export type AiKind = "gemini" | "grok";
export type KeyKind = AiKind | "firecrawl";
export type KeyInfo = { kind: KeyKind; hint: string; model: string; shared: boolean; own: boolean };
export type State = { user: { name: string; email: string }; people: Person[]; jobs: Job[]; mailboxes: Mailbox[]; sent: Sent[]; keys: KeyInfo[]; firstAi: AiKind; googleOn: boolean; limits: { ai: number; hunts: number }; admin: boolean; claimable: boolean };
export type Admin = { keys: KeyInfo[]; limits: { ai: number; hunts: number }; users: number; week: number; today: { ai: number; hunts: number } };
export const COUNTRIES: Record<string, string> = { IN: "India", US: "United States", GB: "United Kingdom", CA: "Canada", AU: "Australia", AE: "United Arab Emirates", SG: "Singapore", DE: "Germany", NL: "Netherlands", IE: "Ireland", FR: "France", ES: "Spain", IT: "Italy", CH: "Switzerland", SE: "Sweden", NZ: "New Zealand", ZA: "South Africa", MY: "Malaysia", PH: "Philippines", HK: "Hong Kong", JP: "Japan" };
export const PORTALS = ["Naukri", "Indeed", "Workable", "Himalayas"];
