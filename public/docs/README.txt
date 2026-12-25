Official BIT Durg / CSVTU study documents served directly from Vercel's CDN.

Any file committed under public/docs/ is publicly reachable at /docs/<path>.

CSVTU B.Tech archive (downloaded from previous.csvtu.ac.in):
  public/docs/manifest.json                    Full index across 2024-25, 2025-26 and
                                               2026-27: title, branch, semester, local path,
                                               official source page/URL, byte size, SHA-256.
                                               Also contains sessionCoverage,
                                               bitBranchCoverage and missingSemesterDocuments.
  public/docs/scheme/<branch>/<session>/       Scheme PDFs.
  public/docs/syllabus/<branch>/<session>/semester-N/  Syllabus PDFs.

Archive totals (311 files, 661.7 MB, 29 branch folders):
  2024-25:  74 files (12 schemes + 62 syllabi),  44.2 MB, 12 branch folders.
  2025-26: 118 files (27 schemes + 91 syllabi), 309.0 MB, 27 branch folders.
  2026-27: 119 files (27 schemes + 92 syllabi), 308.5 MB, 27 branch folders.

Notes:
  - 2024-25: first-year (Semester 1 and 2) scheme and syllabus are common to all
    B.Tech branches on CSVTU's official page, so they live under
    scheme/all-branches/2024-25 and syllabus/all-branches/2024-25. Branch folders
    contain the branch-specific scheme and semester-wise syllabi linked on the
    official B.Tech table and branch pages (semesters 3-8; Electronics & Computer
    Science Engineering has 3-5; Open Elective for all branches has 6-8).
  - 2025-26 and 2026-27: CSVTU lists 27 branches under the headings "effective
    from session 2025-26 (for students enrolled from the year 2025-26)" and
    "effective from session 2026-27 under NEP 2020". Each branch has a merged
    scheme PDF (Semesters 1-4 scheme tables only, not the full syllabus) and the
    semester-wise syllabus PDFs currently published on its branch page (only
    Semesters 1-4 are published so far).
  - Branch names were normalised for BIT Durg students: CSVTU's "Artificial
    Intelligence" is stored as "Computer Science (Artificial Intelligence)"
    (CSE-AI) and "Data Science" as "Computer Science (Data Science)" (CSE-DS)
    for all sessions. CSVTU's "Electronics & Computer Science" (3133) uses the
    existing Electronics and Computer Science Engineering folder.
  - 2025-26 has 17 semester slots not available on the official site; 2026-27
    has 16. Missing slots are recorded in manifest.json -> missingSemesterDocuments
    with the official page URL and reason (file-not-found.txt,
    download-not-available.txt, or no semester link published). Power Systems
    pages use the official typo path "semseter-*" and are included.
  - All 11 BIT Durg B.Tech branches have matching CSVTU 2025-26 and 2026-27
    branches (CSE, CSE-DS, CSE-AI, CST, IT, ECS, ET&T, EE, EEE, ME, CE). No BIT
    branch is missing; per-branch gaps are in manifest.json -> bitBranchCoverage.
  - Every PDF in the manifest was verified for %PDF magic bytes, parsed with a
    PDF library (pages > 0), and recorded with its SHA-256 hash. 65 syllabus PDFs
    are byte-identical between 2025-26 and 2026-27 on the official site; each
    session keeps its own copy to preserve the session-wise layout.
  - The official 2026-27 Cyber Security scheme PDF has 7 pages; pages 5-7 repeat
    its Semester 2-4 scheme pages 2-4. Some official scheme PDFs have blank or
    reverse-ordered text pages but remain valid PDFs.

Other sections:
  public/docs/samples/                 Small demo PDFs used by seed data.
  public/docs/syllabus/Autonomous/     Pre-existing BIT Durg autonomous-syllabus PDFs
                                       (local only, git-ignored; not part of the
                                       CSVTU manifest).

Example standalone file:
  public/docs/IT701_ESE_NovDec2024.pdf -> /docs/IT701_ESE_NovDec2024.pdf
