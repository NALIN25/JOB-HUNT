# Hunt Agent

Upload a resume. Hunt Agent searches job portals, scores each job against the resume, rewrites the resume for the ones you pick and sends the application from your own Gmail.

- **Portals:** Naukri (India), Indeed, Workable, Himalayas (remote). Jobs from LinkedIn and company sites are added by pasting the description.
- **For everyone:** anyone can sign up, and one login can hold resumes for several people.
- **AI:** Google Gemini and xAI Grok. The admin adds keys once for everyone, and anyone can use their own instead. If one AI fails, the other takes over.
- **One screen:** nothing scrolls. Long lists and resumes turn like pages, with the arrows, the wheel or a swipe.
- **Gmail:** connect several accounts and choose one per application. Nothing is sent until you press Send.
- **Honest resumes:** employers, titles, dates and degrees always come from the original. Skills it doesn't mention are removed unless the person confirms them. New numbers must be checked before sending.

## Put it on Vercel with Supabase

1. In [Supabase](https://supabase.com/dashboard), open the project you want to use and press **Connect**. Copy the **Transaction pooler** address (port 6543) and put your database password in it. An existing project is fine: Hunt Agent keeps its tables in a section of their own, called `hunt`, and touches nothing else.
2. Go to [vercel.com/new](https://vercel.com/new), import this repository and add these **Environment Variables** before you deploy:

   | Name | Value |
   | --- | --- |
   | `DATABASE_URL` | the Supabase address from step 1 |
   | `BETTER_AUTH_SECRET` | output of `openssl rand -base64 32` |
   | `ENCRYPTION_KEY` | a second, different output of the same command. Keep a copy: changing it makes saved keys and Gmail links unreadable |
   | `ADMIN_CODE` | a third one. It makes you the admin |
   | `CRON_SECRET` | a fourth one, for the daily search |
   | `BETTER_AUTH_URL` | only for a custom domain, such as `https://jobs.example.com` |

3. Deploy. The build creates the tables. If you add or change a variable later, redeploy.
4. Open the site, create your own account, go to **Settings**, and enter the admin code under **Run this site**.
5. On the **Admin** page, add the Gemini, Grok and Firecrawl keys. Everyone who signs up can use them, at your cost, within the daily limits you set there.

The admin code works once. After that there is one admin, and the code does nothing unless that account is deleted.

### Google sign-in and Gmail sending

1. In [Google Cloud](https://console.cloud.google.com/), create a project and enable the **Gmail API**.
2. Set up the OAuth consent screen as **External**, with the scope `https://www.googleapis.com/auth/gmail.send`.
3. Create an OAuth client of type **Web application** with these redirect addresses, using your own site address:
   - `https://YOUR-SITE/api/auth/callback/google`
   - `https://YOUR-SITE/api/mail/callback`
4. Add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in Vercel and redeploy.

Google limits new apps. In **Testing**, only the test users you list (up to 100) can connect, and each link ends after 7 days. In **Production** without verification, people see a warning and the app can take 100 new users in total. To open it to everyone, submit the app for Google's verification. The privacy page it asks for is at `/privacy`.

## Run it locally

```
cp .env.example .env.local     # fill in the required part
npm install
node --env-file=.env.local scripts/migrate.mjs
npm run dev
```

`npm test` runs the unit tests and `npm run typecheck` checks the types.

## Known limits

- Very short windows, such as a phone on its side, do scroll, because the screen cannot fit there. So does the privacy page.
- Portal forms are filled in by the person. Hunt Agent prepares the answers and the resume but doesn't submit forms.
- There is no password reset by email yet. People who use Google sign-in don't need one.
- PDF resumes support Latin letters only. Word files support every script.
- Up to 50 emails a day go out from each Gmail account.
