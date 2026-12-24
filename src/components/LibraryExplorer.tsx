"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Books, MagnifyingGlass } from "@phosphor-icons/react";
import type { Branch, Resource, Subject } from "@/types";
import { ResourceRow } from "@/components/ResourceRow";

interface LibraryExplorerProps {
  branches: Branch[];
  subjects: Subject[];
  initialResources: Resource[];
  initialBranch?: string;
  initialSemester?: string;
  initialQuery?: string;
  initialView?: string;
}

export function LibraryExplorer({
  branches,
  subjects,
  initialResources,
  initialBranch = "all",
  initialSemester = "all",
  initialQuery = "",
  initialView = "",
}: LibraryExplorerProps) {
  const [branch, setBranch] = useState(initialBranch);
  const [semester, setSemester] = useState(
    initialView === "first-year" ? "1" : initialSemester
  );
  const [resourceType, setResourceType] = useState("all");
  const [query, setQuery] = useState(initialQuery);
  const [resources, setResources] = useState(initialResources);
  const [activeTab, setActiveTab] = useState<"subjects" | "files">(
    initialQuery ? "files" : "subjects"
  );

  const subjectMap = useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects]
  );

  const isFirstYear = semester === "1" || semester === "2";

  const filteredSubjects = useMemo(() => {
    return subjects.filter((s) => {
      if (semester !== "all" && s.semester !== Number(semester)) return false;
      if (!isFirstYear && branch !== "all" && !s.isCommonFirstYear) {
        if (!s.branchIds.includes(branch)) return false;
      }
      if (query.trim()) {
        const q = query.toLowerCase();
        const hay = `${s.code} ${s.name} ${s.units.map((u) => u.title + " " + u.topics.join(" ")).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [subjects, semester, branch, query, isFirstYear]);

  const filteredResources = useMemo(() => {
    return resources.filter((r) => {
      if (semester !== "all" && r.semester !== Number(semester)) return false;
      if (!isFirstYear && branch !== "all" && r.semester > 2 && r.branchIds.length > 0) {
        if (!r.branchIds.includes(branch)) return false;
      }
      if (resourceType !== "all" && r.resourceType !== resourceType) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        const subj = subjectMap.get(r.subjectId);
        const hay = `${r.title} ${r.description} ${r.fileName} ${r.topics.join(" ")} ${subj?.code ?? ""} ${subj?.name ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [resources, semester, branch, resourceType, query, isFirstYear, subjectMap]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
            BIT Durg Digital Library
          </p>
          <h1
            className="mt-0.5 text-3xl font-normal tracking-[-0.025em]"
            style={{ fontFamily: "var(--font-serif)", color: "var(--text-strong)" }}
          >
            Browse subjects & shared files
          </h1>
        </div>
        <div className="inline-flex rounded-md border p-0.5" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
          <button
            type="button"
            onClick={() => setActiveTab("subjects")}
            className="rounded px-3 py-1.5 text-xs font-medium transition-colors"
            style={{
              background: activeTab === "subjects" ? "var(--surface-hover)" : "transparent",
              color: activeTab === "subjects" ? "var(--text-strong)" : "var(--text-muted)",
            }}
          >
            Subjects ({filteredSubjects.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("files")}
            className="rounded px-3 py-1.5 text-xs font-medium transition-colors"
            style={{
              background: activeTab === "files" ? "var(--surface-hover)" : "transparent",
              color: activeTab === "files" ? "var(--text-strong)" : "var(--text-muted)",
            }}
          >
            All Files ({filteredResources.length})
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="surface-card space-y-3 p-4">
        <div className="relative">
          <MagnifyingGlass
            size={15}
            weight="bold"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
            style={{ color: "var(--text-muted)" }}
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by subject code, title, topic, or exam year..."
            className="input-field h-9 w-full pl-9 pr-3 text-xs sm:text-sm"
          />
        </div>

        <div className="grid gap-2 sm:grid-cols-3">
          <select
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
            className="input-field h-9 px-2.5 text-xs"
            aria-label="Filter by semester"
          >
            <option value="all">All semesters (1–8)</option>
            <option value="1">Semester 1 (Year 1 Common)</option>
            <option value="2">Semester 2 (Year 1 Common)</option>
            <option value="3">Semester 3</option>
            <option value="4">Semester 4</option>
            <option value="5">Semester 5</option>
            <option value="6">Semester 6</option>
            <option value="7">Semester 7</option>
            <option value="8">Semester 8</option>
          </select>

          <select
            value={isFirstYear ? "all" : branch}
            disabled={isFirstYear}
            onChange={(e) => setBranch(e.target.value)}
            className="input-field h-9 px-2.5 text-xs disabled:opacity-50"
            aria-label="Filter by branch"
          >
            <option value="all">
              {isFirstYear ? "Common across all branches" : "All branches (Sem 3–8)"}
            </option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.shortName} — {b.name}
              </option>
            ))}
          </select>

          <select
            value={resourceType}
            onChange={(e) => {
              setResourceType(e.target.value);
              setActiveTab("files");
            }}
            className="input-field h-9 px-2.5 text-xs"
            aria-label="Filter by resource type"
          >
            <option value="all">All resource types</option>
            <option value="notes">Lecture Notes</option>
            <option value="handwritten">Handwritten Notes</option>
            <option value="pyq">Previous Year Papers (PYQ)</option>
            <option value="syllabus">Official Syllabus</option>
            <option value="presentation">Faculty Slides (PPT)</option>
            <option value="timetable">Timetable</option>
            <option value="notice">Notice / Circular</option>
          </select>
        </div>
      </div>

      {/* Results */}
      {activeTab === "subjects" ? (
        filteredSubjects.length === 0 ? (
          <div className="surface-card p-8 text-center text-sm" style={{ color: "var(--text-muted)" }}>
            No subjects match these filters. Try switching semester or clearing search.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredSubjects.map((s) => {
              const fileCount = resources.filter((r) => r.subjectId === s.id).length;
              const isShared = !s.isCommonFirstYear && s.branchIds.length > 1;
              return (
                <Link
                  key={s.id}
                  href={`/subjects/${s.id}`}
                  className="surface-card surface-card-hover group flex flex-col justify-between gap-4 p-4"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] font-semibold" style={{ color: "var(--text-strong)" }}>
                        {s.code}
                      </span>
                      <span
                        className="rounded px-1.5 py-0.5 font-mono text-[10px]"
                        style={{ background: "var(--surface-hover)", color: "var(--text-muted)" }}
                      >
                        Sem {s.semester}
                      </span>
                      {s.isCommonFirstYear && (
                        <span className="badge-green rounded-full px-2 py-0.5 font-mono text-[9px] uppercase tracking-wide">
                          Year 1 Common
                        </span>
                      )}
                      {isShared && (
                        <span className="badge-blue rounded-full px-2 py-0.5 font-mono text-[9px] uppercase tracking-wide">
                          Shared · {s.branchIds.length} branches
                        </span>
                      )}
                    </div>
                    <h3 className="text-[15px] font-medium leading-snug" style={{ color: "var(--text-strong)" }}>
                      {s.name}
                    </h3>
                    <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                      {s.units.length} units · {s.credits} credits
                    </p>
                  </div>

                  <div className="flex items-center justify-between border-t pt-2.5 text-xs" style={{ borderColor: "var(--border)" }}>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                      <Books size={13} weight="bold" />
                      {fileCount} {fileCount === 1 ? "file" : "files"}
                    </span>
                    <ArrowRight size={14} weight="bold" className="transition-transform group-hover:translate-x-0.5" style={{ color: "var(--text-muted)" }} />
                  </div>
                </Link>
              );
            })}
          </div>
        )
      ) : filteredResources.length === 0 ? (
        <div className="surface-card p-8 text-center text-sm" style={{ color: "var(--text-muted)" }}>
          No published files match these filters yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredResources.map((r) => {
            const subj = subjectMap.get(r.subjectId);
            return (
              <ResourceRow
                key={r.id}
                resource={r}
                subjectLabel={subj ? `${subj.code} · ${subj.name}` : undefined}
                onQuarantined={(id) =>
                  setResources((prev) => prev.filter((item) => item.id !== id))
                }
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
