import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CloudArrowUp,
  MagnifyingGlass,
  Sparkle,
} from "@phosphor-icons/react/dist/ssr";
import {
  getBranches,
  getPlatformStats,
  getResources,
  getSubjectById,
  getSubjects,
} from "@/lib/store";
import { buildSubjectStudyPack } from "@/lib/study-pack";
import { BIT_DURG_INFO } from "@/lib/seed-data";
import { AiExtractedBadge } from "@/components/AiExtractedBadge";
import { ResourceRow } from "@/components/ResourceRow";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [branches, subjects, stats, recent, mlSubject] = await Promise.all([
    getBranches(),
    getSubjects(),
    getPlatformStats(),
    getResources({ status: "published" }),
    getSubjectById("s7-ml"),
  ]);

  const subjectMap = new Map(subjects.map((s) => [s.id, `${s.code} · ${s.name}`]));
  const mlPack = mlSubject ? buildSubjectStudyPack(mlSubject, recent) : null;
  const previewCoverage = mlPack?.coverage.slice(0, 5) ?? [];

  return (
    <div className="space-y-12 md:space-y-16">
      {/* Editorial Hero */}
      <section className="animate-fade-up space-y-6 pt-2 md:pt-6">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="rounded-full px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider"
            style={{ background: "var(--surface-hover)", color: "var(--text-muted)" }}
          >
            {BIT_DURG_INFO.shortName} · {BIT_DURG_INFO.affiliation}
          </span>
        </div>

        <div className="max-w-3xl space-y-3">
          <h1
            className="text-4xl font-normal leading-[1.08] tracking-[-0.03em] sm:text-5xl md:text-[54px]"
            style={{ fontFamily: "var(--font-serif)", color: "var(--text-strong)" }}
          >
            Every note, past paper, and syllabus topic — pooled together for exams.
          </h1>
          <p className="max-w-2xl text-[15px] leading-relaxed" style={{ color: "var(--text-muted)" }}>
            A student-run digital library for {BIT_DURG_INFO.name}. Browse and download freely
            without signing in, or sign in once when you want to contribute material and keep the
            archive clean.
          </p>
        </div>

        {/* Search jump form */}
        <form action="/library" method="GET" className="flex max-w-xl flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <MagnifyingGlass
              size={16}
              weight="bold"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: "var(--text-muted)" }}
            />
            <input
              type="text"
              name="q"
              placeholder="Search subjects, PYQs, unit notes (e.g. IT701, Backprop, DSA)..."
              className="input-field h-10 w-full pl-9 pr-3 text-sm"
            />
          </div>
          <button
            type="submit"
            className="btn-primary inline-flex h-10 items-center justify-center gap-1.5 px-4 text-sm font-medium"
          >
            Search library
          </button>
        </form>

        {/* Quiet stats strip */}
        <div
          className="grid grid-cols-2 gap-3 border-t pt-5 sm:grid-cols-4 sm:gap-6"
          style={{ borderColor: "var(--border)" }}
        >
          <div>
            <p className="font-mono text-xl font-medium" style={{ color: "var(--text-strong)" }}>
              {stats.totalResources}
            </p>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Published resources
            </p>
          </div>
          <div>
            <p className="font-mono text-xl font-medium" style={{ color: "var(--text-strong)" }}>
              {stats.totalDownloads.toLocaleString()}
            </p>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Total downloads
            </p>
          </div>
          <div>
            <p className="font-mono text-xl font-medium" style={{ color: "var(--text-strong)" }}>
              {stats.totalSubjects}
            </p>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Structured subjects
            </p>
          </div>
          <div>
            <p className="font-mono text-xl font-medium" style={{ color: "var(--text-strong)" }}>
              {stats.totalContributors}
            </p>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Public contributors
            </p>
          </div>
        </div>
      </section>

      {/* Year 1 Common (Sem 1 & 2) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
              First Year · Common to All Branches
            </p>
            <h2
              className="mt-0.5 text-2xl font-normal tracking-[-0.02em]"
              style={{ fontFamily: "var(--font-serif)", color: "var(--text-strong)" }}
            >
              No section splits, just Sem 1 and Sem 2
            </h2>
          </div>
          <Link href="/library?view=first-year" className="inline-flex items-center gap-1 text-xs font-medium hover:underline" style={{ color: "var(--text-strong)" }}>
            Open first year <ArrowRight size={13} weight="bold" />
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {[1, 2].map((sem) => {
            const semSubjects = subjects.filter((s) => s.semester === sem);
            const semResCount = recent.filter((r) => r.semester === sem).length;
            return (
              <Link
                key={sem}
                href={`/library?semester=${sem}`}
                className="surface-card surface-card-hover group flex items-center justify-between gap-4 p-5"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="badge-green rounded-full px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide">
                      Semester {sem}
                    </span>
                    <span className="font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                      Common
                    </span>
                  </div>
                  <h3 className="text-base font-medium" style={{ color: "var(--text-strong)" }}>
                    B.Tech First Year — Semester {sem}
                  </h3>
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                    {semSubjects.length} core subjects · {semResCount} published files
                  </p>
                </div>
                <ArrowRight
                  size={18}
                  weight="bold"
                  className="shrink-0 transition-transform group-hover:translate-x-0.5"
                  style={{ color: "var(--text-muted)" }}
                />
              </Link>
            );
          })}
        </div>
      </section>

      {/* Years 2-4 Branches */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
              Semesters 3–8 · Official BIT Durg Branches
            </p>
            <h2
              className="mt-0.5 text-2xl font-normal tracking-[-0.02em]"
              style={{ fontFamily: "var(--font-serif)", color: "var(--text-strong)" }}
            >
              Browse by department
            </h2>
          </div>
          <Link href="/library" className="inline-flex items-center gap-1 text-xs font-medium hover:underline" style={{ color: "var(--text-strong)" }}>
            View all subjects <ArrowRight size={13} weight="bold" />
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {branches.map((branch) => {
            const count = subjects.filter((s) => s.branchIds.includes(branch.id)).length;
            return (
              <Link
                key={branch.id}
                href={`/library?branch=${branch.id}`}
                className="surface-card surface-card-hover group flex flex-col justify-between gap-3 p-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold" style={{ color: "var(--text-strong)" }}>
                      {branch.shortName}
                    </span>
                    <span className="font-mono text-[10px]" style={{ color: "var(--text-muted)" }}>
                      {count} shared/core
                    </span>
                  </div>
                  <h3 className="text-sm font-medium leading-snug" style={{ color: "var(--text-strong)" }}>
                    {branch.name}
                  </h3>
                  <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
                    {branch.description}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium" style={{ color: "var(--text-muted)" }}>
                  Open workspace <ArrowRight size={12} weight="bold" className="transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured Syllabus Coverage Intelligence Preview */}
      {mlSubject && mlPack && (
        <section className="surface-card p-5 sm:p-7">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="max-w-xl space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge-blue inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide">
                  <BookOpen size={11} weight="fill" />
                  IT701 · Semester 7
                </span>
                <AiExtractedBadge />
              </div>
              <h2
                className="text-2xl font-normal tracking-[-0.02em]"
                style={{ fontFamily: "var(--font-serif)", color: "var(--text-strong)" }}
              >
                Syllabus coverage intelligence
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
                See which units already have strong notes and which frequently tested topics still
                need contributions — plus topic-wise PYQs, flashcards, and practice questions.
              </p>
            </div>
            <Link
              href={`/subjects/${mlSubject.id}`}
              className="btn-primary inline-flex h-9 shrink-0 items-center justify-center gap-1.5 px-4 text-xs font-medium"
            >
              <Sparkle size={13} weight="fill" />
              Open ML workspace
            </Link>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b font-mono text-[10px] uppercase tracking-wider" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>
                  <th className="py-2 pr-4 font-medium">Topic</th>
                  <th className="py-2 pr-4 font-medium">Unit</th>
                  <th className="py-2 pr-4 font-medium">Materials</th>
                  <th className="py-2 pr-4 font-medium">PYQ hits</th>
                  <th className="py-2 font-medium">Coverage</th>
                </tr>
              </thead>
              <tbody>
                {previewCoverage.map((row) => (
                  <tr key={`${row.unitNumber}-${row.topic}`} className="border-b last:border-b-0" style={{ borderColor: "var(--border)" }}>
                    <td className="py-2.5 pr-4 font-medium" style={{ color: "var(--text-strong)" }}>
                      {row.topic}
                    </td>
                    <td className="py-2.5 pr-4 font-mono" style={{ color: "var(--text-muted)" }}>
                      U{row.unitNumber}
                    </td>
                    <td className="py-2.5 pr-4 font-mono">{row.materialCount}</td>
                    <td className="py-2.5 pr-4 font-mono">{row.pyqCount}</td>
                    <td className="py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-24 overflow-hidden rounded-full" style={{ background: "var(--surface-hover)" }}>
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${row.coveragePercent}%`,
                              background:
                                row.status === "strong"
                                  ? "var(--pastel-green-fg)"
                                  : row.status === "moderate"
                                    ? "var(--pastel-yellow-fg)"
                                    : "var(--pastel-red-fg)",
                            }}
                          />
                        </div>
                        <span className="font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                          {row.coveragePercent}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Recent Uploads + Subtle Contribute Callout */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
              Latest Additions
            </p>
            <h2
              className="mt-0.5 text-2xl font-normal tracking-[-0.02em]"
              style={{ fontFamily: "var(--font-serif)", color: "var(--text-strong)" }}
            >
              Recently shared coursework
            </h2>
          </div>
          <Link
            href="/upload"
            className="btn-secondary inline-flex h-8 items-center gap-1.5 px-3 text-xs font-medium"
          >
            <CloudArrowUp size={14} weight="bold" />
            Share a file or link
          </Link>
        </div>

        <p className="text-xs" style={{ color: "var(--text-muted)" }}>
          Sharing your notes or past papers helps classmates during exams and quietly lists your
          name on the contributors page if you choose to post publicly.
        </p>

        <div className="space-y-2.5">
          {recent.slice(0, 5).map((item) => (
            <ResourceRow
              key={item.id}
              resource={item}
              subjectLabel={subjectMap.get(item.subjectId)}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
