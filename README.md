# CampusMind (BIT Durg)

A student-owned, zero-cost, open-access academic library and study intelligence workspace for **Bhilai Institute of Technology (BIT) Durg** — designed to run on **Vercel** with no Render-style 50-second cold starts.

## What's Inside (V1)
- **Open browsing, login-required contributions:** Anyone can browse, search, view, upvote, and download without signing in. Uploading, reporting, requesting notes, and moderating require sign-in (Auth.js + Google OAuth) for accountability.
- **Anonymous posting with accountability:** Uploaders can toggle *"Post anonymously"* to hide their name publicly (excluded from the Contributors leaderboard and badges). Moderators/Admins can still see the account privately to handle abuse and debar repeat offenders.
- **BIT Durg curriculum structure:**
  - **First Year (Common):** Semester 1 and Semester 2 (no branch/section split).
  - **Years 2–4 (Semesters 3–8):** All 11 official B.Tech branches (`CSE`, `CSE-DS`, `CSE-AI`, `CST`, `IT`, `ECS`, `ET&T`, `EE`, `EEE`, `ME`, `CE`) with shared/common subjects mapped across multiple branches without duplicate uploads.
- **CSVTU curriculum archive:** Verified official B.Tech scheme and semester-wise syllabus PDFs for **2024-25, 2025-26 and 2026-27**, filtered to BIT Durg's 11 branches under `public/docs/` (163 PDFs, 12 branch folders including the 2024-25 common first-year folder). Artificial Intelligence is labelled **CSE-AI** and Data Science **CSE-DS**. Full metadata, SHA-256 hashes, missing-document notes and BIT branch coverage are in `public/docs/manifest.json` and `public/docs/README.txt`.
- **AI validation & study intelligence (marked `AI-extracted · Verify`):**
  - Pre-publish relevance validator (flags spam/irrelevant uploads into the hidden review queue).
  - Heading/filename auto-tagger for PYQs, units, and exam sessions.
  - Per-subject **Syllabus Coverage Map**, **Topic-wise PYQs**, **Flashcards**, and **Practice Exams**.
- **3-Report auto-quarantine (not auto-deleted):** Resources hitting 3 community reports move into a hidden review queue until a branch/semester Moderator or Admin restores or removes them.
- **Hybrid \$0 storage pool:** Combines **UploadThing (2 GB free, unlimited downloads)** + **Vercel Blob (1 GB free, auto-spillover)** + **external Google Drive / official links** + client-side photo compression. Files up to 15 MB upload **directly from the browser** to UploadThing or Vercel Blob (via short-lived, signed upload tokens) so they never hit Vercel's ~4.5 MB serverless request body limit. External official links and demo seed links go to real BIT Durg syllabus PDFs; bundled demo documents live in `public/docs/samples/`.
- **Anonymous traffic tracking:** Integrated `@vercel/analytics` (cookieless) + public library counters.

## Local Quickstart

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Without external API keys, CampusMind runs immediately using its built-in BIT Durg seed data, local preview sign-in accounts (Student, Moderator, Admin), and local heuristic AI validator. Local preview sign-in is automatically disabled when `NODE_ENV=production` or when Google OAuth credentials are configured.

## Deploying to Vercel (\$0, Never Paused)

1. Push this repo to GitHub and import it into Vercel (default `campusmind.vercel.app`).
2. Add these Environment Variables in Vercel → Settings → Environment Variables:
   - `DATABASE_URL` — Free **Neon Serverless Postgres** connection string (scales to zero in ~0.3–1s wake, **never pauses** after 7 days like Supabase Free).
   - `AUTH_SECRET` — Random 32-byte secret (`openssl rand -base64 32`). **Required in production**; Auth.js fails closed if it is missing.
   - `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` — Google Cloud OAuth credentials (redirect URI: `https://<your-domain>/api/auth/callback/google`). The local preview login helper is strictly disabled in production and whenever Google credentials exist.
   - `ADMIN_EMAILS` — Comma-separated admin emails.
   - `UPLOADTHING_TOKEN` — Primary direct upload pool (2 GB free, unlimited downloads).
   - `BLOB_READ_WRITE_TOKEN` — Secondary spillover pool (Vercel Blob, 1 GB free).
   - `GEMINI_API_KEY` — Optional free-tier Gemini API key for live AI validation & image-heading extraction.
3. Push the schema (including the `request_upvotes` dedup table) and seed BIT Durg data:
   ```bash
   npm run db:push
   npm run db:seed
   ```
   The seed uses real BIT Durg syllabus PDF links for branches and the official IT701 syllabus slot, plus bundled `/docs/samples/*.pdf` preview files for demo uploads.
4. Enable **Web Analytics** in your Vercel project dashboard (1 click, free, cookieless).
5. Optional: share external links freely. Direct browser uploads up to 15 MB route automatically: UploadThing (primary, 2 GB pool) → Vercel Blob (spillover, 1 GB pool) → external-link prompt when full. Allow `utfs.io`, `*.ufs.sh`, and `*.public.blob.vercel-storage.com` if you add a strict CSP later; `next.config.ts` already allowlists remote images from them.
