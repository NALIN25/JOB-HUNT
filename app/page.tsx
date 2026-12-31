import Link from "next/link";
import { getUser } from "@/lib/auth";
import { Logo, Ring } from "@/components/marks";

const ADS: [string, string, string?][] = [
  ["Accounts Executive", "Tally and GST filing. 2 to 4 years. Pune."],
  ["Data Engineer", "Python, Airflow, SQL. 3 to 5 years. Bengaluru, hybrid. 18 to 24 lakh a year.", "hit"],
  ["Store Manager", "Retail floor and stock. 5 years. Jaipur."],
  ["Senior Java Architect", "12 years or more. Hyderabad."],
  ["UI Designer", "Figma, design systems. 2 years. Remote."],
  ["Analytics Engineer", "dbt, SQL, dashboards. 3 years. Remote, India.", "hit"],
  ["Field Sales Officer", "Two-wheeler needed. Indore."],
  ["HR Generalist", "Payroll and hiring. 4 years. Chennai."],
  ["Nurse, Night Shift", "Registered. Kochi."],
];

export default async function Home() {
  const user = await getUser().catch(() => null), go = user ? "/app" : "/login?new=1";
  return <div className="home">
    <main className="hero">
      <nav className="wrap bar"><Logo /><Link href={user ? "/app" : "/login"}>{user ? "Open your jobs" : "Sign in"}</Link></nav>
      <div className="wrap hero-in">
        <div>
          <h1>It reads every ad. You see the ones worth circling.</h1>
          <p>Upload your resume. Hunt Agent searches Naukri, Indeed, Workable and Himalayas, marks the jobs that fit you, rewrites your resume for each one and sends it from your own Gmail.</p>
          <Link className="btn big" href={go}>{user ? "Open your jobs" : "Start with your resume"}</Link>
        </div>
        <div className="ads" role="img" aria-label="Illustration: a page of job ads with two circled in red pen">
          {ADS.map(([t, d, hit]) => <div key={t} className={hit ? "ad hit" : "ad"}><b>{t}</b>{d}{hit && <Ring />}</div>)}
        </div>
      </div>
    </main>
    <footer className="ink"><div className="wrap three">
      <p><b>Every change in red pen.</b> It never adds a job, date, degree or skill you haven’t told it about.</p>
      <p><b>As many Gmail accounts as you use.</b> Nothing is sent until you press Send, and it can’t read your inbox.</p>
      <p><b>A resume for each person.</b> Look for yourself and for a friend from one login.</p>
      <Link href="/privacy">Privacy</Link>
    </div></footer>
  </div>;
}
