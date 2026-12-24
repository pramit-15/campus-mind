"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { ArrowUp, CloudArrowUp, Plus } from "@phosphor-icons/react";
import type { ResourceRequest, ResourceType, Subject } from "@/types";
import { RESOURCE_TYPE_META } from "@/lib/badges";

interface RequestsBoardProps {
  initialRequests: ResourceRequest[];
  subjects: Subject[];
}

export function RequestsBoard({ initialRequests, subjects }: RequestsBoardProps) {
  const { data: session } = useSession();
  const [requests, setRequests] = useState(initialRequests);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const [resourceType, setResourceType] = useState<ResourceType>("notes");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [votedIds, setVotedIds] = useState<Record<string, boolean>>({});

  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  useEffect(() => {
    try {
      const raw = localStorage.getItem("cm-request-votes");
      if (raw) setVotedIds(JSON.parse(raw) as Record<string, boolean>);
    } catch {
      // ignore malformed local state
    }
  }, []);

  const persistVotes = (next: Record<string, boolean>) => {
    setVotedIds(next);
    try {
      localStorage.setItem("cm-request-votes", JSON.stringify(next));
    } catch {
      // ignore storage restrictions
    }
  };

  const getVoterId = () => {
    try {
      const existing = localStorage.getItem("cm-voter-id");
      if (existing) return existing;
      const fresh = Math.random().toString(36).slice(2, 12);
      localStorage.setItem("cm-voter-id", fresh);
      return fresh;
    } catch {
      return "browser";
    }
  };

  const handleUpvote = async (id: string) => {
    const res = await fetch("/api/requests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, voterId: getVoterId() }),
    });
    if (res.ok) {
      const data = (await res.json()) as { request: ResourceRequest; upvoted?: boolean };
      setRequests((prev) =>
        prev
          .map((item) => (item.id === id ? data.request : item))
          .sort((a, b) => b.upvoteCount - a.upvoteCount)
      );
      if (typeof data.upvoted === "boolean") {
        persistVotes({ ...votedIds, [id]: data.upvoted });
      }
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const res = await fetch("/api/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, details, subjectId, resourceType, isAnonymous }),
    });
    const data = (await res.json()) as { error?: string; request?: ResourceRequest };
    setSubmitting(false);
    if (!res.ok) {
      setError(data.error ?? "Could not create request.");
      return;
    }
    if (data.request) {
      setRequests((prev) => [data.request!, ...prev]);
      setTitle("");
      setDetails("");
      setShowForm(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
            Community Wishlist
          </p>
          <h1
            className="text-3xl font-normal tracking-[-0.025em]"
            style={{ fontFamily: "var(--font-serif)", color: "var(--text-strong)" }}
          >
            Request missing notes & PYQs
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="btn-primary inline-flex h-9 items-center justify-center gap-1.5 px-3.5 text-xs font-medium"
        >
          <Plus size={14} weight="bold" />
          New request
        </button>
      </div>

      {showForm && (
        <div className="surface-card p-5">
          {!session?.user ? (
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Please{" "}
              <Link href="/signin?callbackUrl=/requests" className="underline" style={{ color: "var(--text-strong)" }}>
                sign in
              </Link>{" "}
              to post a request. Browsing and upvoting stay open to everyone.
            </p>
          ) : (
            <form onSubmit={handleCreate} className="space-y-3">
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="What note, lab manual, or PYQ do you need?"
                className="input-field h-9 w-full px-3 text-sm"
              />
              <textarea
                rows={2}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Optional unit, exam year, or faculty detail"
                className="input-field w-full px-3 py-2 text-xs"
              />
              <div className="grid gap-2 sm:grid-cols-2">
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="input-field h-9 px-2.5 text-xs"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      Sem {s.semester} · {s.code} — {s.name}
                    </option>
                  ))}
                </select>
                <select
                  value={resourceType}
                  onChange={(e) => setResourceType(e.target.value as ResourceType)}
                  className="input-field h-9 px-2.5 text-xs"
                >
                  <option value="notes">Lecture Notes</option>
                  <option value="handwritten">Handwritten Notes</option>
                  <option value="pyq">PYQ Paper</option>
                  <option value="syllabus">Syllabus</option>
                  <option value="presentation">Slides (PPT)</option>
                  <option value="timetable">Timetable</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <label className="flex items-center gap-2 text-xs" style={{ color: "var(--text-muted)" }}>
                  <input
                    type="checkbox"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                    className="accent-neutral-900"
                  />
                  Hide my name publicly
                </label>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary h-8 px-4 text-xs font-medium disabled:opacity-60"
                >
                  {submitting ? "Posting..." : "Post request"}
                </button>
              </div>
              {error && <p className="text-xs" style={{ color: "var(--pastel-red-fg)" }}>{error}</p>}
            </form>
          )}
        </div>
      )}

      <div className="space-y-2.5">
        {requests.map((req) => {
          const subj = subjectMap.get(req.subjectId);
          const meta = RESOURCE_TYPE_META[req.resourceType];
          return (
            <div key={req.id} className="surface-card flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="badge-yellow rounded-full px-2 py-0.5 font-mono text-[10px] uppercase">
                    {meta?.shortLabel ?? req.resourceType}
                  </span>
                  <span className="rounded px-1.5 py-0.5 font-mono text-[10px]" style={{ background: "var(--surface-hover)", color: "var(--text-muted)" }}>
                    Sem {req.semester}
                  </span>
                  {subj && (
                    <Link href={`/subjects/${subj.id}`} className="font-mono text-[11px] hover:underline" style={{ color: "var(--text)" }}>
                      {subj.code} · {subj.name}
                    </Link>
                  )}
                </div>
                <h2 className="text-[15px] font-medium" style={{ color: "var(--text-strong)" }}>
                  {req.title}
                </h2>
                {req.details && (
                  <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
                    {req.details}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleUpvote(req.id)}
                  className="btn-secondary inline-flex h-8 items-center gap-1 px-2.5 font-mono text-xs"
                  style={{
                    background: votedIds[req.id] ? "var(--pastel-green-bg)" : undefined,
                    color: votedIds[req.id] ? "var(--pastel-green-fg)" : undefined,
                  }}
                  title={votedIds[req.id] ? "Remove your upvote" : "Upvote this request"}
                >
                  <ArrowUp size={13} weight="bold" />
                  {req.upvoteCount}
                </button>
                <Link
                  href={`/upload?subject=${req.subjectId}`}
                  className="btn-primary inline-flex h-8 items-center gap-1.5 px-3 text-xs font-medium"
                >
                  <CloudArrowUp size={13} weight="bold" />
                  Fulfill
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
