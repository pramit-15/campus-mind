Official BIT Durg / CSVTU study documents served directly from Vercel's CDN.

Any file committed under public/docs/ is publicly reachable at /docs/<path>.

CSVTU B.Tech 2024-25 archive (downloaded from previous.csvtu.ac.in):
  public/docs/manifest.json            Full index: title, branch, semester, local path,
                                       official source page/URL, byte size, SHA-256.
  public/docs/scheme/<branch>/2024-25/ Scheme PDFs.
  public/docs/syllabus/<branch>/2024-25/semester-N/ Syllabus PDFs.

Notes:
  - First-year (Semester 1 and 2) scheme and syllabus are common to all B.Tech
    branches on CSVTU's official page, so they live under
    scheme/all-branches/2024-25 and syllabus/all-branches/2024-25.
  - Branch folders contain the branch-specific scheme and semester-wise syllabi
    currently linked on the official B.Tech table and branch pages (semesters
    3-8; Electronics & Computer Science Engineering currently has 3-5; Open
    Elective for all branches has 6-8).
  - Every PDF in the manifest was verified as a valid PDF with readable pages.

Other sections:
  public/docs/samples/                 Small demo PDFs used by seed data.
  public/docs/syllabus/Autonomous/     Existing BIT Durg autonomous-syllabus PDFs
                                       (local only, git-ignored: ~292 MB, above
                                       Vercel Hobby's 100 MB static-file limit).

Example standalone file:
  public/docs/IT701_ESE_NovDec2024.pdf -> /docs/IT701_ESE_NovDec2024.pdf
