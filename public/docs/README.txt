Official BIT Durg / CSVTU study documents served directly from Vercel's CDN.

Any file committed under public/docs/ is publicly reachable at /docs/<path>.

CSVTU B.Tech archive — BIT Durg relevant branches only
(downloaded from previous.csvtu.ac.in):
  public/docs/manifest.json                    Full index: title, branch, semester, local path,
                                               official source page/URL, byte size, SHA-256.
                                               Also contains sessionCoverage,
                                               bitBranchCoverage, missingSemesterDocuments,
                                               bitRelevantBranches and autonomousReference.
  public/docs/scheme/<branch>/<session>/       Scheme PDFs.
  public/docs/syllabus/<branch>/<session>/semester-N/  Syllabus PDFs.

Kept BIT Durg branches (11):
  CSE, CSE-DS, CSE-AI, CST, IT, ECS, ET&T, EE, EEE, ME, CE
  - Artificial Intelligence is labelled CSE-AI and stored under cse-ai.
  - Data Science is labelled CSE-DS and stored under cse-ds.
  - Other CSVTU branches (Biotechnology, Chemical, Mining, Robotics, etc.)
    and the 2024-25 open-elective folder were removed.
  - The common first-year 2024-25 folder (all-branches) is retained.

Relevance cross-check with BIT Durg autonomous syllabus:
  public/docs/syllabus/Autonomous contains the common 1st & 2nd semester plus
  CIVIL, CSE, CSE-AI, CSE-DS, ECS, EE, EEE, ETC (ET&T), IT and MECH (ME).
  CST is retained because it is one of BIT Durg's 11 official B.Tech branches
  in src/lib/seed-data.ts and README.md.

Archive totals (163 files, 293.0 MB, 12 branch folders including all-branches):
  2024-25:  70 files (11 schemes + 59 syllabi),  41.8 MB, 11 branch folders.
             Includes all-branches (common Sem 1-2) and 10 branch folders.
  2025-26:  46 files (11 schemes + 35 syllabi), 125.1 MB, 11 BIT branch folders.
  2026-27:  47 files (11 schemes + 36 syllabi), 126.1 MB, 11 BIT branch folders.

Notes:
  - 2024-25: CSVTU's first-year scheme and Sem 1-2 syllabi are common to all
    branches and live under all-branches/2024-25. Branch folders hold the
    branch scheme and semester-wise syllabi currently linked by CSVTU
    (semesters 3-8; ECS has 3-5). CSVTU's 2024-25 table has no separate CST row,
    so 2024-25 CST files are unavailable; CST is present in 2025-26 and 2026-27.
  - 2025-26 and 2026-27: CSVTU publishes each BIT branch's Semesters 1-4 scheme
    together in one merged branch-wise PDF (no separate first-year or Sem 1/2
    scheme files), so the kept merged scheme PDFs are stored as-is under
    scheme/<branch>/<session>/. Semester-wise syllabus PDFs are stored under
    syllabus/<branch>/<session>/semester-N/.
  - The official new-session branch pages publish only Semesters 1-4 so far.
    For the kept BIT branches, 2025-26 has 9 unavailable semester slots
    (35 syllabi published) and 2026-27 has 8 unavailable slots (36 published).
    Missing slots are recorded in manifest.json -> missingSemesterDocuments
    with the official page URL and reason (file-not-found.txt,
    download-not-available.txt, or no semester link published).
  - Every kept PDF was verified for %PDF magic bytes, parsed with a PDF library
    (pages > 0), and recorded with its SHA-256 hash and official filename.
    25 syllabus PDFs are byte-identical between 2025-26 and 2026-27 on the
    official site; each session keeps its own copy to preserve the layout.
  - The pre-existing BIT Durg autonomous-syllabus PDFs under
    syllabus/Autonomous are a local, git-ignored reference only and are not
    part of the CSVTU manifest.

Other sections:
  public/docs/samples/                 Small demo PDFs used by seed data.

Example standalone file:
  public/docs/IT701_ESE_NovDec2024.pdf -> /docs/IT701_ESE_NovDec2024.pdf
