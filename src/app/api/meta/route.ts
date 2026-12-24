import { NextResponse } from "next/server";
import { getBranches, getPlatformStats, getSubjects } from "@/lib/store";
import { getStoragePoolStatus } from "@/lib/storage";
import { isAiConfigured } from "@/lib/ai";
import { isGoogleAuthConfigured, isPreviewAuthEnabled } from "@/lib/auth";
import { isDatabaseConfigured } from "@/db";

export async function GET() {
  const [branches, subjects, stats] = await Promise.all([
    getBranches(),
    getSubjects(),
    getPlatformStats(),
  ]);

  return NextResponse.json({
    branches,
    subjects,
    stats,
    system: {
      databaseMode: isDatabaseConfigured ? "neon-postgres" : "local-preview",
      authMode: isGoogleAuthConfigured
        ? "google-oauth"
        : isPreviewAuthEnabled
          ? "preview-account"
          : "unconfigured",
      aiMode: isAiConfigured() ? "gemini-flash" : "local-heuristic",
      storage: getStoragePoolStatus(),
    },
  });
}
