import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/marks";

export const metadata: Metadata = { title: "Privacy" };
export default function Privacy() {
  return <div className="wrap prose">
    <Link href="/" className="plain"><Logo /></Link>
    <h1>Privacy</h1>
    <h2>What is stored</h2>
    <p>Your name and email, the resumes you add, the jobs found for you, the applications you prepare and a record of the emails you send. Your resumes, letters and emails open only with your login.</p>
    <h2>What the person who runs this site sees</h2>
    <p>Your name and email, when you joined and last used the site, the names on your resumes and the job titles and cities you search for. They also see a log of what you did, such as a search, a resume tailored for a job or an application sent, with the job’s title and company. The log is kept for 180 days. The site does not show them your resume, your letters or your emails.</p>
    <h2>Who else receives it</h2>
    <p>Your resume text and job descriptions go to Google Gemini or Groq to be read and rewritten. Search terms such as a job title and a city go to Firecrawl and to the job portals. Emails go through Google. Your data is not sold or used for advertising.</p>
    <h2>Gmail</h2>
    <p>Hunt Agent asks for one Gmail permission: to send email on your behalf. It cannot read, change or delete your mail. It sends only when you press Send. The use of information received from Google APIs follows the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements.</p>
    <h2>Keys and passwords</h2>
    <p>Gmail access and the site’s API keys are encrypted before they are stored. Passwords are stored only as a hash.</p>
    <h2>Removing it</h2>
    <p>You can disconnect a Gmail account, delete a resume or delete your whole account in the app. Deleting your account removes everything listed here and ends Gmail access.</p>
  </div>;
}
