import assert from "node:assert/strict";
import test from "node:test";
import { gist, isFar, normAim } from "../lib/aim.ts";
import { covered, diffWords, normCv, pairLines } from "../lib/cv.ts";
import { open, seal } from "../lib/crypto.ts";
import { docx, pdf, readUpload } from "../lib/files.ts";
import { isEmail, mime } from "../lib/gmail.ts";
import { daysAgo, https, parseNaukri, plain, plan } from "../lib/portals.ts";
import { appSecret, pgConfig } from "../lib/pg-config.mjs";
import { applyEmail, grounded, hasBlank } from "../lib/truth.ts";

process.env.ENCRYPTION_KEY = "x".repeat(40);
const cv = normCv({ name: "Asha Rao", email: "asha@example.com", skills: ["SQL", "Python"], experience: [{ title: "Analyst", company: "Example Ltd", dates: "2021 - 2024", bullets: ["Built 12 reports in SQL"] }, { title: "Intern", company: "Sample Co", dates: "2020", bullets: ["Cleaned data"] }], education: [{ degree: "BSc", school: "State College", dates: "2020" }] });

test("secrets can come from the Supabase integration", () => {
  assert.equal(appSecret("BETTER_AUTH_SECRET"), "");
  process.env.SUPABASE_JWT_SECRET = "j".repeat(64);
  const a = appSecret("BETTER_AUTH_SECRET");
  assert.equal(a.length, 44);
  assert.equal(appSecret("BETTER_AUTH_SECRET"), a);
  assert.notEqual(appSecret("OTHER"), a);
  assert.equal(appSecret("ENCRYPTION_KEY"), "x".repeat(40));
  delete process.env.SUPABASE_JWT_SECRET;
});
test("secrets open only for their owner", () => {
  const s = seal("token", "user-a");
  assert.equal(open(s, "user-a"), "token");
  assert.throws(() => open(s, "user-b"));
});
test("a tailored resume cannot add employers, dates, degrees or skills", () => {
  const draft = normCv({ ...cv, name: "Someone Else", skills: ["Python", "SQL", "Kubernetes", "Airflow"], experience: [{ title: "Lead Analyst", company: "Example Ltd", dates: "2015 - 2024", bullets: ["Built 40 reports in SQL"] }, { title: "CTO", company: "Invented Inc", bullets: ["Ran it"] }], education: [{ degree: "PhD", school: "MIT" }] });
  const { cv: out, flags } = grounded(cv, ["Airflow"], draft);
  assert.equal(out.name, "Asha Rao");
  assert.deepEqual(out.skills, ["Python", "SQL", "Airflow"]);
  assert.deepEqual(out.experience.map(e => [e.title, e.company, e.dates]), [["Analyst", "Example Ltd", "2021 - 2024"], ["Intern", "Sample Co", "2020"]]);
  assert.deepEqual(out.experience[1].bullets, ["Cleaned data"]);
  assert.equal(out.education[0].degree, "BSc");
  assert.deepEqual(flags, ["Built 40 reports in SQL"]);
});
test("keywords match whole words, plurals and other spellings", () => {
  const k = (term: string, also: string[] = []) => ({ term, also, must: false });
  assert.deepEqual(covered([k("Java"), k("C++"), k("Amazon Web Services", ["AWS"]), k("dashboard"), k("R")], "JavaScript, C++, AWS. Dashboards."), ["C++", "Amazon Web Services", "dashboard"]);
});
test("the redline keeps both texts intact", () => {
  const a = "Made reports for the team", b = "Built SQL reports for the sales team", d = diffWords(a, b), side = (x: string) => d.filter(p => p.k !== x).map(p => p.t).join(" ");
  assert.equal(side("add"), a); assert.equal(side("del"), b);
  assert.deepEqual(pairLines(["Cleaned customer data", "Built weekly reports"], ["Built weekly sales reports"]), { pairs: [{ now: "Built weekly sales reports", was: "Built weekly reports" }], dropped: ["Cleaned customer data"] });
});
test("Naukri results keep pay, date and place", () => {
  const [j] = parseNaukri("## [Data Engineer](https://www.naukri.com/job-listings-data-engineer-1)\n\n[Example Ltd](https://www.naukri.com/example)\n\n3-5 Yrs18-24 Lacs PABengaluru\n\n- Python\n- SQL\n\n2 Days Ago");
  assert.deepEqual([j.title, j.company, j.exp, j.pay, j.pay_min, j.location, j.posted, j.tags], ["Data Engineer", "Example Ltd", "3-5 Yrs", "18-24 Lacs a year", 18e5, "Bengaluru", daysAgo(2), ["Python", "SQL"]]);
});
test("the plan covers each portal once and skips Naukri outside India", () => {
  const p = { roles: ["a", "b"], cities: ["x", "y"], country: "US", days: 7, years: 1, remote: false, portals: ["Naukri", "Indeed", "Himalayas"] };
  assert.equal(plan(p).length, 6); assert.equal(plan({ ...p, country: "IN" }).length, 10);
});
test("only safe links and single addresses pass", () => {
  assert.equal(https("javascript:alert(1)"), ""); assert.equal(https('https://a.com/"x'), "");
  assert.ok(isEmail("hr@example.co.in")); for (const x of ["a@b.com, c@d.com", "a@b.com\nBcc: c@d.com", "a@b", ""]) assert.ok(!isEmail(x));
  assert.equal(plain("<p>One &amp; two</p><ul><li>three</li></ul><script>x()</script>"), "One & two\n\n- three");
});
test("an email cannot gain extra headers and carries the file", () => {
  const m = mime({ from: "me@example.com", name: "Asha\r\nBcc: x@y.com", to: "hr@example.com", subject: "Hello\r\nBcc: x@y.com ₹", body: "Hi ₹", file: { name: 'a"b.pdf', type: "application/pdf", data: Buffer.from("PDF") } });
  assert.ok(!/^Bcc:/mi.test(m)); assert.match(m, /filename="ab.pdf"/); assert.ok(m.includes(Buffer.from("PDF").toString("base64")));
});
test("PDF and Word files read back as text", async () => {
  for (const [n, f] of [["a.pdf", pdf], ["a.docx", docx]] as const) { const b = await f(cv), t = await readUpload(n, new Uint8Array(b).buffer); assert.match(t, /Asha Rao/); assert.match(t, /Built 12 reports in SQL/); }
});
test("Supabase is reached over checked TLS, and wrong addresses say what to fix", () => {
  const c = pgConfig("postgresql://postgres.abc:pw@aws-0-ap-south-1.pooler.supabase.com:6543/postgres?sslmode=require");
  assert.ok(!c.connectionString!.includes("sslmode")); assert.ok((c.ssl as { ca: string[] }).ca.at(-1)!.includes("BEGIN CERTIFICATE"));
  assert.equal(pgConfig("postgres://u:p@localhost/db").ssl, undefined);
  assert.throws(() => pgConfig("postgresql://postgres.abc:[YOUR-PASSWORD]@x.pooler.supabase.com:6543/postgres"), /database password/);
});

