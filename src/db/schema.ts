import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  primaryKey,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  displayName: text("display_name").notNull(),
  avatarUrl: text("avatar_url"),
  role: text("role").$type<"student" | "moderator" | "admin">().notNull().default("student"),
  moderatorScopes: jsonb("moderator_scopes").$type<{ branchId: string; semester: number }[]>().notNull().default([]),
  branchId: text("branch_id"),
  semester: integer("semester"),
  socialLinks: jsonb("social_links").$type<{ linkedin?: string; github?: string; instagram?: string }>().notNull().default({}),
  isBanned: boolean("is_banned").notNull().default(false),
  banReason: text("ban_reason"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const branches = pgTable("branches", {
  id: text("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  shortName: text("short_name").notNull(),
  officialUrl: text("official_url").notNull(),
  description: text("description").notNull(),
});

export const subjects = pgTable("subjects", {
  id: text("id").primaryKey(),
  code: text("code").notNull(),
  name: text("name").notNull(),
  semester: integer("semester").notNull(),
  isCommonFirstYear: boolean("is_common_first_year").notNull().default(false),
  branchIds: jsonb("branch_ids").$type<string[]>().notNull().default([]),
  credits: integer("credits").notNull().default(3),
  units: jsonb("units").$type<{ number: number; title: string; topics: string[] }[]>().notNull().default([]),
});

export const resources = pgTable("resources", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  subjectId: text("subject_id").notNull().references(() => subjects.id, { onDelete: "cascade" }),
  semester: integer("semester").notNull(),
  branchIds: jsonb("branch_ids").$type<string[]>().notNull().default([]),
  unitNumber: integer("unit_number"),
  resourceType: text("resource_type").notNull(),
  academicYear: text("academic_year").notNull(),
  examSession: text("exam_session"),
  facultyName: text("faculty_name"),
  fileUrl: text("file_url").notNull(),
  sourceUrl: text("source_url"),
  fileName: text("file_name").notNull(),
  mimeType: text("mime_type").notNull(),
  fileSizeBytes: integer("file_size_bytes").notNull().default(0),
  storageProvider: text("storage_provider").notNull(),
  isOfficial: boolean("is_official").notNull().default(false),
  uploaderId: text("uploader_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  isAnonymous: boolean("is_anonymous").notNull().default(false),
  status: text("status").$type<"published" | "quarantined" | "pending_ai" | "removed">().notNull().default("published"),
  reportCount: integer("report_count").notNull().default(0),
  upvoteCount: integer("upvote_count").notNull().default(0),
  viewCount: integer("view_count").notNull().default(0),
  downloadCount: integer("download_count").notNull().default(0),
  aiVerdict: text("ai_verdict").$type<"approved" | "review" | "rejected">().notNull().default("approved"),
  aiConfidence: integer("ai_confidence").notNull().default(0),
  aiReason: text("ai_reason").notNull().default(""),
  aiExtracted: boolean("ai_extracted").notNull().default(false),
  aiSuggestedTags: jsonb("ai_suggested_tags").$type<Record<string, unknown>>(),
  topics: jsonb("topics").$type<string[]>().notNull().default([]),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const reports = pgTable("reports", {
  id: text("id").primaryKey(),
  resourceId: text("resource_id").notNull().references(() => resources.id, { onDelete: "cascade" }),
  reporterId: text("reporter_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(),
  details: text("details").notNull().default(""),
  resolved: boolean("resolved").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const resourceUpvotes = pgTable(
  "resource_upvotes",
  {
    resourceId: text("resource_id").notNull().references(() => resources.id, { onDelete: "cascade" }),
    voterKey: text("voter_key").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.resourceId, t.voterKey] })]
);

export const resourceRequests = pgTable("resource_requests", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  details: text("details").notNull().default(""),
  subjectId: text("subject_id").notNull().references(() => subjects.id, { onDelete: "cascade" }),
  semester: integer("semester").notNull(),
  resourceType: text("resource_type").notNull(),
  requesterId: text("requester_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  isAnonymous: boolean("is_anonymous").notNull().default(false),
  upvoteCount: integer("upvote_count").notNull().default(1),
  fulfilledResourceId: text("fulfilled_resource_id"),
  status: text("status").$type<"open" | "fulfilled">().notNull().default("open"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const requestUpvotes = pgTable(
  "request_upvotes",
  {
    requestId: text("request_id")
      .notNull()
      .references(() => resourceRequests.id, { onDelete: "cascade" }),
    voterKey: text("voter_key").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.requestId, t.voterKey] })]
);

export const moderationLogs = pgTable("moderation_logs", {
  id: text("id").primaryKey(),
  actorId: text("actor_id").notNull(),
  action: text("action").notNull(),
  targetType: text("target_type").notNull(),
  targetId: text("target_id").notNull(),
  note: text("note").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
