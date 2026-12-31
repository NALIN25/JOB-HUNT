/** Job sites people have their own login for. None of them offers a way for another app to apply for a job seeker, so the person signs in and applies there. */
export const SITES = [
  { name: "LinkedIn", login: "https://www.linkedin.com/login", host: /(^|\.)linkedin\.com$/, profile: "https://www.linkedin.com/in/" },
  { name: "Naukri", login: "https://www.naukri.com/nlogin/login", host: /(^|\.)naukri\.com$/, profile: "" },
  { name: "Indeed", login: "https://secure.indeed.com/auth", host: /(^|\.)indeed\.com$/, profile: "" },
];
export const siteOf = (url: string) => { try { const h = new URL(url).hostname; return SITES.find(s => s.host.test(h)); } catch { return undefined; } };
