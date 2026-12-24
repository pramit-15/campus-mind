# CampusMind (BIT Durg)

A student-owned, zero-cost, open-access academic library and study intelligence workspace for **Bhilai Institute of Technology (BIT) Durg** — designed to run on **Vercel** with no Render-style 50-second cold starts.

## What's Inside (V1)
- **Open browsing, login-required contributions:** Anyone can browse, search, view, upvote, and download without signing in. Uploading, reporting, requesting notes, and moderating require sign-in (Auth.js + Google OAuth) for accountability.
- **Anonymous posting with accountability:** Uploaders can toggle *"Post anonymously"* to hide their name publicly (excluded from the Contributors leaderboard and badges). Moderators/Admins can still see the account privately to handle abuse and debar repeat offenders.
- **BIT Durg curriculum structure:**
  - **First Year (Common):** Semester 1 and Semester 2 (no branch/section split).
  - **Years 2–4 (Semesters 3–8):** All 11 official B.Tech branches (`CSE`, `CSE-DS`, `CSE-AI`, `CST`, `IT`, `ECS`, `ET&T`, `EE`, `EEE`, `ME`, `CE`) with shared/common subjects mapped across multiple branches without duplicate uploads.
- **AI validation & study intelligence (marked `AI-extracted · Verify`):**
  - Pre-publish relevance validator (flags spam/irrelevant uploads into the hidden review queue).
  - Heading/filename auto-tagger for PYQs, units, and exam sessions.
  - Per-subject **Syllabus Coverage Map**, **Topic-wise PYQs**, **Flashcards**, and **Practice Exams**.
- **3-Report auto-quarantine (not auto-deleted):** Resources hitting 3 community reports move into a hidden review queue until a branch/semester Moderator or Admin restores or removes them.
- **Hybrid \$0 storage pool:** Combines **UploadThing (2 GB free, unlimited downloads)** + **Vercel Blob (1 GB free, auto-spillover)** + **external Google Drive / official links** + client-side photo compression.
- **Anonymous traffic tracking:** Integrated `@vercel/analytics` (cookieless) + public library counters.

## Local Quickstart

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Without external API keys, CampusMind runs immediately using its built-in BIT Durg seed data, local preview sign-in accounts (Student, Moderator, Admin), and local heuristic AI validator.

## Deploying to Vercel (\$0, Never Paused)

1. Push this repo to GitHub and import it into Vercel (default `campusmind.vercel.app`).
2. Add these Environment Variables in Vercel → Settings → Environment Variables:
   - `DATABASE_URL` — Free **Neon Serverless Postgres** connection string (scales to zero in ~0.3–1s wake, **never pauses** after 7 days like Supabase Free).
   - `AUTH_SECRET` — Random 32-byte secret (`openssl rand -base64 32`).
   - `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` — Google Cloud OAuth credentials (redirect URI: `https://<your-domain>/api/auth/callback/google`).
   - `ADMIN_EMAILS` — Comma-separated admin emails.
   - `UPLOADTHING_TOKEN` — Primary direct upload pool (2 GB free, unlimited downloads).
   - `BLOB_READ_WRITE_TOKEN` — Secondary spillover pool (Vercel Blob, 1 GB free).
   - `GEMINI_API_KEY` — Optional free-tier Gemini API key for live AI validation & image-heading extraction.
3. Push the schema and seed BIT Durg data:
   ```bash
   npm run db:push
   npm run db:seed
   ```
4. Enable **Web Analytics** in your Vercel project dashboard (1 click, free, cookieless).
