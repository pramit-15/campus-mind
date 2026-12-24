import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { and, eq, desc, sql } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import * as schema from "@/db/schema";
import {
  SEED_BRANCHES,
  SEED_LOGS,
  SEED_REPORTS,
  SEED_REQUESTS,
  SEED_RESOURCES,
  SEED_SUBJECTS,
  SEED_USERS,
} from "@/lib/seed-data";
import { computeBadges } from "@/lib/badges";
import {
  UPLOADTHING_FREE_LIMIT_BYTES,
  VERCEL_BLOB_FREE_LIMIT_BYTES,
} from "@/lib/storage";
import type {
  Branch,
  ContributorStats,
  ModerationLog,
  PlatformStats,
  ReportItem,
  Resource,
  ResourceRequest,
  ResourceStatus,
  Role,
  SocialLinks,
  Subject,
  UserProfile,
} from "@/types";

interface LocalStoreData {
  branches: Branch[];
  subjects: Subject[];
  users: UserProfile[];
  resources: Resource[];
  reports: ReportItem[];
  requests: ResourceRequest[];
  upvotes: Record<string, string[]>; // resourceId -> voterKeys[]
  requestUpvotes: Record<string, string[]>; // requestId -> voterKeys[]
  logs: ModerationLog[];
}

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "campusmind-store.json");

function createInitialData(): LocalStoreData {
  return {
    branches: SEED_BRANCHES,
    subjects: SEED_SUBJECTS,
    users: SEED_USERS,
    resources: SEED_RESOURCES,
    reports: SEED_REPORTS,
    requests: SEED_REQUESTS,
    upvotes: {},
    requestUpvotes: {},
    logs: SEED_LOGS,
  };
}

let memoryStore: LocalStoreData | null = null;

function readLocalStore(): LocalStoreData {
  if (memoryStore) return memoryStore;
  try {
    if (existsSync(DATA_FILE)) {
      const parsed = JSON.parse(readFileSync(DATA_FILE, "utf8")) as LocalStoreData;
      parsed.upvotes ??= {};
      parsed.requestUpvotes ??= {};
      memoryStore = parsed;
      return parsed;
    }
  } catch {
    // Re-seed if local file is unreadable
  }
  const initial = createInitialData();
  memoryStore = initial;
  persistLocalStore(initial);
  return initial;
}

function persistLocalStore(data: LocalStoreData) {
  memoryStore = data;
  try {
    if (!existsSync(DATA_DIR)) {
      mkdirSync(DATA_DIR, { recursive: true });
    }
    writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), "utf8");
  } catch {
    // Vercel read-only filesystem fallback — stays in memory during demo mode
  }
}

export const REPORT_QUARANTINE_THRESHOLD = 3;

function getAdminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "pramitshrivastav15@gmail.com")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

// ------------------------------------------------------------------
// Branches & Subjects
// ------------------------------------------------------------------
export async function getBranches(): Promise<Branch[]> {
  if (isDatabaseConfigured && db) {
    const rows = await db.select().from(schema.branches);
    if (rows.length > 0) return rows;
  }
  return readLocalStore().branches;
}

export async function getSubjects(filters?: {
  semester?: number;
  branchId?: string;
}): Promise<Subject[]> {
  let list: Subject[];
  if (isDatabaseConfigured && db) {
    const rows = await db.select().from(schema.subjects);
    list = rows.length > 0 ? rows : readLocalStore().subjects;
  } else {
    list = readLocalStore().subjects;
  }

  return list.filter((s) => {
    if (filters?.semester && s.semester !== filters.semester) return false;
    if (filters?.branchId) {
      if (s.isCommonFirstYear) return true;
      return s.branchIds.includes(filters.branchId);
    }
    return true;
  });
}

export async function getSubjectById(id: string): Promise<Subject | null> {
  const all = await getSubjects();
  return all.find((s) => s.id === id) ?? null;
}

