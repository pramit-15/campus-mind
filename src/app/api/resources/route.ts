import { NextRequest, NextResponse } from "next/server";
import {
  createResource,
  getPlatformStats,
  getResources,
  getSubjectById,
  updateUserProfile,
} from "@/lib/store";
import { getSessionUser } from "@/lib/auth";
import {
  ALLOWED_MIME_TYPES,
  MAX_DIRECT_UPLOAD_BYTES,
  storeUploadedFile,
} from "@/lib/storage";
import { validateAndTagResource } from "@/lib/ai";
import type { ResourceType, StorageProvider } from "@/types";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const semester = searchParams.get("semester");
  const branchId = searchParams.get("branchId") ?? undefined;
  const subjectId = searchParams.get("subjectId") ?? undefined;
  const resourceType = searchParams.get("resourceType") ?? undefined;
  const unit = searchParams.get("unit");
  const query = searchParams.get("q") ?? undefined;

  const list = await getResources({
    status: "published",
    semester: semester ? Number(semester) : undefined,
    branchId,
    subjectId,
    resourceType,
    unitNumber: unit ? Number(unit) : undefined,
    query,
  });

  // Never expose uploader email or identity on anonymous resources publicly
  const sanitized = list.map((r) => ({
    ...r,
    uploaderId: r.isAnonymous ? "anonymous" : r.uploaderId,
  }));

  return NextResponse.json({ resources: sanitized });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "Please sign in to upload resources. Browsing and downloading remain login-free." },
      { status: 401 }
    );
  }

  try {
    const form = await req.formData();
    const title = String(form.get("title") ?? "").trim();
    const description = String(form.get("description") ?? "").trim();
    const subjectId = String(form.get("subjectId") ?? "").trim();
    const resourceType = String(form.get("resourceType") ?? "notes") as ResourceType;
    const unitRaw = String(form.get("unitNumber") ?? "").trim();
    const unitNumber = unitRaw ? Number(unitRaw) : null;
    const academicYear = String(form.get("academicYear") ?? "2026-27").trim();
    const examSession = String(form.get("examSession") ?? "").trim() || undefined;
    const facultyName = String(form.get("facultyName") ?? "").trim() || undefined;
    const isAnonymous = String(form.get("isAnonymous") ?? "false") === "true";
    const confirmedCoursework = String(form.get("confirmedCoursework") ?? "false") === "true";
    const externalUrl = String(form.get("externalUrl") ?? "").trim();
    const sourceUrlRaw = String(form.get("sourceUrl") ?? "").trim();
    let validatedSourceUrl: string | undefined;
    if (sourceUrlRaw) {
      try {
        const parsedSource = new URL(sourceUrlRaw);
        if (["http:", "https:"].includes(parsedSource.protocol)) {
          validatedSourceUrl = parsedSource.toString();
        }
      } catch {
        return NextResponse.json(
          { error: "Optional official source link must be a valid http:// or https:// URL." },
          { status: 400 }
        );
      }
    }
    const preferredProvider = String(form.get("storagePreference") ?? "auto") as
      | "auto"
      | "uploadthing"
      | "vercel_blob";
    const topicsRaw = String(form.get("topics") ?? "").trim();
    const topics = topicsRaw
      ? topicsRaw
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 8)
      : [];

    // Optional social links update on uploader profile
    const linkedin = String(form.get("linkedin") ?? "").trim() || undefined;
    const github = String(form.get("github") ?? "").trim() || undefined;
    const instagram = String(form.get("instagram") ?? "").trim() || undefined;

    if (!confirmedCoursework) {
      return NextResponse.json(
        { error: "Please confirm this material is relevant coursework you are authorized to share." },
        { status: 400 }
      );
    }

    if (!title || !subjectId) {
      return NextResponse.json(
        { error: "Title and subject are required." },
        { status: 400 }
      );
    }

    const subject = await getSubjectById(subjectId);
    if (!subject) {
      return NextResponse.json({ error: "Selected subject not found." }, { status: 404 });
    }

    const uploadedFile = form.get("file");
    let fileUrl = "";
    let fileName = "";
    let mimeType = "text/uri-list";
    let fileSizeBytes = 0;
    let storageProvider: StorageProvider = "external_url";
    let routingReason = "Stored as external link ($0 storage pool).";
    let imageBase64: string | undefined;

    if (uploadedFile instanceof File && uploadedFile.size > 0) {
      if (uploadedFile.size > MAX_DIRECT_UPLOAD_BYTES) {
        return NextResponse.json(
          { error: "Direct files must be 15 MB or smaller. For larger files, paste a Google Drive or OneDrive link." },
          { status: 400 }
        );
      }
      if (uploadedFile.type && !ALLOWED_MIME_TYPES.has(uploadedFile.type)) {
        return NextResponse.json(
          { error: "Allowed formats: PDF, JPG, PNG, WebP, PPT/PPTX, DOC/DOCX, TXT." },
          { status: 400 }
        );
      }

      if (uploadedFile.type.startsWith("image/") && uploadedFile.size <= 3 * 1024 * 1024) {
        const bytes = Buffer.from(await uploadedFile.arrayBuffer());
        imageBase64 = bytes.toString("base64");
      }

      const stats = await getPlatformStats();
      const stored = await storeUploadedFile({
        file: uploadedFile,
        preferredProvider,
        currentUploadthingBytes: stats.storageUsed.uploadthingBytes,
        currentVercelBlobBytes: stats.storageUsed.vercelBlobBytes,
      });

      fileUrl = stored.fileUrl;
      fileName = stored.fileName;
      mimeType = stored.mimeType;
      fileSizeBytes = stored.fileSizeBytes;
      storageProvider = stored.storageProvider;
      routingReason = stored.routingReason;
    } else if (externalUrl) {
      try {
        const parsed = new URL(externalUrl);
        if (!["http:", "https:"].includes(parsed.protocol)) {
          throw new Error("Invalid protocol");
        }
        fileUrl = parsed.toString();
        fileName = title.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 60);
      } catch {
        return NextResponse.json(
          { error: "Please provide a valid http:// or https:// link." },
          { status: 400 }
        );
      }
    } else {
      return NextResponse.json(
        { error: "Attach a file or provide a shareable link (Google Drive / official URL)." },
        { status: 400 }
      );
    }

    // Mandatory AI relevance verification before going live
    const aiCheck = await validateAndTagResource({
      title,
      description,
      fileName,
      mimeType,
      externalUrl: externalUrl || undefined,
      subject,
      imageBase64,
    });

    const goesToHiddenQueue = aiCheck.verdict !== "approved";
    const finalTopics =
      topics.length > 0 ? topics : (aiCheck.suggestedTags?.topics ?? []);

    if (!isAnonymous && (linkedin || github || instagram)) {
      await updateUserProfile(user.id, {
        socialLinks: {
          ...(linkedin ? { linkedin } : {}),
          ...(github ? { github } : {}),
          ...(instagram ? { instagram } : {}),
        },
      });
    }

    const isOfficial =
      externalUrl.includes("bitdurg.ac.in") ||
      externalUrl.includes("csvtu.ac.in") ||
      Boolean(validatedSourceUrl?.includes("bitdurg.ac.in") || validatedSourceUrl?.includes("csvtu.ac.in"));

    const created = await createResource({
      title,
      description: description || "Student-contributed academic resource.",
      subjectId: subject.id,
      semester: subject.semester,
      branchIds: subject.isCommonFirstYear ? [] : subject.branchIds,
      unitNumber,
      resourceType,
      academicYear,
      examSession,
      facultyName,
      fileUrl,
      sourceUrl:
        validatedSourceUrl ??
        (storageProvider !== "external_url" && externalUrl ? externalUrl : undefined),
      fileName,
      mimeType,
      fileSizeBytes,
      storageProvider,
      isOfficial,
      uploaderId: user.id,
      isAnonymous,
      status: goesToHiddenQueue ? "pending_ai" : "published",
      aiVerdict: aiCheck.verdict,
      aiConfidence: aiCheck.confidence,
      aiReason: aiCheck.reason,
      aiExtracted: aiCheck.aiExtracted,
      aiSuggestedTags: aiCheck.suggestedTags,
      topics: finalTopics,
    });

    return NextResponse.json(
      {
        resource: created,
        routingReason,
        aiCheck,
        message: goesToHiddenQueue
          ? "Submitted to the hidden review queue for a moderator check because our AI validator could not confirm relevance."
          : "Published live to CampusMind! Thanks for helping fellow students.",
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
