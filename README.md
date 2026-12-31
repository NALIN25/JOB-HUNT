# Hunt Agent

Upload a resume. Hunt Agent searches job portals, scores each job against the resume, rewrites the resume for the ones you pick and sends the application from your own Gmail.

- **Portals:** Naukri (India), Indeed, Workable, Himalayas (remote). Jobs from LinkedIn and company sites are added by pasting the description.
- **For everyone:** anyone can sign up, and one login can hold resumes for several people.
- **AI:** Google Gemini and Groq. The admin adds the keys once, and nobody else sees or needs them. When one AI reaches its limit, fails or gives an empty answer, the other takes over, then other models of both.
- **Job sites:** when one can't be reached, the others carry on, and Himalayas, which needs no key, stands in.
- **Simple:** one screen, three steps for each job. Nothing scrolls. Long lists and resumes turn like pages, with Back and More, the wheel or a swipe.
- **Gmail:** connect several accounts and choose one per application. Nothing is sent until you press Send.
- **Honest resumes:** employers, titles, dates and degrees always come from the original. Skills it doesn't mention are removed unless the person confirms them. New numbers must be checked before sending.

## Put it on Vercel with Supabase

1. Create a project in [Supabase](https://supabase.com/dashboard), or use one you have. Hunt Agent keeps its tables in a section of their own, called `hunt`, and touches nothing else.
2. Go to [vercel.com/new](https://vercel.com/new), import this repository and deploy. The site shows a setup notice until the database is connected.
3. In Supabase, open the organization's **Integrations**, choose **Vercel** and add a connection between the Supabase project and the Vercel project. This fills in the database address and a random secret, so there is nothing to paste.
4. Redeploy. The build creates the tables.
5. Open the site and create your own account. To become the admin, either set `ADMIN_CODE` in Vercel, redeploy and enter it on the **Account** page, or run this once in Supabase's SQL editor:

   ```sql
   insert into hunt.admin(user_id) select id from hunt."user" where email = 'you@example.com';
   ```

6. On the **Admin** page, add the Gemini, Groq and Firecrawl keys. Everyone who signs up uses them, at your cost and with no limit for each person. The page shows the last problem with each key, who uses the site and what they do.

There is one admin, and it cannot be claimed again unless that account is deleted.

These settings are optional when the integration is connected:

| Name | Value |
| --- | --- |
| `DATABASE_URL` | the **Transaction pooler** address (port 6543), if you don't use the integration |
| `BETTER_AUTH_SECRET`, `ENCRYPTION_KEY` | two outputs of `openssl rand -base64 32`. Required without the integration. Otherwise they are worked out from the Supabase secret. Changing the encryption key, or that secret, makes saved keys and Gmail links unreadable |
| `ADMIN_CODE` | at least 16 characters |
| `CRON_SECRET` | protects the daily search. Without it, the search can run at most once in 20 hours |
| `BETTER_AUTH_URL` | only for a custom domain, such as `https://jobs.example.com` |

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