// ------------------------------------------------------------------
// Users & Accountability
// ------------------------------------------------------------------
export async function getUserByEmail(email: string): Promise<UserProfile | null> {
  const normalized = email.trim().toLowerCase();
  if (isDatabaseConfigured && db) {
    const rows = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, normalized))
      .limit(1);
    if (rows[0]) {
      return {
        ...rows[0],
        avatarUrl: rows[0].avatarUrl ?? undefined,
        branchId: rows[0].branchId ?? undefined,
        semester: rows[0].semester ?? undefined,
        banReason: rows[0].banReason ?? undefined,
        createdAt: rows[0].createdAt.toISOString(),
      };
    }
    return null;
  }
  return readLocalStore().users.find((u) => u.email.toLowerCase() === normalized) ?? null;
}

export async function getUserById(id: string): Promise<UserProfile | null> {
  if (isDatabaseConfigured && db) {
    const rows = await db.select().from(schema.users).where(eq(schema.users.id, id)).limit(1);
    if (rows[0]) {
      return {
        ...rows[0],
        avatarUrl: rows[0].avatarUrl ?? undefined,
        branchId: rows[0].branchId ?? undefined,
        semester: rows[0].semester ?? undefined,
        banReason: rows[0].banReason ?? undefined,
        createdAt: rows[0].createdAt.toISOString(),
      };
    }
    return null;
  }
  return readLocalStore().users.find((u) => u.id === id) ?? null;
}

export async function getAllUsers(): Promise<UserProfile[]> {
  if (isDatabaseConfigured && db) {
    const rows = await db.select().from(schema.users).orderBy(desc(schema.users.createdAt));
    return rows.map((r) => ({
      ...r,
      avatarUrl: r.avatarUrl ?? undefined,
      branchId: r.branchId ?? undefined,
      semester: r.semester ?? undefined,
      banReason: r.banReason ?? undefined,
      createdAt: r.createdAt.toISOString(),
    }));
  }
  return readLocalStore().users;
}

export async function upsertUserFromAuth(input: {
  email: string;
  name: string;
  avatarUrl?: string;
}): Promise<UserProfile> {
  const normalized = input.email.trim().toLowerCase();
  const isAdminEmail = getAdminEmails().includes(normalized);
  const existing = await getUserByEmail(normalized);

  if (existing) return existing;

  const newUser: UserProfile = {
    id: `u-${crypto.randomBytes(6).toString("hex")}`,
    email: normalized,
    name: input.name,
    displayName: input.name,
    avatarUrl: input.avatarUrl,
    role: isAdminEmail ? "admin" : "student",
    moderatorScopes: [],
    socialLinks: {},
    isBanned: false,
    createdAt: new Date().toISOString(),
  };

  if (isDatabaseConfigured && db) {
    await db.insert(schema.users).values({
      id: newUser.id,
      email: newUser.email,
      name: newUser.name,
      displayName: newUser.displayName,
      avatarUrl: newUser.avatarUrl,
      role: newUser.role,
      moderatorScopes: newUser.moderatorScopes,
      socialLinks: newUser.socialLinks,
      isBanned: false,
    });
    return newUser;
  }

  const store = readLocalStore();
  store.users.push(newUser);
  persistLocalStore(store);
  return newUser;
}

export async function updateUserProfile(
  userId: string,
  patch: {
    displayName?: string;
    branchId?: string;
    semester?: number;
    socialLinks?: SocialLinks;
  }
): Promise<UserProfile | null> {
  if (isDatabaseConfigured && db) {
    const existing = patch.socialLinks ? await getUserById(userId) : null;
    const [updated] = await db
      .update(schema.users)
      .set({
        ...(patch.displayName ? { displayName: patch.displayName } : {}),
        ...(patch.branchId !== undefined ? { branchId: patch.branchId } : {}),
        ...(patch.semester !== undefined ? { semester: patch.semester } : {}),
        ...(patch.socialLinks
          ? { socialLinks: { ...(existing?.socialLinks ?? {}), ...patch.socialLinks } }
          : {}),
      })
      .where(eq(schema.users.id, userId))
      .returning();
    if (!updated) return null;
    return {
      ...updated,
      avatarUrl: updated.avatarUrl ?? undefined,
      branchId: updated.branchId ?? undefined,
      semester: updated.semester ?? undefined,
      banReason: updated.banReason ?? undefined,
      createdAt: updated.createdAt.toISOString(),
    };
  }

  const store = readLocalStore();
  const user = store.users.find((u) => u.id === userId);
  if (!user) return null;
  if (patch.displayName) user.displayName = patch.displayName;
  if (patch.branchId !== undefined) user.branchId = patch.branchId;
  if (patch.semester !== undefined) user.semester = patch.semester;
  if (patch.socialLinks) user.socialLinks = { ...user.socialLinks, ...patch.socialLinks };
  persistLocalStore(store);
  return user;
}

