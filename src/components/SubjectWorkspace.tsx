"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  CloudArrowUp,
  WarningCircle,
  XCircle,
} from "@phosphor-icons/react";
import type { Branch, Resource, Subject, SubjectStudyPack } from "@/types";
import { ResourceRow } from "@/components/ResourceRow";
import { AiExtractedBadge } from "@/components/AiExtractedBadge";

interface SubjectWorkspaceProps {
  subject: Subject;
  branches: Branch[];
  initialResources: Resource[];
  studyPack: SubjectStudyPack;
}

type TabKey = "materials" | "coverage" | "pyqs" | "flashcards" | "quiz";

export function SubjectWorkspace({
  subject,
  branches,
  initialResources,
  studyPack,
}: SubjectWorkspaceProps) {
  const [tab, setTab] = useState<TabKey>("materials");
  const [unitFilter, setUnitFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [resources, setResources] = useState(initialResources);

  // Flashcards state
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Quiz state
  const [answers, setAnswers] = useState<Record<string, number>>({});

  const branchNames = subject.branchIds
    .map((id) => branches.find((b) => b.id === id)?.shortName)
    .filter(Boolean);

  const visibleResources = resources.filter((r) => {
    if (unitFilter !== "all" && String(r.unitNumber ?? "") !== unitFilter) return false;
    if (typeFilter !== "all" && r.resourceType !== typeFilter) return false;
    return true;
  });

  const currentCard = studyPack.flashcards[cardIndex];
  const quizScore = studyPack.practiceQuestions.reduce((acc, q) => {
    return acc + (answers[q.id] === q.correctIndex ? 1 : 0);
  }, 0);
  const answeredCount = Object.keys(answers).length;

  const tabs: { key: TabKey; label: string; ai?: boolean }[] = [
    { key: "materials", label: `Materials (${resources.length})` },
    { key: "coverage", label: "Coverage Map", ai: true },
    { key: "pyqs", label: "Topic PYQs", ai: true },
    { key: "flashcards", label: "Flashcards", ai: true },
    { key: "quiz", label: "Practice Exam", ai: true },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link
          href="/library"
          className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
          style={{ color: "var(--text-muted)" }}
        >
          <ArrowLeft size={13} weight="bold" /> Back to library
        </Link>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-xs font-semibold" style={{ color: "var(--text-strong)" }}>
                {subject.code}
              </span>
              <span
                className="rounded px-1.5 py-0.5 font-mono text-[10px]"
                style={{ background: "var(--surface-hover)", color: "var(--text-muted)" }}
              >
                Semester {subject.semester}
              </span>
              {subject.isCommonFirstYear ? (
                <span className="badge-green rounded-full px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide">
                  Year 1 Common
                </span>
              ) : (
                branchNames.map((b) => (
                  <span key={b} className="badge-blue rounded-full px-2 py-0.5 font-mono text-[10px]">
                    {b}
                  </span>
                ))
              )}
            </div>
            <h1
              className="text-3xl font-normal tracking-[-0.025em]"
              style={{ fontFamily: "var(--font-serif)", color: "var(--text-strong)" }}
            >
              {subject.name}
            </h1>
          </div>

          <Link
            href={`/upload?subject=${subject.id}`}
            className="btn-primary inline-flex h-9 shrink-0 items-center justify-center gap-1.5 px-3.5 text-xs font-medium"
          >
            <CloudArrowUp size={15} weight="bold" />
            Add resource
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto border-b pb-2" style={{ borderColor: "var(--border)" }}>
        {tabs.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors"
              style={{
                background: active ? "var(--accent-ink)" : "transparent",
                color: active ? "var(--accent-ink-fg)" : "var(--text-muted)",
              }}
            >
              {t.label}
              {t.ai && !active && (
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ background: "var(--pastel-yellow-fg)" }}
                  title="AI-extracted · Verify"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Materials */}
      {tab === "materials" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              className="input-field h-8 px-2.5 text-xs"
            >
              <option value="all">All units</option>
              {subject.units.map((u) => (
                <option key={u.number} value={String(u.number)}>
                  Unit {u.number}: {u.title}
                </option>
              ))}
            </select>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="input-field h-8 px-2.5 text-xs"
            >
              <option value="all">All types</option>
              <option value="notes">Notes</option>
              <option value="handwritten">Handwritten</option>
              <option value="pyq">PYQs</option>
              <option value="syllabus">Syllabus</option>
              <option value="presentation">Slides</option>
              <option value="timetable">Timetable</option>
              <option value="notice">Notice</option>
            </select>
          </div>

          {visibleResources.length === 0 ? (
            <div className="surface-card p-8 text-center text-sm" style={{ color: "var(--text-muted)" }}>
              No files uploaded for this filter yet. Be the first to add one.
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleResources.map((r) => (
                <ResourceRow
                  key={r.id}
                  resource={r}
                  onQuarantined={(id) =>
                    setResources((prev) => prev.filter((item) => item.id !== id))
                  }
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Coverage Map */}
      {tab === "coverage" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <AiExtractedBadge label="AI-extracted · Check info against official syllabus" />
            <span className="font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
              {studyPack.missingTopics.length} low-coverage gap(s) detected
            </span>
          </div>

          {studyPack.missingTopics.length > 0 && (
            <div
              className="rounded-lg border p-4 text-xs"
              style={{
                borderColor: "var(--pastel-red-bg)",
                background: "var(--pastel-red-bg)",
                color: "var(--pastel-red-fg)",
              }}
            >
              <p className="mb-1.5 flex items-center gap-1.5 font-medium">
                <WarningCircle size={15} weight="fill" />
                Topics needing more notes or solved examples
              </p>
              <p className="leading-relaxed">
                {studyPack.missingTopics.slice(0, 6).join(" · ")}
              </p>
            </div>
          )}

          <div className="surface-card overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b font-mono text-[10px] uppercase tracking-wider" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>
                  <th className="px-4 py-3 font-medium">Topic</th>
                  <th className="px-4 py-3 font-medium">Unit</th>
                  <th className="px-4 py-3 font-medium">Study materials</th>
                  <th className="px-4 py-3 font-medium">Previous questions</th>
                  <th className="px-4 py-3 font-medium">Coverage</th>
                </tr>
              </thead>
              <tbody>
                {studyPack.coverage.map((row) => (
                  <tr key={`${row.unitNumber}-${row.topic}`} className="border-b last:border-b-0" style={{ borderColor: "var(--border)" }}>
                    <td className="px-4 py-3 font-medium" style={{ color: "var(--text-strong)" }}>
                      {row.topic}
                    </td>
                    <td className="px-4 py-3 font-mono" style={{ color: "var(--text-muted)" }}>
                      U{row.unitNumber}
                    </td>
                    <td className="px-4 py-3 font-mono">{row.materialCount}</td>
                    <td className="px-4 py-3 font-mono">{row.pyqCount}</td>
                    <td className="px-4 py-3">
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
        </div>
      )}

      {/* TAB 3: Topic PYQs */}
      {tab === "pyqs" && (
        <div className="space-y-3">
          <AiExtractedBadge label="AI-extracted · Verify wording against original paper PDFs" />
          <div className="space-y-2.5">
            {studyPack.topicPyqs.map((q) => (
              <div key={q.id} className="surface-card space-y-2 p-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="badge-yellow rounded-full px-2 py-0.5 font-mono text-[10px] uppercase">
                    Unit {q.unitNumber} · {q.topic}
                  </span>
                  <span className="rounded px-1.5 py-0.5 font-mono text-[10px]" style={{ background: "var(--surface-hover)", color: "var(--text-muted)" }}>
                    {q.examYear} · {q.marks} marks
                  </span>
                  <span className="badge-blue rounded-full px-2 py-0.5 font-mono text-[10px]">
                    Seen {q.frequency}×
                  </span>
                </div>
                <p className="text-sm leading-relaxed" style={{ color: "var(--text-strong)" }}>
                  {q.question}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: Flashcards */}
      {tab === "flashcards" && currentCard && (
        <div className="mx-auto max-w-2xl space-y-4">
          <div className="flex items-center justify-between gap-2">
            <AiExtractedBadge />
            <span className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>
              Card {cardIndex + 1} / {studyPack.flashcards.length}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="surface-card animate-flip flex min-h-[210px] w-full flex-col justify-between p-6 text-left sm:p-8"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                Unit {currentCard.unitNumber} · {currentCard.topic}
              </span>
              <span
                className="rounded px-2 py-0.5 font-mono text-[10px]"
                style={{ background: "var(--surface-hover)", color: "var(--text-muted)" }}
              >
                {flipped ? "Answer" : "Prompt"}
              </span>
            </div>
            <p
              className="py-4 text-lg leading-relaxed sm:text-xl"
              style={{
                fontFamily: flipped ? "var(--font-sans)" : "var(--font-serif)",
                color: "var(--text-strong)",
              }}
            >
              {flipped ? currentCard.back : currentCard.front}
            </p>
            <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
              Tap card to flip
            </span>
          </button>

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                setCardIndex((i) => (i - 1 + studyPack.flashcards.length) % studyPack.flashcards.length);
                setFlipped(false);
              }}
              className="btn-secondary inline-flex h-9 items-center gap-1.5 px-3 text-xs font-medium"
            >
              <ArrowLeft size={13} weight="bold" /> Previous
            </button>
            <button
              type="button"
              onClick={() => {
                setCardIndex((i) => (i + 1) % studyPack.flashcards.length);
                setFlipped(false);
              }}
              className="btn-primary inline-flex h-9 items-center gap-1.5 px-3 text-xs font-medium"
            >
              Next <ArrowRight size={13} weight="bold" />
            </button>
          </div>
        </div>
      )}

      {/* TAB 5: Practice Exam */}
      {tab === "quiz" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <AiExtractedBadge />
            <span className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>
              Score: {quizScore} / {studyPack.practiceQuestions.length} ({answeredCount} answered)
            </span>
          </div>

          <div className="space-y-3">
            {studyPack.practiceQuestions.map((q, idx) => {
              const chosen = answers[q.id];
              const isAnswered = chosen !== undefined;
              return (
                <div key={q.id} className="surface-card space-y-3 p-4 sm:p-5">
                  <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                    <span>Q{idx + 1}</span>
                    <span>·</span>
                    <span>Unit {q.unitNumber}</span>
                    <span>·</span>
                    <span>{q.topic}</span>
                  </div>
                  <p className="text-sm font-medium leading-relaxed" style={{ color: "var(--text-strong)" }}>
                    {q.question}
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {q.options.map((opt, optIdx) => {
                      const picked = chosen === optIdx;
                      const correct = optIdx === q.correctIndex;
                      let bg = "var(--surface-subtle)";
                      let border = "var(--border)";
                      if (isAnswered && correct) {
                        bg = "var(--pastel-green-bg)";
                        border = "var(--pastel-green-fg)";
                      } else if (isAnswered && picked && !correct) {
                        bg = "var(--pastel-red-bg)";
                        border = "var(--pastel-red-fg)";
                      }
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                          className="flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-xs transition-colors"
                          style={{ background: bg, borderColor: border, color: "var(--text-strong)" }}
                        >
                          <span>{opt}</span>
                          {isAnswered && correct && <CheckCircle size={14} weight="fill" style={{ color: "var(--pastel-green-fg)" }} />}
                          {isAnswered && picked && !correct && <XCircle size={14} weight="fill" style={{ color: "var(--pastel-red-fg)" }} />}
                        </button>
                      );
                    })}
                  </div>
                  {isAnswered && (
                    <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
                      {q.explanation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
