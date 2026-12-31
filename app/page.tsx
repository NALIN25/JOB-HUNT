import Link from "next/link";
import { getUser } from "@/lib/auth";
import { Icon, Logo } from "@/components/marks";

const JOBS: [number, string, string][] = [[94, "Data Analyst", "Pune · ₹9 to 14 lakh a year"], [88, "Accounts Executive", "Jaipur · ₹4 to 6 lakh a year"], [81, "Store Manager", "Kochi · Posted today"]];
const STEPS = [["Add your resume", "A PDF or Word file is enough."], ["See jobs that fit you", "From Naukri, Indeed, Workable and Himalayas."], ["Apply in a few taps", "Your resume and email are written for each job. You check them and send."]];

export default async function Home() {
  const user = await getUser().catch(() => null), go = user ? "/app" : "/login?new=1";
  return <div className="home">
    <main className="hero">
      <nav className="wrap bar"><Logo /><Link href={user ? "/app" : "/login"}>{user ? "Open my jobs" : "Sign in"}</Link></nav>
      <div className="wrap hero-in">
        <div>
          <h1>Find a job that fits you</h1>
          <p>Add your resume once. Hunt Agent finds matching jobs, gets your resume ready for each one and helps you apply.</p>
          <Link className="btn big" href={go}>{user ? "Open my jobs" : "Add my resume"}</Link>
        </div>
        <div className="phone" role="img" aria-label="Example screen: three jobs with how well each one fits, and a button to apply">
          <div className="p-top"><b>Jobs for you</b><span>Example</span></div>
          {JOBS.map(([n, t, d]) => <div key={t} className="p-job"><span className={n >= 80 ? "score hi" : "score"}><b>{n}%</b>match</span><span><b>{t}</b>{d}</span></div>)}
          <div className="p-go"><Icon n="tick" /> Resume ready <span className="btn">Apply</span></div>
        </div>
      </div>
    </main>
    <footer className="how"><div className="wrap">
      <ol>{STEPS.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}</ol>
      <Link href="/privacy">Privacy</Link>
    </div></footer>
  </div>;
}