export async function setUserBanStatus(
  userId: string,
  isBanned: boolean,
  banReason: string,
  actorId: string
): Promise<UserProfile | null> {
  if (isDatabaseConfigured && db) {
    const [updated] = await db
      .update(schema.users)
      .set({ isBanned, banReason: isBanned ? banReason : null })
      .where(eq(schema.users.id, userId))
      .returning();
    await db.insert(schema.moderationLogs).values({
      id: `log-${crypto.randomBytes(5).toString("hex")}`,
      actorId,
      action: isBanned ? "ban_user" : "unban_user",
      targetType: "user",
      targetId: userId,
      note: banReason,
    });
    if (!updated) return null;
    return {
      ...updated,
      avatarUrl: updated.avatarUrl ?? undefined,
      branchId: updated.branchId ?? undefined,
      semester: updated.semester ?? undefined,
      banReason: updated.banReason ?? undefined,
      createdAt: updated.createdAt.toISOString(),
    };
  }

  const store = readLocalStore();
  const user = store.users.find((u) => u.id === userId);
  if (!user) return null;
  user.isBanned = isBanned;
  user.banReason = isBanned ? banReason : undefined;
  store.logs.unshift({
    id: `log-${crypto.randomBytes(5).toString("hex")}`,
    actorId,
    action: isBanned ? "ban_user" : "unban_user",
    targetType: "user",
    targetId: userId,
    note: banReason,
    createdAt: new Date().toISOString(),
  });
  persistLocalStore(store);
  return user;
}

export async function setUserRoleAndScopes(
  userId: string,
  role: Role,
  moderatorScopes: { branchId: string; semester: number }[],
  actorId: string
): Promise<UserProfile | null> {
  if (isDatabaseConfigured && db) {
    const [updated] = await db
      .update(schema.users)
      .set({ role, moderatorScopes })
      .where(eq(schema.users.id, userId))
      .returning();
    await db.insert(schema.moderationLogs).values({
      id: `log-${crypto.randomBytes(5).toString("hex")}`,
      actorId,
      action: "update_role",
      targetType: "user",
      targetId: userId,
      note: `Role set to ${role} (${moderatorScopes.length} scope(s))`,
    });
    if (!updated) return null;
    return {
      ...updated,
      avatarUrl: updated.avatarUrl ?? undefined,
      branchId: updated.branchId ?? undefined,
      semester: updated.semester ?? undefined,
      banReason: updated.banReason ?? undefined,
      createdAt: updated.createdAt.toISOString(),
    };
  }

  const store = readLocalStore();
  const user = store.users.find((u) => u.id === userId);
  if (!user) return null;
  user.role = role;
  user.moderatorScopes = moderatorScopes;
  store.logs.unshift({
    id: `log-${crypto.randomBytes(5).toString("hex")}`,
    actorId,
    action: "update_role",
    targetType: "user",
    targetId: userId,
    note: `Role set to ${role} (${moderatorScopes.length} scope(s))`,
    createdAt: new Date().toISOString(),
  });
  persistLocalStore(store);
  return user;
}

