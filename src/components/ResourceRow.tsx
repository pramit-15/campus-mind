"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import {
  ArrowSquareOut,
  ArrowUp,
  CheckCircle,
  DownloadSimple,
  Flag,
  UserCheck,
  X,
} from "@phosphor-icons/react";
import type { Resource } from "@/types";
import { RESOURCE_TYPE_META } from "@/lib/badges";
import { formatBytes } from "@/lib/format";

interface ResourceRowProps {
  resource: Resource;
  subjectLabel?: string;
  onQuarantined?: (id: string) => void;
}

const TONE_CLASS: Record<string, string> = {
  blue: "badge-blue",
  yellow: "badge-yellow",
  green: "badge-green",
  red: "badge-red",
};

export function ResourceRow({ resource, subjectLabel, onQuarantined }: ResourceRowProps) {
  const { data: session } = useSession();
  const [upvotes, setUpvotes] = useState(resource.upvoteCount);
  const [upvoted, setUpvoted] = useState(false);
  const [downloads, setDownloads] = useState(resource.downloadCount);
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState("irrelevant");
  const [details, setDetails] = useState("");
  const [reportStatus, setReportStatus] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Count one view per browser session per resource so library activity reflects real visits.
  useEffect(() => {
    const key = `cm-viewed-${resource.id}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // Ignore storage restrictions; still record the view below.
    }
    void fetch(`/api/resources/${resource.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "view" }),
    }).catch(() => {
      // View tracking is best-effort.
    });
  }, [resource.id]);

  const meta = RESOURCE_TYPE_META[resource.resourceType] ?? {
    label: resource.resourceType,
    shortLabel: resource.resourceType,
    tone: "blue",
  };

  const handleUpvote = async () => {
    let voterId = "local-browser";
    try {
      const existing = localStorage.getItem("cm-voter-id");
      if (existing) {
        voterId = existing;
      } else {
        voterId = Math.random().toString(36).slice(2, 12);
        localStorage.setItem("cm-voter-id", voterId);
      }
    } catch {
      // ignore
    }

    const res = await fetch(`/api/resources/${resource.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "upvote", voterId }),
    });
    if (res.ok) {
      const data = (await res.json()) as { upvoteCount: number; upvoted: boolean };
      setUpvotes(data.upvoteCount);
      setUpvoted(data.upvoted);
    }
  };

  const handleOpen = async () => {
    const res = await fetch(`/api/resources/${resource.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "download" }),
    });
    if (res.ok) {
      const data = (await res.json()) as { downloadCount: number };
      setDownloads(data.downloadCount);
    }
  };

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setReportStatus(null);
    const res = await fetch(`/api/resources/${resource.id}/report`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason, details }),
    });
    const data = (await res.json()) as { error?: string; message?: string; quarantined?: boolean };
    setSubmitting(false);
    if (!res.ok) {
      setReportStatus(data.error ?? "Could not submit report.");
      return;
    }
    setReportStatus(data.message ?? "Report submitted.");
    if (data.quarantined) {
      onQuarantined?.(resource.id);
    }
  };

  return (
    <div className="surface-card surface-card-hover p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wide ${TONE_CLASS[meta.tone]}`}
            >
              {meta.shortLabel}
            </span>
            {resource.unitNumber && (
              <span
                className="rounded px-1.5 py-0.5 font-mono text-[10px]"
                style={{ background: "var(--surface-hover)", color: "var(--text-muted)" }}
              >
                Unit {resource.unitNumber}
              </span>
            )}
            <span
              className="rounded px-1.5 py-0.5 font-mono text-[10px]"
              style={{ background: "var(--surface-hover)", color: "var(--text-muted)" }}
            >
              {resource.examSession ?? resource.academicYear}
            </span>
            {resource.isOfficial && (
              <span className="badge-green inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide">
                <CheckCircle size={10} weight="fill" />
                Official
              </span>
            )}
            {/* Subtle contributor flag only — no credit name clutter on document cards */}
            {!resource.isAnonymous && (
              <span
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px]"
                style={{ color: "var(--text-muted)" }}
                title="Student-contributed resource (credited on Contributors page)"
              >
                <UserCheck size={11} weight="bold" />
                Credited
              </span>
            )}
          </div>

          <h3 className="text-[15px] font-medium leading-snug" style={{ color: "var(--text-strong)" }}>
            {resource.title}
          </h3>
          <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
            {resource.description}
          </p>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
            {subjectLabel && (
              <Link href={`/subjects/${resource.subjectId}`} className="hover:underline" style={{ color: "var(--text)" }}>
                {subjectLabel}
              </Link>
            )}
            <span>{resource.storageProvider === "external_url" ? "External link" : formatBytes(resource.fileSizeBytes)}</span>
            <span>{downloads} downloads</span>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:flex-col sm:items-end">
          <div className="flex items-center gap-1.5">
            {resource.sourceUrl && resource.sourceUrl !== resource.fileUrl && (
              <a
                href={resource.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary inline-flex h-8 items-center gap-1.5 px-2.5 text-xs font-medium"
                title="Open official source link in a new tab"
              >
                <ArrowSquareOut size={13} weight="bold" />
                Live link
              </a>
            )}
            <a
              href={resource.fileUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleOpen}
              className="btn-primary inline-flex h-8 items-center gap-1.5 px-3 text-xs font-medium"
            >
              {resource.storageProvider === "external_url" ? (
                <>
                  <ArrowSquareOut size={13} weight="bold" />
                  Open link
                </>
              ) : (
                <>
                  <DownloadSimple size={13} weight="bold" />
                  Download
                </>
              )}
            </a>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleUpvote}
              className="btn-secondary inline-flex h-7 items-center gap-1 px-2 font-mono text-[11px]"
              style={{
                background: upvoted ? "var(--pastel-green-bg)" : undefined,
                color: upvoted ? "var(--pastel-green-fg)" : undefined,
              }}
              title="Mark as helpful"
            >
              <ArrowUp size={12} weight="bold" />
              {upvotes}
            </button>
            <button
              type="button"
              onClick={() => {
                setReportOpen((v) => !v);
                setReportStatus(null);
              }}
              className="btn-secondary inline-flex h-7 items-center gap-1 px-2 text-[11px]"
              title="Flag irrelevant or incorrect content"
            >
              <Flag size={12} weight="bold" />
            </button>
          </div>
        </div>
      </div>

      {reportOpen && (
        <div
          className="mt-3 rounded-md border p-3 text-xs"
          style={{ borderColor: "var(--border)", background: "var(--surface-subtle)" }}
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="font-medium" style={{ color: "var(--text-strong)" }}>
              Flag this resource
            </span>
            <button type="button" onClick={() => setReportOpen(false)} aria-label="Close">
              <X size={14} />
            </button>
          </div>
          {!session?.user ? (
            <p style={{ color: "var(--text-muted)" }}>
              Please{" "}
              <Link href="/signin" className="underline" style={{ color: "var(--text-strong)" }}>
                sign in
              </Link>{" "}
              to submit a report. After 3 reports, an item moves to a hidden review queue for moderators.
            </p>
          ) : (
            <form onSubmit={handleReport} className="space-y-2">
              <div className="grid gap-2 sm:grid-cols-2">
                <select
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="input-field h-8 px-2 text-xs"
                >
                  <option value="irrelevant">Irrelevant / not coursework</option>
                  <option value="spam">Spam or promotion</option>
                  <option value="wrong_subject">Wrong subject or unit</option>
                  <option value="incorrect_info">Incorrect or misleading info</option>
                  <option value="copyright">Unauthorized / leaked paper</option>
                </select>
                <input
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Optional note for moderator"
                  className="input-field h-8 px-2.5 text-xs"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                  3 reports move it to the hidden queue (never auto-deleted).
                </span>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary h-7 px-3 text-[11px] font-medium disabled:opacity-60"
                >
                  {submitting ? "Sending..." : "Submit report"}
                </button>
              </div>
              {reportStatus && (
                <p className="font-medium" style={{ color: "var(--pastel-yellow-fg)" }}>
                  {reportStatus}
                </p>
              )}
            </form>
          )}
        </div>
      )}
    </div>
  );
}
