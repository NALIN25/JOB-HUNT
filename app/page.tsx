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
  return <>
    <header className="hero">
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
    </header>
    <main>
      <section className="wrap show">
        <div>
          <h2>See every word it changes</h2>
          <p>Each job gets its own version of your resume, marked up the way an editor would do it. Strike anything you don’t like, then download it or attach it to the email.</p>
          <p>It never adds an employer, a date, a degree or a skill you haven’t told it about. If the job asks for something you do have, confirm it once and it goes in.</p>
        </div>
        <div className="sheet demo" aria-label="Example of a marked-up resume line">
          <h4>Experience</h4>
          <p><b>Data Analyst, Example Retail</b></p>
          <ul>
            <li><del>Responsible for making reports</del> <ins>Built daily sales reports in SQL and Python</ins> for 40 stores</li>
            <li><del>Helped with moving data</del> <ins>Moved the data pipeline to Airflow</ins>, cutting the nightly run from 5 hours to 2</li>
          </ul>
        </div>
      </section>
      <section className="ink">
        <div className="wrap three">
          <div><h3>Dates and pay on every job</h3><p>When it was posted, when it closes and what it pays, whenever the portal says so. Closed jobs are marked.</p></div>
          <div><h3>As many Gmail accounts as you use</h3><p>Pick the address for each application. Nothing is sent until you press Send, and it can’t read your inbox.</p></div>
          <div><h3>A resume for each person</h3><p>Look for yourself and for a friend from one login, with separate searches and separate lists.</p></div>
        </div>
      </section>
      <section className="wrap last"><h2>Start with the resume you have.</h2><Link className="btn big" href={go}>{user ? "Open your jobs" : "Create an account"}</Link></section>
    </main>
    <footer className="wrap foot"><span>Hunt Agent</span><Link href="/privacy">Privacy</Link></footer>
  </>;
}