// ------------------------------------------------------------------
// Resources
// ------------------------------------------------------------------
export async function getResources(filters?: {
  status?: ResourceStatus | "all";
  semester?: number;
  branchId?: string;
  subjectId?: string;
  resourceType?: string;
  unitNumber?: number;
  query?: string;
}): Promise<Resource[]> {
  let list: Resource[];
  if (isDatabaseConfigured && db) {
    const rows = await db
      .select()
      .from(schema.resources)
      .orderBy(desc(schema.resources.createdAt));
    list = rows.map((r) => ({
      ...r,
      sourceUrl: r.sourceUrl ?? undefined,
      resourceType: r.resourceType as Resource["resourceType"],
      storageProvider: r.storageProvider as Resource["storageProvider"],
      examSession: r.examSession ?? undefined,
      facultyName: r.facultyName ?? undefined,
      unitNumber: r.unitNumber ?? null,
      aiSuggestedTags: (r.aiSuggestedTags as Resource["aiSuggestedTags"]) ?? undefined,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));
  } else {
    list = [...readLocalStore().resources].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  return list.filter((r) => {
    const statusFilter = filters?.status ?? "published";
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    if (filters?.semester && r.semester !== filters.semester) return false;
    if (filters?.branchId && filters.branchId !== "all") {
      if (r.semester > 2 && r.branchIds.length > 0 && !r.branchIds.includes(filters.branchId)) {
        return false;
      }
    }
    if (filters?.subjectId && r.subjectId !== filters.subjectId) return false;
    if (filters?.resourceType && filters.resourceType !== "all" && r.resourceType !== filters.resourceType) {
      return false;
    }
    if (filters?.unitNumber && r.unitNumber !== filters.unitNumber) return false;
    if (filters?.query) {
      const q = filters.query.trim().toLowerCase();
      const hay = `${r.title} ${r.description} ${r.fileName} ${r.facultyName ?? ""} ${r.topics.join(" ")} ${r.academicYear}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export async function getResourceById(id: string): Promise<Resource | null> {
  const all = await getResources({ status: "all" });
  return all.find((r) => r.id === id) ?? null;
}

export async function createResource(
  input: Omit<Resource, "id" | "reportCount" | "upvoteCount" | "viewCount" | "downloadCount" | "createdAt" | "updatedAt">
): Promise<Resource> {
  const now = new Date().toISOString();
  const resource: Resource = {
    ...input,
    id: `res-${crypto.randomBytes(6).toString("hex")}`,
    reportCount: 0,
    upvoteCount: 0,
    viewCount: 0,
    downloadCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  if (isDatabaseConfigured && db) {
    await db.insert(schema.resources).values({
      id: resource.id,
      title: resource.title,
      description: resource.description,
      subjectId: resource.subjectId,
      semester: resource.semester,
      branchIds: resource.branchIds,
      unitNumber: resource.unitNumber,
      resourceType: resource.resourceType,
      academicYear: resource.academicYear,
      examSession: resource.examSession,
      facultyName: resource.facultyName,
      fileUrl: resource.fileUrl,
      sourceUrl: resource.sourceUrl ?? null,
      fileName: resource.fileName,
      mimeType: resource.mimeType,
      fileSizeBytes: resource.fileSizeBytes,
      storageProvider: resource.storageProvider,
      isOfficial: resource.isOfficial,
      uploaderId: resource.uploaderId,
      isAnonymous: resource.isAnonymous,
      status: resource.status,
      aiVerdict: resource.aiVerdict,
      aiConfidence: resource.aiConfidence,
      aiReason: resource.aiReason,
      aiExtracted: resource.aiExtracted,
      aiSuggestedTags: resource.aiSuggestedTags as Record<string, unknown> | undefined,
      topics: resource.topics,
    });
    return resource;
  }

  const store = readLocalStore();
  store.resources.unshift(resource);
  persistLocalStore(store);
  return resource;
}

export async function incrementResourceMetric(
  id: string,
  metric: "view" | "download"
): Promise<Resource | null> {
  if (isDatabaseConfigured && db) {
    const col = metric === "view" ? schema.resources.viewCount : schema.resources.downloadCount;
    await db
      .update(schema.resources)
      .set({
        ...(metric === "view"
          ? { viewCount: sql`${col} + 1` }
          : { downloadCount: sql`${col} + 1` }),
      })
      .where(eq(schema.resources.id, id));
    return getResourceById(id);
  }

  const store = readLocalStore();
  const r = store.resources.find((x) => x.id === id);
  if (!r) return null;
  if (metric === "view") r.viewCount += 1;
  else r.downloadCount += 1;
  persistLocalStore(store);
  return r;
}

export async function toggleResourceUpvote(
  resourceId: string,
  voterKey: string
): Promise<{ upvoteCount: number; upvoted: boolean } | null> {
  if (isDatabaseConfigured && db) {
    const existing = await db
      .select()
      .from(schema.resourceUpvotes)
      .where(eq(schema.resourceUpvotes.resourceId, resourceId));
    const hasVoted = existing.some((e) => e.voterKey === voterKey);
    if (hasVoted) {
      await db.execute(
        sql`DELETE FROM resource_upvotes WHERE resource_id = ${resourceId} AND voter_key = ${voterKey}`
      );
      await db
        .update(schema.resources)
        .set({ upvoteCount: sql`GREATEST(0, ${schema.resources.upvoteCount} - 1)` })
        .where(eq(schema.resources.id, resourceId));
    } else {
      await db.insert(schema.resourceUpvotes).values({ resourceId, voterKey });
      await db
        .update(schema.resources)
        .set({ upvoteCount: sql`${schema.resources.upvoteCount} + 1` })
        .where(eq(schema.resources.id, resourceId));
    }
    const r = await getResourceById(resourceId);
    if (!r) return null;
    return { upvoteCount: r.upvoteCount, upvoted: !hasVoted };
  }

  const store = readLocalStore();
  const r = store.resources.find((x) => x.id === resourceId);
  if (!r) return null;
  const voters = store.upvotes[resourceId] ?? [];
  const idx = voters.indexOf(voterKey);
  let upvoted: boolean;
  if (idx >= 0) {
    voters.splice(idx, 1);
    r.upvoteCount = Math.max(0, r.upvoteCount - 1);
    upvoted = false;
  } else {
    voters.push(voterKey);
    r.upvoteCount += 1;
    upvoted = true;
  }
  store.upvotes[resourceId] = voters;
  persistLocalStore(store);
  return { upvoteCount: r.upvoteCount, upvoted };
}

export async function reportResource(input: {
  resourceId: string;
  reporterId: string;
  reason: ReportItem["reason"];
  details: string;
}): Promise<{ resource: Resource; quarantined: boolean; duplicate: boolean } | null> {
  if (isDatabaseConfigured && db) {
    const current = await getResourceById(input.resourceId);
    if (!current) return null;

    // One active report per account per resource keeps a single user from triggering quarantine.
    const existing = await db
      .select({ id: schema.reports.id })
      .from(schema.reports)
      .where(
        and(
          eq(schema.reports.resourceId, input.resourceId),
          eq(schema.reports.reporterId, input.reporterId),
          eq(schema.reports.resolved, false)
        )
      )
      .limit(1);
    if (existing.length > 0) {
      return { resource: current, quarantined: false, duplicate: true };
    }

    const now = new Date();
    await db.insert(schema.reports).values({
      id: `rep-${crypto.randomBytes(5).toString("hex")}`,
      resourceId: input.resourceId,
      reporterId: input.reporterId,
      reason: input.reason,
      details: input.details,
      resolved: false,
      createdAt: now,
    });
    const activeReports = await db
      .select({ id: schema.reports.id })
      .from(schema.reports)
      .where(
        and(
          eq(schema.reports.resourceId, input.resourceId),
          eq(schema.reports.resolved, false)
        )
      );
    const activeCount = activeReports.length;
    const shouldQuarantine =
      current.status === "published" && activeCount >= REPORT_QUARANTINE_THRESHOLD;
    await db
      .update(schema.resources)
      .set({
        reportCount: activeCount,
        ...(shouldQuarantine ? { status: "quarantined" as const } : {}),
        updatedAt: now,
      })
      .where(eq(schema.resources.id, input.resourceId));
    const updated = await getResourceById(input.resourceId);
    return updated ? { resource: updated, quarantined: shouldQuarantine, duplicate: false } : null;
  }

  const store = readLocalStore();
  const r = store.resources.find((x) => x.id === input.resourceId);
  if (!r) return null;

  const duplicate = store.reports.some(
    (rep) =>
      rep.resourceId === input.resourceId &&
      rep.reporterId === input.reporterId &&
      !rep.resolved
  );
  if (duplicate) {
    return { resource: r, quarantined: false, duplicate: true };
  }

  store.reports.unshift({
    id: `rep-${crypto.randomBytes(5).toString("hex")}`,
    resourceId: input.resourceId,
    reporterId: input.reporterId,
    reason: input.reason,
    details: input.details,
    resolved: false,
    createdAt: new Date().toISOString(),
  });
  const activeCount = store.reports.filter(
    (rep) => rep.resourceId === input.resourceId && !rep.resolved
  ).length;
  r.reportCount = activeCount;
  const shouldQuarantine =
    r.status === "published" && activeCount >= REPORT_QUARANTINE_THRESHOLD;
  if (shouldQuarantine) {
    r.status = "quarantined";
  }
  r.updatedAt = new Date().toISOString();
  persistLocalStore(store);
  return { resource: r, quarantined: shouldQuarantine, duplicate: false };
}

export async function getReportsForResource(resourceId?: string): Promise<ReportItem[]> {
  if (isDatabaseConfigured && db) {
    const rows = resourceId
      ? await db
          .select()
          .from(schema.reports)
          .where(eq(schema.reports.resourceId, resourceId))
          .orderBy(desc(schema.reports.createdAt))
      : await db.select().from(schema.reports).orderBy(desc(schema.reports.createdAt));
    return rows.map((r) => ({
      ...r,
      reason: r.reason as ReportItem["reason"],
      createdAt: r.createdAt.toISOString(),
    }));
  }
  const all = readLocalStore().reports;
  return resourceId ? all.filter((r) => r.resourceId === resourceId) : all;
}

export async function moderateResource(input: {
  resourceId: string;
  action: "approve" | "restore" | "delete";
  actorId: string;
  note: string;
}): Promise<Resource | null> {
  const nextStatus: ResourceStatus = input.action === "delete" ? "removed" : "published";

  if (isDatabaseConfigured && db) {
    await db
      .update(schema.resources)
      .set({
        status: nextStatus,
        ...(input.action === "restore" || input.action === "approve" ? { reportCount: 0 } : {}),
        updatedAt: new Date(),
      })
      .where(eq(schema.resources.id, input.resourceId));
    await db
      .update(schema.reports)
      .set({ resolved: true })
      .where(eq(schema.reports.resourceId, input.resourceId));
    await db.insert(schema.moderationLogs).values({
      id: `log-${crypto.randomBytes(5).toString("hex")}`,
      actorId: input.actorId,
      action: input.action,
      targetType: "resource",
      targetId: input.resourceId,
      note: input.note,
    });
    return getResourceById(input.resourceId);
  }

  const store = readLocalStore();
  const r = store.resources.find((x) => x.id === input.resourceId);
  if (!r) return null;
  r.status = nextStatus;
  if (input.action === "restore" || input.action === "approve") {
    r.reportCount = 0;
  }
  r.updatedAt = new Date().toISOString();
  store.reports.forEach((rep) => {
    if (rep.resourceId === input.resourceId) rep.resolved = true;
  });
  store.logs.unshift({
    id: `log-${crypto.randomBytes(5).toString("hex")}`,
    actorId: input.actorId,
    action: input.action,
    targetType: "resource",
    targetId: input.resourceId,
    note: input.note,
    createdAt: new Date().toISOString(),
  });
  persistLocalStore(store);
  return r;
}

// ------------------------------------------------------------------
// Requests Board
// ------------------------------------------------------------------
export async function getRequests(): Promise<ResourceRequest[]> {
  if (isDatabaseConfigured && db) {
    const rows = await db
      .select()
      .from(schema.resourceRequests)
      .orderBy(desc(schema.resourceRequests.upvoteCount));
    return rows.map((r) => ({
      ...r,
      resourceType: r.resourceType as ResourceRequest["resourceType"],
      fulfilledResourceId: r.fulfilledResourceId ?? undefined,
      createdAt: r.createdAt.toISOString(),
    }));
  }
  return [...readLocalStore().requests].sort((a, b) => b.upvoteCount - a.upvoteCount);
}

export async function createRequest(
  input: Omit<ResourceRequest, "id" | "upvoteCount" | "status" | "createdAt">
): Promise<ResourceRequest> {
  const reqItem: ResourceRequest = {
    ...input,
    id: `req-${crypto.randomBytes(5).toString("hex")}`,
    upvoteCount: 1,
    status: "open",
    createdAt: new Date().toISOString(),
  };

  if (isDatabaseConfigured && db) {
    await db.insert(schema.resourceRequests).values({
      ...reqItem,
      createdAt: new Date(reqItem.createdAt),
    });
    return reqItem;
  }

  const store = readLocalStore();
  store.requests.unshift(reqItem);
  persistLocalStore(store);
  return reqItem;
}

export async function toggleRequestUpvote(
  id: string,
  voterKey: string
): Promise<{ request: ResourceRequest; upvoted: boolean } | null> {
  if (isDatabaseConfigured && db) {
    const existingRequest = (await getRequests()).find((r) => r.id === id);
    if (!existingRequest) return null;
    const existing = await db
      .select({ voterKey: schema.requestUpvotes.voterKey })
      .from(schema.requestUpvotes)
      .where(
        and(
          eq(schema.requestUpvotes.requestId, id),
          eq(schema.requestUpvotes.voterKey, voterKey)
        )
      )
      .limit(1);
    const hasVoted = existing.length > 0;
    if (hasVoted) {
      await db
        .delete(schema.requestUpvotes)
        .where(
          and(
            eq(schema.requestUpvotes.requestId, id),
            eq(schema.requestUpvotes.voterKey, voterKey)
          )
        );
      await db
        .update(schema.resourceRequests)
        .set({ upvoteCount: sql`GREATEST(0, ${schema.resourceRequests.upvoteCount} - 1)` })
        .where(eq(schema.resourceRequests.id, id));
    } else {
      await db.insert(schema.requestUpvotes).values({ requestId: id, voterKey });
      await db
        .update(schema.resourceRequests)
        .set({ upvoteCount: sql`${schema.resourceRequests.upvoteCount} + 1` })
        .where(eq(schema.resourceRequests.id, id));
    }
    const all = await getRequests();
    const updated = all.find((r) => r.id === id);
    return updated ? { request: updated, upvoted: !hasVoted } : null;
  }

  const store = readLocalStore();
  const item = store.requests.find((r) => r.id === id);
  if (!item) return null;
  const voters = store.requestUpvotes[id] ?? [];
  const idx = voters.indexOf(voterKey);
  let upvoted: boolean;
  if (idx >= 0) {
    voters.splice(idx, 1);
    item.upvoteCount = Math.max(0, item.upvoteCount - 1);
    upvoted = false;
  } else {
    voters.push(voterKey);
    item.upvoteCount += 1;
    upvoted = true;
  }
  store.requestUpvotes[id] = voters;
  persistLocalStore(store);
  return { request: item, upvoted };
}

// ------------------------------------------------------------------
// Contributors Leaderboard (strictly excludes anonymous uploads!)
// ------------------------------------------------------------------
export async function getContributorLeaderboard(): Promise<ContributorStats[]> {
  const [users, resources, branches] = await Promise.all([
    getAllUsers(),
    getResources({ status: "published" }),
    getBranches(),
  ]);

  const branchMap = new Map(branches.map((b) => [b.id, b.shortName]));
  const map = new Map<string, ContributorStats>();

  for (const r of resources) {
    if (r.isAnonymous) continue; // Anonymous uploads are explicitly excluded from leaderboards & badges
    const user = users.find((u) => u.id === r.uploaderId);
    if (!user || user.isBanned) continue;

    const existing = map.get(user.id) ?? {
      userId: user.id,
      displayName: user.displayName,
      branchShort: user.branchId ? branchMap.get(user.branchId) : undefined,
      semester: user.semester,
      socialLinks: user.socialLinks,
      totalUploads: 0,
      notesCount: 0,
      pyqCount: 0,
      helpfulVotes: 0,
      badges: [],
    };

    existing.totalUploads += 1;
    if (r.resourceType === "pyq") existing.pyqCount += 1;
    if (["notes", "handwritten", "presentation"].includes(r.resourceType)) {
      existing.notesCount += 1;
    }
    existing.helpfulVotes += r.upvoteCount;
    map.set(user.id, existing);
  }

  return Array.from(map.values())
    .map((entry) => ({
      ...entry,
      badges: computeBadges(entry),
    }))
    .sort((a, b) => b.totalUploads - a.totalUploads || b.helpfulVotes - a.helpfulVotes);
}

export async function getPlatformStats(): Promise<PlatformStats> {
  const [allResources, subjects, requests] = await Promise.all([
    getResources({ status: "all" }),
    getSubjects(),
    getRequests(),
  ]);

  const published = allResources.filter((r) => r.status === "published");
  const publicContributors = new Set(
    published.filter((r) => !r.isAnonymous).map((r) => r.uploaderId)
  );

  let uploadthingBytes = 0;
  let vercelBlobBytes = 0;
  let localBytes = 0;
  let externalLinksCount = 0;

  for (const r of published) {
    if (r.storageProvider === "uploadthing") uploadthingBytes += r.fileSizeBytes;
    else if (r.storageProvider === "vercel_blob") vercelBlobBytes += r.fileSizeBytes;
    else if (r.storageProvider === "external_url") externalLinksCount += 1;
    else localBytes += r.fileSizeBytes;
  }

  return {
    totalResources: published.length,
    totalDownloads: published.reduce((sum, r) => sum + r.downloadCount, 0),
    totalViews: published.reduce((sum, r) => sum + r.viewCount, 0),
    totalContributors: publicContributors.size,
    totalSubjects: subjects.length,
    openRequests: requests.filter((q) => q.status === "open").length,
    quarantinedCount: allResources.filter((r) => r.status === "quarantined").length,
    pendingAiCount: allResources.filter((r) => r.status === "pending_ai").length,
    storageUsed: {
      uploadthingBytes,
      vercelBlobBytes,
      externalLinksCount,
      localBytes,
      uploadthingLimitBytes: UPLOADTHING_FREE_LIMIT_BYTES,
      vercelBlobLimitBytes: VERCEL_BLOB_FREE_LIMIT_BYTES,
    },
  };
}

export async function getModerationLogs(): Promise<ModerationLog[]> {
  if (isDatabaseConfigured && db) {
    const rows = await db
      .select()
      .from(schema.moderationLogs)
      .orderBy(desc(schema.moderationLogs.createdAt));
    return rows.map((r) => ({
      ...r,
      action: r.action as ModerationLog["action"],
      targetType: r.targetType as ModerationLog["targetType"],
      createdAt: r.createdAt.toISOString(),
    }));
  }
  return readLocalStore().logs;
}

export function canUserModerateResource(user: UserProfile, resource: Resource): boolean {
  if (user.role === "admin") return true;
  if (user.role !== "moderator") return false;
  return user.moderatorScopes.some((scope) => {
    if (scope.semester !== resource.semester) return false;
    if (resource.semester <= 2) return scope.branchId === "common";
    return resource.branchIds.includes(scope.branchId);
  });
}
