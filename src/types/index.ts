export type Role = "student" | "moderator" | "admin";

export type ResourceType =
  | "notes"
  | "handwritten"
  | "pyq"
  | "syllabus"
  | "presentation"
  | "timetable"
  | "notice";

export type StorageProvider = "uploadthing" | "vercel_blob" | "external_url" | "local";

export type ResourceStatus = "published" | "quarantined" | "pending_ai" | "removed";

export type AiVerdict = "approved" | "review" | "rejected";

export interface Branch {
  id: string;
  code: string;
  name: string;
  shortName: string;
  officialUrl: string;
  description: string;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  semester: number; // 1-8 (1 & 2 are common first year)
  isCommonFirstYear: boolean;
  branchIds: string[]; // empty for common first year; multiple IDs for shared Sem 3-8 subjects
  credits: number;
  units: SyllabusUnit[];
}

export interface SyllabusUnit {
  number: number;
  title: string;
  topics: string[];
}

export interface SocialLinks {
  linkedin?: string;
  github?: string;
  instagram?: string;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  displayName: string;
  avatarUrl?: string;
  role: Role;
  moderatorScopes: { branchId: string; semester: number }[];
  branchId?: string;
  semester?: number;
  socialLinks: SocialLinks;
  isBanned: boolean;
  banReason?: string;
  createdAt: string;
}

export interface Resource {
  id: string;
  title: string;
  description: string;
  subjectId: string;
  semester: number;
  branchIds: string[]; // empty = common first year
  unitNumber: number | null; // 1-5 or null for full syllabus/PYQ/timetable
  resourceType: ResourceType;
  academicYear: string; // e.g. "2024-25"
  examSession?: string; // e.g. "Nov-Dec 2024"
  facultyName?: string;
  fileUrl: string;
  sourceUrl?: string; // optional official college website / Drive live link shown alongside Download
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  storageProvider: StorageProvider;
  isOfficial: boolean;
  uploaderId: string;
  isAnonymous: boolean;
  status: ResourceStatus;
  reportCount: number;
  upvoteCount: number;
  viewCount: number;
  downloadCount: number;
  // AI validation & extraction fields
  aiVerdict: AiVerdict;
  aiConfidence: number; // 0-100
  aiReason: string;
  aiExtracted: boolean;
  aiSuggestedTags?: {
    subjectCode?: string;
    unitNumber?: number | null;
    resourceType?: ResourceType;
    examYear?: string;
    summary?: string;
    topics?: string[];
  };
  topics: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ReportItem {
  id: string;
  resourceId: string;
  reporterId: string;
  reason: "irrelevant" | "spam" | "wrong_subject" | "incorrect_info" | "copyright";
  details: string;
  resolved: boolean;
  createdAt: string;
}

export interface ResourceRequest {
  id: string;
  title: string;
  details: string;
  subjectId: string;
  semester: number;
  resourceType: ResourceType;
  requesterId: string;
  isAnonymous: boolean;
  upvoteCount: number;
  fulfilledResourceId?: string;
  status: "open" | "fulfilled";
  createdAt: string;
}

export interface TopicCoverageRow {
  topic: string;
  unitNumber: number;
  materialCount: number;
  pyqCount: number;
  coveragePercent: number;
  status: "strong" | "moderate" | "gap";
  aiExtracted: true;
}

export interface TopicPyqItem {
  id: string;
  topic: string;
  unitNumber: number;
  question: string;
  examYear: string;
  marks: number;
  frequency: number;
  aiExtracted: true;
}

export interface FlashcardItem {
  id: string;
  topic: string;
  unitNumber: number;
  front: string;
  back: string;
  aiExtracted: true;
}

export interface PracticeQuestionItem {
  id: string;
  topic: string;
  unitNumber: number;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  aiExtracted: true;
}

export interface SubjectStudyPack {
  subjectId: string;
  coverage: TopicCoverageRow[];
  topicPyqs: TopicPyqItem[];
  flashcards: FlashcardItem[];
  practiceQuestions: PracticeQuestionItem[];
  missingTopics: string[];
  generatedBy: "gemini" | "curated-ai-preview";
  updatedAt: string;
}

export interface Badge {
  id: string;
  label: string;
  description: string;
  tone: "blue" | "yellow" | "green" | "red";
}

export interface ContributorStats {
  userId: string;
  displayName: string;
  branchShort?: string;
  semester?: number;
  socialLinks: SocialLinks;
  totalUploads: number;
  notesCount: number;
  pyqCount: number;
  helpfulVotes: number;
  badges: Badge[];
}

export interface PlatformStats {
  totalResources: number;
  totalDownloads: number;
  totalViews: number;
  totalContributors: number;
  totalSubjects: number;
  openRequests: number;
  quarantinedCount: number;
  pendingAiCount: number;
  storageUsed: {
    uploadthingBytes: number;
    vercelBlobBytes: number;
    externalLinksCount: number;
    localBytes: number;
    uploadthingLimitBytes: number;
    vercelBlobLimitBytes: number;
  };
}

export interface ModerationLog {
  id: string;
  actorId: string;
  action: "approve" | "restore" | "delete" | "ban_user" | "unban_user" | "update_role";
  targetType: "resource" | "user";
  targetId: string;
  note: string;
  createdAt: string;
}
