import { db, isDatabaseConfigured } from "./index";
import * as schema from "./schema";
import {
  SEED_BRANCHES,
  SEED_LOGS,
  SEED_REPORTS,
  SEED_REQUESTS,
  SEED_RESOURCES,
  SEED_SUBJECTS,
  SEED_USERS,
} from "../lib/seed-data";

async function seed() {
  if (!isDatabaseConfigured || !db) {
    console.log("DATABASE_URL is not configured. CampusMind runs with built-in BIT Durg local seed data automatically.");
    return;
  }

  console.log("Seeding BIT Durg branches...");
  for (const branch of SEED_BRANCHES) {
    await db.insert(schema.branches).values(branch).onConflictDoNothing();
  }

  console.log("Seeding subjects (Year 1 Common + Sem 3-8 shared/branch)...");
  for (const subject of SEED_SUBJECTS) {
    await db.insert(schema.subjects).values(subject).onConflictDoNothing();
  }

  console.log("Seeding initial accounts...");
  for (const user of SEED_USERS) {
    await db
      .insert(schema.users)
      .values({
        id: user.id,
        email: user.email,
        name: user.name,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
        role: user.role,
        moderatorScopes: user.moderatorScopes,
        branchId: user.branchId,
        semester: user.semester,
        socialLinks: user.socialLinks,
        isBanned: user.isBanned,
        banReason: user.banReason,
        createdAt: new Date(user.createdAt),
      })
      .onConflictDoNothing();
  }

  console.log("Seeding resources...");
  for (const res of SEED_RESOURCES) {
    await db
      .insert(schema.resources)
      .values({
        id: res.id,
        title: res.title,
        description: res.description,
        subjectId: res.subjectId,
        semester: res.semester,
        branchIds: res.branchIds,
        unitNumber: res.unitNumber,
        resourceType: res.resourceType,
        academicYear: res.academicYear,
        examSession: res.examSession,
        facultyName: res.facultyName,
        fileUrl: res.fileUrl,
        sourceUrl: res.sourceUrl ?? null,
        fileName: res.fileName,
        mimeType: res.mimeType,
        fileSizeBytes: res.fileSizeBytes,
        storageProvider: res.storageProvider,
        isOfficial: res.isOfficial,
        uploaderId: res.uploaderId,
        isAnonymous: res.isAnonymous,
        status: res.status,
        reportCount: res.reportCount,
        upvoteCount: res.upvoteCount,
        viewCount: res.viewCount,
        downloadCount: res.downloadCount,
        aiVerdict: res.aiVerdict,
        aiConfidence: res.aiConfidence,
        aiReason: res.aiReason,
        aiExtracted: res.aiExtracted,
        aiSuggestedTags: res.aiSuggestedTags as Record<string, unknown> | undefined,
        topics: res.topics,
        createdAt: new Date(res.createdAt),
        updatedAt: new Date(res.updatedAt),
      })
      .onConflictDoNothing();
  }

  console.log("Seeding reports, requests, and logs...");
  for (const rep of SEED_REPORTS) {
    await db
      .insert(schema.reports)
      .values({ ...rep, createdAt: new Date(rep.createdAt) })
      .onConflictDoNothing();
  }
  for (const req of SEED_REQUESTS) {
    await db
      .insert(schema.resourceRequests)
      .values({ ...req, createdAt: new Date(req.createdAt) })
      .onConflictDoNothing();
  }
  for (const log of SEED_LOGS) {
    await db
      .insert(schema.moderationLogs)
      .values({ ...log, createdAt: new Date(log.createdAt) })
      .onConflictDoNothing();
  }

  console.log("CampusMind Neon Postgres seed complete.");
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
