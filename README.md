# Hunt Agent

Upload a resume. Hunt Agent searches job portals, scores each job against the resume, rewrites the resume for the ones you pick and sends the application from your own Gmail.

- **Portals:** Naukri (India), Indeed, Workable, Himalayas (remote). Jobs from LinkedIn and company sites are added by pasting the description.
- **For everyone:** anyone can sign up, and one login can hold resumes for several people.
- **AI:** Google Gemini and xAI Grok. Each person picks which goes first, and the other takes over if it fails.
- **Gmail:** connect several accounts and choose one per application. Nothing is sent until you press Send.
- **Honest resumes:** employers, titles, dates and degrees always come from the original. Skills it doesn't mention are removed unless the person confirms them. New numbers must be checked before sending.

## Put it on Vercel

1. Go to [vercel.com/new](https://vercel.com/new) and import this repository. Let the first deploy finish. The site will say it isn't set up yet.
2. In the project, open **Storage** and add a **Neon** Postgres database. This fills in `DATABASE_URL`.
3. In **Settings, Environment Variables**, add:

   | Name | Value |
   | --- | --- |
   | `BETTER_AUTH_SECRET` | output of `openssl rand -base64 32` |
   | `ENCRYPTION_KEY` | a second, different output of the same command. Keep a copy: changing it makes saved keys and Gmail links unreadable |
   | `CRON_SECRET` | a third one, for the daily search |
   | `BETTER_AUTH_URL` | only for a custom domain, such as `https://jobs.example.com` |

4. **Redeploy.** The build creates the tables.

Everyone can now sign up and add their own keys in Settings. The next two parts are optional.

### Google sign-in and Gmail sending

1. In [Google Cloud](https://console.cloud.google.com/), create a project and enable the **Gmail API**.
2. Set up the OAuth consent screen as **External**, with the scope `https://www.googleapis.com/auth/gmail.send`.
3. Create an OAuth client of type **Web application** with these redirect addresses, using your own site address:
   - `https://YOUR-SITE/api/auth/callback/google`
   - `https://YOUR-SITE/api/mail/callback`
4. Add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in Vercel and redeploy.

Google limits new apps. In **Testing**, only the test users you list (up to 100) can connect, and each link ends after 7 days. In **Production** without verification, people see a warning and the app can take 100 new users in total. To open it to everyone, submit the app for Google's verification. The privacy page it asks for is at `/privacy`.

### Free allowance for your users

Add `GEMINI_API_KEY`, `XAI_API_KEY` or `FIRECRAWL_API_KEY` and everyone who signs up can use them, at your cost, within `FREE_AI_PER_DAY` (15) and `FREE_HUNTS_PER_DAY` (2) for each person. Leave them out and each person adds their own.

## Run it locally

```
cp .env.example .env.local     # fill in the required part
npm install
node --env-file=.env.local scripts/migrate.mjs
npm run dev
```

`npm test` runs the unit tests and `npm run typecheck` checks the types.

## Known limits

- Portal forms are filled in by the person. Hunt Agent prepares the answers and the resume but doesn't submit forms.
- There is no password reset by email yet. People who use Google sign-in don't need one.
- PDF resumes support Latin letters only. Word files support every script.
- Up to 50 emails a day go out from each Gmail account.
