"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  ArrowCounterClockwise,
  CheckCircle,
  Prohibit,
  ShieldCheck,
  Trash,
  WarningCircle,
} from "@phosphor-icons/react";
import type { ModerationLog, ReportItem, Resource, UserProfile } from "@/types";
import { formatBytes } from "@/lib/format";

interface QueueItem extends Resource {
  uploader?: { id: string; displayName: string; email: string; isBanned: boolean };
  reports: ReportItem[];
}

interface AdminConsoleProps {
  storageSummary: {
    uploadthingBytes: number;
    vercelBlobBytes: number;
    localBytes: number;
    externalLinksCount: number;
    uploadthingLimitBytes: number;
    vercelBlobLimitBytes: number;
  };
}

export function AdminConsole({ storageSummary }: AdminConsoleProps) {
  const { data: session, status } = useSession();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actor, setActor] = useState<UserProfile | null>(null);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [logs, setLogs] = useState<ModerationLog[]>([]);
  const [recentPublished, setRecentPublished] = useState<
    (Resource & { uploader?: { id: string; displayName: string; email: string; isBanned: boolean } })[]
  >([]);
  const [toast, setToast] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    const res = await fetch("/api/admin/queue");
    const data = (await res.json()) as {
      error?: string;
      actor?: UserProfile;
      queue?: QueueItem[];
      recentPublished?: typeof recentPublished;
      users?: UserProfile[];
      logs?: ModerationLog[];
    };
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "Moderator or Admin access required.");
      return;
    }
    setActor(data.actor ?? null);
    setQueue(data.queue ?? []);
    setRecentPublished(data.recentPublished ?? []);
    setUsers(data.users ?? []);
    setLogs(data.logs ?? []);
  };

  useEffect(() => {
    if (status === "authenticated") {
      void loadData();
    } else if (status === "unauthenticated") {
      setLoading(false);
    }
  }, [status]);

  const actOnResource = async (
    resourceId: string,
    action: "approve" | "restore" | "delete"
  ) => {
    const res = await fetch("/api/admin/queue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "resource", resourceId, action }),
    });
    if (res.ok) {
      setToast(`Resource ${action}d.`);
      await loadData();
    }
  };

  const toggleBan = async (targetUser: UserProfile) => {
    const res = await fetch("/api/admin/queue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "ban",
        targetUserId: targetUser.id,
        isBanned: !targetUser.isBanned,
        banReason: targetUser.isBanned ? "Ban lifted" : "Irrelevant/abusive upload policy violation",
      }),
    });
    if (res.ok) {
      setToast(targetUser.isBanned ? `Unbanned ${targetUser.displayName}.` : `Debarred ${targetUser.displayName}.`);
      await loadData();
    }
  };

  const toggleModeratorRole = async (targetUser: UserProfile) => {
    const nextRole = targetUser.role === "moderator" ? "student" : "moderator";
    const res = await fetch("/api/admin/queue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "role",
        targetUserId: targetUser.id,
        role: nextRole,
        moderatorScopes:
          nextRole === "moderator"
            ? [{ branchId: targetUser.branchId ?? "it", semester: targetUser.semester ?? 7 }]
            : [],
      }),
    });
    if (res.ok) {
      setToast(`Updated ${targetUser.displayName} role to ${nextRole}.`);
      await loadData();
    }
  };

  if (status === "loading" || loading) {
    return (
      <div className="surface-card p-8 text-center text-sm" style={{ color: "var(--text-muted)" }}>
        Loading moderation workspace...
      </div>
    );
  }

  if (!session?.user) {
    return (
      <div className="surface-card mx-auto max-w-xl space-y-4 p-6 sm:p-8">
        <ShieldCheck size={24} weight="bold" />
        <h2 className="text-2xl font-normal" style={{ fontFamily: "var(--font-serif)", color: "var(--text-strong)" }}>
          Moderator & Admin Console
        </h2>
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>
          Sign in with a Moderator or Admin account to review flagged uploads, inspect uploader
          identities (including anonymous posts), restore or delete files, and manage bans.
        </p>
        <Link href="/signin?callbackUrl=/admin" className="btn-primary inline-flex h-10 items-center px-4 text-sm font-medium">
          Sign in
        </Link>
      </div>
    );
  }

  if (error) {
    return (
      <div className="surface-card mx-auto max-w-xl space-y-3 p-6">
        <p className="text-sm font-medium" style={{ color: "var(--pastel-red-fg)" }}>
          {error}
        </p>
        <p className="text-xs" style={{ color: "var(--text-muted)" }}>
          Signed in as {session.user.email}. Only assigned branch/semester moderators and admins
          can access the hidden review queue.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
            {actor?.role === "admin" ? "Admin Console" : "Moderator Console"} · Accountability View
          </p>
          <h1
            className="text-3xl font-normal tracking-[-0.025em]"
            style={{ fontFamily: "var(--font-serif)", color: "var(--text-strong)" }}
          >
            Hidden review queue & safety
          </h1>
        </div>
        {toast && <span className="badge-green rounded-full px-3 py-1 text-xs font-medium">{toast}</span>}
      </div>

      {/* Hybrid storage utilization */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="surface-card p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
            UploadThing Pool (Primary)
          </p>
          <p className="mt-1 font-mono text-lg font-medium" style={{ color: "var(--text-strong)" }}>
            {formatBytes(storageSummary.uploadthingBytes)} / 2 GB
          </p>
        </div>
        <div className="surface-card p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
            Vercel Blob Pool (Spillover)
          </p>
          <p className="mt-1 font-mono text-lg font-medium" style={{ color: "var(--text-strong)" }}>
            {formatBytes(storageSummary.vercelBlobBytes)} / 1 GB
          </p>
        </div>
        <div className="surface-card p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
            External Links ($0 pool)
          </p>
          <p className="mt-1 font-mono text-lg font-medium" style={{ color: "var(--text-strong)" }}>
            {storageSummary.externalLinksCount} links
          </p>
        </div>
      </div>

      {/* Hidden queue: quarantined + AI-flagged */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-medium" style={{ color: "var(--text-strong)" }}>
          <WarningCircle size={18} weight="fill" style={{ color: "var(--pastel-red-fg)" }} />
          Hidden review queue ({queue.length})
        </h2>

        {queue.length === 0 ? (
          <div className="surface-card p-6 text-xs" style={{ color: "var(--text-muted)" }}>
            Queue is clear. Flagged uploads (3+ reports or AI review) appear here hidden from the public.
          </div>
        ) : (
          <div className="space-y-3">
            {queue.map((item) => (
              <div key={item.id} className="surface-card space-y-3 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={item.status === "quarantined" ? "badge-red rounded-full px-2 py-0.5 font-mono text-[10px] uppercase" : "badge-yellow rounded-full px-2 py-0.5 font-mono text-[10px] uppercase"}>
                        {item.status === "quarantined" ? `Quarantined · ${item.reportCount} reports` : "AI Held for Review"}
                      </span>
                      <span className="font-mono text-[10px]" style={{ color: "var(--text-muted)" }}>
                        Sem {item.semester} · AI {item.aiConfidence}%
                      </span>
                      {item.isAnonymous && (
                        <span className="rounded px-1.5 py-0.5 font-mono text-[10px]" style={{ background: "var(--surface-hover)", color: "var(--text-muted)" }}>
                          Publicly anonymous
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-medium" style={{ color: "var(--text-strong)" }}>
                      {item.title}
                    </h3>
                    <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                      {item.aiReason}
                    </p>
                    {item.uploader && (
                      <p className="font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                        Uploader (private): {item.uploader.displayName} ({item.uploader.email})
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => actOnResource(item.id, item.status === "quarantined" ? "restore" : "approve")}
                      className="btn-secondary inline-flex h-8 items-center gap-1 px-2.5 text-xs font-medium"
                    >
                      {item.status === "quarantined" ? <ArrowCounterClockwise size={13} weight="bold" /> : <CheckCircle size={13} weight="bold" />}
                      {item.status === "quarantined" ? "Restore live" : "Approve live"}
                    </button>
                    <button
                      type="button"
                      onClick={() => actOnResource(item.id, "delete")}
                      className="badge-red inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-medium"
                    >
                      <Trash size={13} weight="bold" />
                      Remove
                    </button>
                  </div>
                </div>

                {item.reports.length > 0 && (
                  <div className="rounded-md border p-2.5 text-[11px]" style={{ borderColor: "var(--border)", background: "var(--surface-subtle)" }}>
                    <p className="mb-1 font-medium" style={{ color: "var(--text-strong)" }}>
                      Reports ({item.reports.length}):
                    </p>
                    {item.reports.map((rep) => (
                      <p key={rep.id} style={{ color: "var(--text-muted)" }}>
                        · [{rep.reason}] {rep.details || "No extra note"}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Instant-remove live items */}
      <section className="space-y-3">
        <h2 className="text-lg font-medium" style={{ color: "var(--text-strong)" }}>
          Recently published (instant takedown)
        </h2>
        <div className="surface-card divide-y" style={{ borderColor: "var(--border)" }}>
          {recentPublished.slice(0, 8).map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-3 px-4 py-3 text-xs" style={{ borderColor: "var(--border)" }}>
              <div className="min-w-0">
                <p className="truncate font-medium" style={{ color: "var(--text-strong)" }}>
                  {r.title}
                </p>
                <p className="font-mono text-[10px]" style={{ color: "var(--text-muted)" }}>
                  Sem {r.semester} · Uploader: {r.uploader?.email ?? r.uploaderId}
                  {r.isAnonymous ? " (hidden publicly)" : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => actOnResource(r.id, "delete")}
                className="btn-secondary inline-flex h-7 shrink-0 items-center gap-1 px-2 text-[11px]"
              >
                <Trash size={12} weight="bold" /> Delete
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* User Management & Bans (Admin only) */}
      {actor?.role === "admin" && (
        <section className="space-y-3">
          <h2 className="text-lg font-medium" style={{ color: "var(--text-strong)" }}>
            Accounts, moderators & bans
          </h2>
          <div className="surface-card divide-y" style={{ borderColor: "var(--border)" }}>
            {users.map((u) => (
              <div key={u.id} className="flex flex-col gap-2 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between" style={{ borderColor: "var(--border)" }}>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium" style={{ color: "var(--text-strong)" }}>
                      {u.displayName}
                    </span>
                    <span className="rounded px-1.5 py-0.5 font-mono text-[10px] uppercase" style={{ background: "var(--surface-hover)", color: "var(--text-muted)" }}>
                      {u.role}
                    </span>
                    {u.isBanned && (
                      <span className="badge-red rounded-full px-2 py-0.5 font-mono text-[10px] uppercase">
                        Debarred
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                    {u.email}
                  </p>
                </div>

                {u.role !== "admin" && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleModeratorRole(u)}
                      className="btn-secondary h-7 px-2.5 text-[11px]"
                    >
                      {u.role === "moderator" ? "Remove mod" : "Make mod"}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBan(u)}
                      className="badge-red inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-[11px] font-medium"
                    >
                      <Prohibit size={12} weight="bold" />
                      {u.isBanned ? "Unban" : "Debar"}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Audit log */}
      {logs.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-medium" style={{ color: "var(--text-muted)" }}>
            Recent moderation log
          </h2>
          <div className="space-y-1 font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
            {logs.slice(0, 8).map((log) => (
              <p key={log.id}>
                [{log.action}] {log.targetType}:{log.targetId} — {log.note}
              </p>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