test("the agent writes only to an address meant for applications", () => {
  assert.equal(applyEmail("Send your resume to talent@example.com today."), "talent@example.com");
  assert.equal(applyEmail("Questions about privacy@example.com or no-reply@example.com."), "");
  assert.equal(applyEmail("If you need an accommodation for a disability, write to hr@example.com."), "");
  assert.equal(applyEmail("Beware of fraud, we never ask for money: hr@example.com."), "");
  assert.ok(hasBlank("Dear [name]") && !hasBlank("Dear team"));
});
test("LinkedIn jobs take one search for every title and city", () => {
  const steps = plan({ roles: ["Analyst", "Engineer"], cities: ["Pune", "Mumbai"], country: "IN", days: 7, years: 2, remote: false, portals: ["LinkedIn", "Indeed"] });
  assert.equal(steps.filter(s => s.portal === "LinkedIn").length, 1);
  assert.equal(steps.filter(s => s.portal === "Indeed").length, 4);
});
test("long or very common titles never reach the job sites, short terms do", () => {
  const p = { roles: ["SAP Finance and Controlling Solution Lead", "Tax Accountant"], cities: ["Pune"], country: "IN", days: 7, years: 5, remote: false, portals: ["LinkedIn", "Naukri", "Indeed", "Workable", "Himalayas"] };
  const aim = normAim({ terms: ["SAP FICO", "Lead", "sap fico", "Technology Consultant", "FICO"], near: ["Pimpri", "Pune", "Poona"], areas: ["Pune"] }, p, "k");
  assert.deepEqual(aim.terms, ["Tax Accountant", "SAP FICO", "FICO"]); assert.deepEqual(aim.near, ["Pimpri", "Poona"]);
  const steps = plan(p, aim); assert.ok(steps.every(s => !/Lead/.test(s.q)));
  assert.deepEqual(steps.find(s => s.portal === "LinkedIn")!.cities, ["Pune", "Pimpri", "Poona"]);
  assert.ok(plan(p, aim, true).every(s => !s.city) && plan(p, aim, true).filter(s => s.portal === "Indeed").length === 1);
  assert.deepEqual(normAim(null, { ...p, roles: ["Marketing"] }, "k").terms, ["Marketing"]);
});
test("a job in another city is told apart from one nearby, remote or without a place", () => {
  const p = { roles: ["x"], cities: ["Gurugram"], country: "IN", days: 7, years: 5, remote: false, portals: [] }, aim = { key: "", terms: ["x"], near: ["Gurgaon", "Noida", "Delhi"], areas: ["Delhi NCR"] };
  for (const location of ["Gurugram, Haryana", "Hybrid - Pune, Delhi / NCR", "Greater Noida", "", "India", "Hybrid - India", "Remote"]) assert.equal(isFar({ location }, p, aim), false, location);
  assert.ok(isFar({ location: "Bengaluru" }, p, aim)); assert.ok(!isFar({ location: "Bengaluru", mode: "remote" }, p, aim)); assert.ok(!isFar({ location: "Bengaluru" }, { ...p, cities: [] }, aim));
});
test("scoring reads what a job needs, not the paragraphs about the company", () => {
  const t = "About us. " + "We are great. ".repeat(100) + "Responsibilities: build reports. " + "More duties. ".repeat(100) + "Requirements: 5 years of SQL.", g = gist(t, 600);
  assert.ok(g.length < 620 && g.startsWith("Responsibilities") && g.includes("5 years of SQL")); assert.equal(gist("short", 600), "short");
});
