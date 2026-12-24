"use client";

import { useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  CheckCircle,
  CloudArrowUp,
  EyeSlash,
  LinkSimple,
  ShieldWarning,
  Sparkle,
} from "@phosphor-icons/react";
import type { ResourceType, Subject } from "@/types";
import { AiExtractedBadge } from "@/components/AiExtractedBadge";
import { formatBytes } from "@/lib/format";

interface UploadFormProps {
  subjects: Subject[];
  defaultSubjectId?: string;
  storageInfo: {
    uploadthingConfigured: boolean;
    vercelBlobConfigured: boolean;
    combinedDirectLimitBytes: number;
  };
  aiMode: string;
}

async function compressImageIfNeeded(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size <= 700 * 1024) return file;
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const maxDim = 1800;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          URL.revokeObjectURL(url);
          if (!blob || blob.size >= file.size) {
            resolve(file);
          } else {
            resolve(new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), { type: "image/jpeg" }));
          }
        },
        "image/jpeg",
        0.78
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

export function UploadForm({
  subjects,
  defaultSubjectId,
  storageInfo,
  aiMode,
}: UploadFormProps) {
  const { data: session, status } = useSession();

  const [mode, setMode] = useState<"file" | "link">("file");
  const [file, setFile] = useState<File | null>(null);
  const [externalUrl, setExternalUrl] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [storagePreference, setStoragePreference] = useState<"auto" | "uploadthing" | "vercel_blob">("auto");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subjectId, setSubjectId] = useState(defaultSubjectId || subjects[0]?.id || "");
  const [resourceType, setResourceType] = useState<ResourceType>("notes");
  const [unitNumber, setUnitNumber] = useState("");
  const [academicYear, setAcademicYear] = useState("2025-26");
  const [examSession, setExamSession] = useState("");
  const [facultyName, setFacultyName] = useState("");
  const [topics, setTopics] = useState("");

  const [isAnonymous, setIsAnonymous] = useState(false);
  const [linkedin, setLinkedin] = useState("");
  const [github, setGithub] = useState("");
  const [instagram, setInstagram] = useState("");
  const [confirmedCoursework, setConfirmedCoursework] = useState(false);

  const [autoTagLoading, setAutoTagLoading] = useState(false);
  const [autoTagNote, setAutoTagNote] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    message: string;
    routingReason: string;
    status: string;
    subjectId: string;
    aiReason: string;
    aiConfidence: number;
  } | null>(null);

  const selectedSubject = subjects.find((s) => s.id === subjectId);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    const processed = await compressImageIfNeeded(picked);
    setFile(processed);
    if (!title) {
      setTitle(picked.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "));
    }
  };

  const handleAutoTag = async () => {
    setAutoTagLoading(true);
    setAutoTagNote(null);
    const fd = new FormData();
    fd.append("fileName", file?.name ?? externalUrl);
    fd.append("title", title);
    if (file) fd.append("file", file);

    try {
      const res = await fetch("/api/ai/autotag", { method: "POST", body: fd });
      const data = (await res.json()) as {
        subjectId?: string;
        unitNumber?: number | null;
        resourceType?: ResourceType;
        academicYear?: string;
        examSession?: string;
        suggestedTitle?: string;
        topics?: string[];
        aiNote?: string;
      };
      if (data.subjectId) setSubjectId(data.subjectId);
      if (data.unitNumber) setUnitNumber(String(data.unitNumber));
      if (data.resourceType) setResourceType(data.resourceType);
      if (data.academicYear) setAcademicYear(data.academicYear);
      if (data.examSession) setExamSession(data.examSession);
      if (data.suggestedTitle && !title) setTitle(data.suggestedTitle);
      if (data.topics?.length) setTopics(data.topics.join(", "));
      setAutoTagNote(data.aiNote ?? "Tags suggested — please verify before publishing.");
    } catch {
      setAutoTagNote("Could not auto-tag right now. Please select tags manually.");
    } finally {
      setAutoTagLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setResult(null);

    const fd = new FormData();
    fd.append("title", title);
    fd.append("description", description);
    fd.append("subjectId", subjectId);
    fd.append("resourceType", resourceType);
    fd.append("unitNumber", unitNumber);
    fd.append("academicYear", academicYear);
    fd.append("examSession", examSession);
    fd.append("facultyName", facultyName);
    fd.append("topics", topics);
    fd.append("isAnonymous", String(isAnonymous));
    fd.append("confirmedCoursework", String(confirmedCoursework));
    fd.append("storagePreference", storagePreference);
    if (!isAnonymous) {
      fd.append("linkedin", linkedin);
      fd.append("github", github);
      fd.append("instagram", instagram);
    }
    if (mode === "file" && file) fd.append("file", file);
    if (mode === "link") fd.append("externalUrl", externalUrl);
    if (sourceUrl.trim()) fd.append("sourceUrl", sourceUrl.trim());

    const res = await fetch("/api/resources", { method: "POST", body: fd });
    const data = (await res.json()) as {
      error?: string;
      message?: string;
      routingReason?: string;
      resource?: { status: string; subjectId: string };
      aiCheck?: { reason: string; confidence: number };
    };
    setSubmitting(false);

    if (!res.ok) {
      setError(data.error ?? "Upload failed.");
      return;
    }

    setResult({
      message: data.message ?? "Uploaded.",
      routingReason: data.routingReason ?? "",
      status: data.resource?.status ?? "published",
      subjectId: data.resource?.subjectId ?? subjectId,
      aiReason: data.aiCheck?.reason ?? "",
      aiConfidence: data.aiCheck?.confidence ?? 0,
    });
  };

  if (status === "loading") {
    return (
      <div className="surface-card p-8 text-center text-sm" style={{ color: "var(--text-muted)" }}>
        Checking sign-in status...
      </div>
    );
  }

  if (!session?.user) {
    return (
      <div className="surface-card mx-auto max-w-xl space-y-4 p-6 sm:p-8">
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-md" style={{ background: "var(--surface-hover)" }}>
          <ShieldWarning size={20} weight="bold" />
        </div>
        <h2
          className="text-2xl font-normal tracking-[-0.02em]"
          style={{ fontFamily: "var(--font-serif)", color: "var(--text-strong)" }}
        >
          Sign in required to upload
        </h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
          Browsing, searching, and downloading are completely open without an account. To upload
          material, you need a quick sign-in so every uploader stays accountable and we can keep
          spam off CampusMind.
        </p>
        <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
          Once signed in, you can still choose to <strong>hide your name publicly</strong> when
          uploading (anonymous posts are excluded from the Contributors leaderboard, while
          moderators can still see your account privately).
        </p>
        <Link href="/signin?callbackUrl=/upload" className="btn-primary inline-flex h-10 items-center px-4 text-sm font-medium">
          Sign in to continue
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Subtle header note about recognition without being loud */}
      <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
        Every contribution is checked by AI for coursework relevance before going live. Sharing
        with your name quietly adds your profile to the contributors list.
      </p>

      {/* Hybrid storage mode */}
      <div className="surface-card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-md border p-0.5" style={{ borderColor: "var(--border)", background: "var(--surface-subtle)" }}>
            <button
              type="button"
              onClick={() => setMode("file")}
              className="inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium"
              style={{
                background: mode === "file" ? "var(--surface)" : "transparent",
                color: mode === "file" ? "var(--text-strong)" : "var(--text-muted)",
              }}
            >
              <CloudArrowUp size={14} weight="bold" />
              Direct file upload
            </button>
            <button
              type="button"
              onClick={() => setMode("link")}
              className="inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium"
              style={{
                background: mode === "link" ? "var(--surface)" : "transparent",
                color: mode === "link" ? "var(--text-strong)" : "var(--text-muted)",
              }}
            >
              <LinkSimple size={14} weight="bold" />
              External link (Drive / official)
            </button>
          </div>
          <span className="font-mono text-[10px]" style={{ color: "var(--text-muted)" }}>
            Hybrid pool: UploadThing (2 GB) + Vercel Blob (1 GB)
          </span>
        </div>

        {mode === "file" ? (
          <div className="space-y-3">
            <label
              className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-7 text-center transition-colors"
              style={{ borderColor: "var(--border-strong)", background: "var(--surface-subtle)" }}
            >
              <CloudArrowUp size={24} weight="regular" style={{ color: "var(--text-muted)" }} />
              <div className="space-y-0.5">
                <p className="text-sm font-medium" style={{ color: "var(--text-strong)" }}>
                  {file ? file.name : "Select PDF, image, PPTX, DOCX, or timetable photo"}
                </p>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  {file
                    ? `${formatBytes(file.size)} · Ready to upload`
                    : "Max 15 MB per file · Phone photos are auto-compressed to save free storage"}
                </p>
              </div>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp,.ppt,.pptx,.doc,.docx,.txt"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>

            <div className="space-y-1.5">
              <label className="text-xs font-medium" style={{ color: "var(--text-strong)" }}>
                Optional official college / source link (opens in a new tab alongside Download)
              </label>
              <input
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://bitdurg.ac.in/... or https://csvtu.ac.in/..."
                className="input-field h-9 w-full px-3 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span style={{ color: "var(--text-muted)" }}>Storage routing:</span>
                <select
                  value={storagePreference}
                  onChange={(e) => setStoragePreference(e.target.value as typeof storagePreference)}
                  className="input-field h-7 px-2 font-mono text-[11px]"
                >
                  <option value="auto">Auto hybrid (UploadThing → Vercel Blob)</option>
                  <option value="uploadthing">UploadThing (2 GB pool)</option>
                  <option value="vercel_blob">Vercel Blob (1 GB pool)</option>
                </select>
              </div>
              <span className="font-mono text-[10px]" style={{ color: "var(--text-muted)" }}>
                Pool: {storageInfo.uploadthingConfigured ? "UT live" : "UT ready"} ·{" "}
                {storageInfo.vercelBlobConfigured ? "Blob live" : "Blob ready"}
              </span>
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            <label className="text-xs font-medium" style={{ color: "var(--text-strong)" }}>
              Shareable Google Drive, OneDrive, or official BIT Durg / CSVTU link
            </label>
            <input
              type="url"
              value={externalUrl}
              onChange={(e) => setExternalUrl(e.target.value)}
              placeholder="https://drive.google.com/file/d/... or https://bitdurg.ac.in/..."
              className="input-field h-10 w-full px-3 text-sm"
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3" style={{ borderColor: "var(--border)" }}>
          <button
            type="button"
            onClick={handleAutoTag}
            disabled={autoTagLoading || (!file && !title && !externalUrl)}
            className="btn-secondary inline-flex h-8 items-center gap-1.5 px-3 text-xs font-medium disabled:opacity-50"
          >
            <Sparkle size={13} weight="fill" />
            {autoTagLoading ? "Reading heading..." : "AI auto-tag from heading / filename"}
          </button>
          <span className="font-mono text-[10px]" style={{ color: "var(--text-muted)" }}>
            Validator: {aiMode === "gemini-flash" ? "Gemini AI" : "Local AI heuristic"}
          </span>
        </div>

        {autoTagNote && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <AiExtractedBadge />
            <span style={{ color: "var(--text-muted)" }}>{autoTagNote}</span>
          </div>
        )}
      </div>

      {/* Metadata fields */}
      <div className="surface-card space-y-4 p-5">
        <div className="space-y-1.5">
          <label className="text-xs font-medium" style={{ color: "var(--text-strong)" }}>
            Resource title *
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. IT701 Unit 3 Neural Networks Backprop Notes"
            className="input-field h-9 w-full px-3 text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium" style={{ color: "var(--text-strong)" }}>
            Short description
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Which topics, faculty notes, or exam session does this cover?"
            className="input-field w-full px-3 py-2 text-sm"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-medium" style={{ color: "var(--text-strong)" }}>
              Subject *
            </label>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="input-field h-9 w-full px-2.5 text-xs"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  Sem {s.semester} · {s.code} — {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium" style={{ color: "var(--text-strong)" }}>
              Resource type *
            </label>
            <select
              value={resourceType}
              onChange={(e) => setResourceType(e.target.value as ResourceType)}
              className="input-field h-9 w-full px-2.5 text-xs"
            >
              <option value="notes">Lecture Notes</option>
              <option value="handwritten">Handwritten Notes</option>
              <option value="pyq">Previous Year Question Paper (PYQ)</option>
              <option value="syllabus">Official Syllabus</option>
              <option value="presentation">Faculty Slides (PPT)</option>
              <option value="timetable">Timetable</option>
              <option value="notice">Notice / Circular</option>
            </select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium" style={{ color: "var(--text-strong)" }}>
              Unit (optional)
            </label>
            <select
              value={unitNumber}
              onChange={(e) => setUnitNumber(e.target.value)}
              className="input-field h-9 w-full px-2.5 text-xs"
            >
              <option value="">All units / General</option>
              {(selectedSubject?.units ?? []).map((u) => (
                <option key={u.number} value={String(u.number)}>
                  Unit {u.number}: {u.title}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium" style={{ color: "var(--text-strong)" }}>
              Academic year
            </label>
            <input
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              placeholder="2025-26"
              className="input-field h-9 w-full px-2.5 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium" style={{ color: "var(--text-strong)" }}>
              Exam session / Faculty
            </label>
            <input
              value={resourceType === "pyq" ? examSession : facultyName}
              onChange={(e) =>
                resourceType === "pyq"
                  ? setExamSession(e.target.value)
                  : setFacultyName(e.target.value)
              }
              placeholder={resourceType === "pyq" ? "Nov-Dec 2024" : "Optional faculty name"}
              className="input-field h-9 w-full px-2.5 text-xs"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium" style={{ color: "var(--text-strong)" }}>
            Topics covered (comma-separated, helps Coverage Map)
          </label>
          <input
            value={topics}
            onChange={(e) => setTopics(e.target.value)}
            placeholder="e.g. Backpropagation, Regularization and dropout"
            className="input-field h-9 w-full px-3 text-xs"
          />
        </div>
      </div>

      {/* Visibility & Accountability */}
      <div className="surface-card space-y-4 p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="flex items-center gap-1.5 text-sm font-medium" style={{ color: "var(--text-strong)" }}>
              <EyeSlash size={16} weight="bold" />
              Post anonymously (hide my name publicly)
            </p>
            <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
              If you hide your name, it will <strong>not</strong> appear on the Contributors
              leaderboard, badges, or public listings. Moderators can still view your signed-in
              account privately for accountability.
            </p>
          </div>
          <input
            type="checkbox"
            checked={isAnonymous}
            onChange={(e) => setIsAnonymous(e.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 accent-neutral-900"
          />
        </div>

        {!isAnonymous && (
          <div className="space-y-2 border-t pt-3" style={{ borderColor: "var(--border)" }}>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Optional profile links for your Contributors listing (all optional):
            </p>
            <div className="grid gap-2 sm:grid-cols-3">
              <input
                value={linkedin}
                onChange={(e) => setLinkedin(e.target.value)}
                placeholder="LinkedIn URL"
                className="input-field h-8 px-2.5 text-xs"
              />
              <input
                value={github}
                onChange={(e) => setGithub(e.target.value)}
                placeholder="GitHub URL"
                className="input-field h-8 px-2.5 text-xs"
              />
              <input
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                placeholder="Instagram URL"
                className="input-field h-8 px-2.5 text-xs"
              />
            </div>
          </div>
        )}

        <label className="flex items-start gap-2.5 border-t pt-3 text-xs" style={{ borderColor: "var(--border)", color: "var(--text-strong)" }}>
          <input
            type="checkbox"
            checked={confirmedCoursework}
            onChange={(e) => setConfirmedCoursework(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-neutral-900"
          />
          <span>
            I confirm this file is relevant BIT Durg / CSVTU coursework that I am authorized to
            share, and I understand irrelevant or abusive uploads may result in my account being
            removed.
          </span>
        </label>
      </div>

      {error && (
        <div className="badge-red rounded-md px-4 py-3 text-xs font-medium">{error}</div>
      )}

      {result && (
        <div
          className={`space-y-2 rounded-lg p-4 text-xs ${result.status === "published" ? "badge-green" : "badge-yellow"}`}
        >
          <p className="flex items-center gap-1.5 text-sm font-medium">
            <CheckCircle size={16} weight="fill" />
            {result.message}
          </p>
          <p>
            AI check ({result.aiConfidence}% confidence): {result.aiReason}
          </p>
          <p className="font-mono text-[11px] opacity-90">{result.routingReason}</p>
          <Link href={`/subjects/${result.subjectId}`} className="inline-block underline font-medium">
            Open subject workspace
          </Link>
        </div>
      )}

      <div className="flex items-center justify-end gap-2">
        <button
          type="submit"
          disabled={submitting}
          className="btn-primary inline-flex h-10 items-center gap-2 px-5 text-sm font-medium disabled:opacity-60"
        >
          <CloudArrowUp size={16} weight="bold" />
          {submitting ? "Running AI check & uploading..." : "Validate & publish"}
        </button>
      </div>
    </form>
  );
}
