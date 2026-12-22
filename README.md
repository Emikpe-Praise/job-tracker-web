# Job Tracker (real website)

Eligibility first. Score second. Warning signs always. Any job type — driver,
nurse, plumber, teacher, remote, sales. Neutral examples only; tracker starts empty.

## Run locally
```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production test
```

## What works with zero keys / zero cost
- Paste-first checker: eligibility above score, scam warnings with exact evidence
  quotes (High risk / Be careful / Unverified / No warning signs found — never
  "legit/safe"), matched/missing/unknown, score only with 3+ known requirements.
- Tracker (localStorage), stages, duplicate warning, CV gap recommendations,
  deadline/follow-up/certificate-expiry alerts, export/delete-all.
- Job search: Remotive + Arbeitnow free APIs (no key, links back to source,
  1-hour cache). No scraping LinkedIn/Indeed/Glassdoor, no auto-apply.

## Optional env (see .env.example — never commit real values)
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase free
  project "Job Tracker" already created. Run `supabase/schema.sql` in the SQL
  Editor, then add auth + sync. Anon key + RLS only; never service-role in browser.
- `GEMINI_API_KEY` or `GROQ_API_KEY` — server-only AI extraction. AI extracts,
  code decides. Posting treated as untrusted data.
- `ADZUNA_APP_ID`, `ADZUNA_APP_KEY`, `ADZUNA_COUNTRY` — server-only, optional.
  Free developer access is limited/test calls; full access may need a paid plan.
  Do not add a card. Cache + per-user search limits protect the quota; limit
  users before scaling.

## Deploy free (Vercel)
1. Push this folder to a GitHub repo (no .env files — .gitignore covers them).
2. Vercel -> New Project -> import repo (existing account, free Hobby plan).
3. Paste env vars in Vercel Settings -> Environment Variables (you type keys
   yourself; they never go in chat or git).
4. Deploy, test on phone. Note: some networks block *.vercel.app — keep a
   GitHub Pages / custom-domain backup plan if that happens.

## Rules baked in
- Blank profile field = Unknown, not "not met".
- WhatsApp-only / free email = low note, normal for small local employers.
- Never invent CV experience; missing licence = gap alert.
- Scam check, eligibility, basic tracking free forever; payment never changes
  risk or score.
