import Link from "next/link";
import { ADS } from "@/lib/ads";
import { getUser } from "@/lib/auth";
import { Logo, Ring } from "@/components/marks";

const STEPS = [["Add your resume", "A PDF or Word file is enough."], ["See jobs that fit you", "From LinkedIn, Naukri, Indeed, company sites and more."], ["Apply in a few taps", "Your resume and email are written for each job. Send them yourself, or let your agent do it."]];

export default async function Home() {
  const user = await getUser().catch(() => null), go = user ? "/app" : "/login?new=1";
  return <div className="home">
    <main className="hero">
      <nav className="wrap bar"><Logo /><Link href={user ? "/app" : "/login"}>{user ? "Open my jobs" : "Sign in"}</Link></nav>
      <div className="wrap hero-in">
        <div>
          <h1>Find a job that fits you</h1>
          <p>Add your resume once. Hunt Agent finds matching jobs, circles the best ones, gets your resume ready for each and helps you apply.</p>
          <Link className="btn big" href={go}>{user ? "Open my jobs" : "Add my resume"}</Link>
        </div>
        <div className="ads" role="img" aria-label="Illustration: a page of job ads with two circled in red pen">
          {ADS.map(([t, d, hit]) => <div key={t} className={hit ? "ad hit" : "ad"}><b>{t}</b>{d}{hit && <Ring />}</div>)}
        </div>
      </div>
    </main>
    <footer className="how"><div className="wrap">
      <ol>{STEPS.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}</ol>
      <Link href="/privacy">Privacy</Link>
    </div></footer>
  </div>;
}
