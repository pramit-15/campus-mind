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
  MAX_DIRECT_UPLOAD_BYTES,
  storeUploadedFile,
} from "@/lib/storage";
import {
  normalizeUploadMimeType,
} from "@/lib/upload-policy";
import {
  isOfficialHostUrl,
  isUploadThingHostedUrl,
  isVercelBlobHostedUrl,
  isValidResourceType,
  normalizeHttpUrl,
  sanitizeSocialLinksInput,
} from "@/lib/validation";
import { validateAndTagResource } from "@/lib/ai";
import type { ResourceType, SocialLinks, StorageProvider } from "@/types";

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

type JsonRecord = Record<string, unknown>;

function asBoolean(value: unknown): boolean {
  return value === true || value === "true";
}

function asTrimmedString(value: unknown, maxLength: number): string {
  return String(value ?? "").trim().slice(0, maxLength);
}

function parseTopics(value: unknown): string[] {
  const rawList = Array.isArray(value)
    ? value.map((v) => String(v))
    : String(value ?? "").split(",");
  const seen = new Set<string>();
  const topics: string[] = [];
  for (const raw of rawList) {
    const topic = raw.trim().slice(0, 60);
    if (!topic) continue;
    const key = topic.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    topics.push(topic);
    if (topics.length >= 8) break;
  }
  return topics;
}

interface StoredFileInput {
  provider: "uploadthing" | "vercel_blob";
  fileUrl: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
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
    const contentType = req.headers.get("content-type") ?? "";
    let payload: JsonRecord;
    let uploadedFile: File | null = null;

    if (contentType.includes("application/json")) {
      const parsed = (await req.json()) as unknown;
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return NextResponse.json({ error: "Invalid upload payload." }, { status: 400 });
      }
      payload = parsed as JsonRecord;
    } else {
      const form = await req.formData();
      payload = {};
      for (const [key, value] of form.entries()) {
        if (key === "file") {
          if (value instanceof File && value.size > 0) uploadedFile = value;
        } else if (typeof value === "string") {
          payload[key] = value;
        }
      }
    }

    const title = asTrimmedString(payload.title, 181);
    const description = asTrimmedString(payload.description, 1501);
    const subjectId = asTrimmedString(payload.subjectId, 80);
    const resourceTypeRaw = asTrimmedString(payload.resourceType, 30) || "notes";
    const unitRaw = asTrimmedString(payload.unitNumber, 10);
    const academicYear = asTrimmedString(payload.academicYear, 21) || "2026-27";
    const examSession = asTrimmedString(payload.examSession, 81) || undefined;
    const facultyName = asTrimmedString(payload.facultyName, 101) || undefined;
    const isAnonymous = asBoolean(payload.isAnonymous);
    const confirmedCoursework = asBoolean(payload.confirmedCoursework);
    const externalUrlRaw = asTrimmedString(payload.externalUrl, 2001);
    const sourceUrlRaw = asTrimmedString(payload.sourceUrl, 2001);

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
    if (title.length > 180) {
      return NextResponse.json({ error: "Title must be 180 characters or fewer." }, { status: 400 });
    }
    if (description.length > 1500) {
      return NextResponse.json(
        { error: "Description must be 1500 characters or fewer." },
        { status: 400 }
      );
    }
    if (!isValidResourceType(resourceTypeRaw)) {
      return NextResponse.json({ error: "Please choose a valid resource type." }, { status: 400 });
    }
    const resourceType: ResourceType = resourceTypeRaw;

    let unitNumber: number | null = null;
    if (unitRaw) {
      const parsedUnit = Number(unitRaw);
      if (!Number.isInteger(parsedUnit) || parsedUnit < 1 || parsedUnit > 5) {
        return NextResponse.json({ error: "Unit must be between 1 and 5." }, { status: 400 });
      }
      unitNumber = parsedUnit;
    }

    if (academicYear.length > 20) {
      return NextResponse.json({ error: "Academic year is too long." }, { status: 400 });
    }
    if (examSession && examSession.length > 80) {
      return NextResponse.json({ error: "Exam session is too long." }, { status: 400 });
    }
    if (facultyName && facultyName.length > 100) {
      return NextResponse.json({ error: "Faculty name is too long." }, { status: 400 });
    }

    const topics = parseTopics(payload.topics);

    let validatedExternalUrl: string | undefined;
    if (externalUrlRaw) {
      const parsed = normalizeHttpUrl(externalUrlRaw);
      if (!parsed) {
        return NextResponse.json(
          { error: "Please provide a valid http:// or https:// link." },
          { status: 400 }
        );
      }
      validatedExternalUrl = parsed;
    }

    let validatedSourceUrl: string | undefined;
    if (sourceUrlRaw) {
      const parsed = normalizeHttpUrl(sourceUrlRaw);
      if (!parsed) {
        return NextResponse.json(
          { error: "Optional official source link must be a valid http:// or https:// URL." },
          { status: 400 }
        );
      }
      validatedSourceUrl = parsed;
    }

    // Validate optional social links and merge them into the uploader profile without clobbering existing ones.
    let profileLinksToSave: SocialLinks = {};
    if (!isAnonymous) {
      const { links, errors } = sanitizeSocialLinksInput({
        linkedin: payload.linkedin,
        github: payload.github,
        instagram: payload.instagram,
      });
      if (errors.length > 0) {
        return NextResponse.json({ error: errors[0] }, { status: 400 });
      }
      profileLinksToSave = links;
    }

    const subject = await getSubjectById(subjectId);
    if (!subject) {
      return NextResponse.json({ error: "Selected subject not found." }, { status: 404 });
    }

    const preferredProviderRaw = asTrimmedString(payload.storagePreference, 30) || "auto";
    const preferredProvider: "auto" | "uploadthing" | "vercel_blob" =
      preferredProviderRaw === "uploadthing" || preferredProviderRaw === "vercel_blob"
        ? preferredProviderRaw
        : "auto";

    // A pre-uploaded file reference (direct browser -> UploadThing / Vercel Blob upload)
    let storedFileInput: StoredFileInput | null = null;
    const storedRaw = payload.storedFile;
    if (storedRaw && typeof storedRaw === "object" && !Array.isArray(storedRaw)) {
      const sf = storedRaw as JsonRecord;
      const provider = sf.provider;
      if (provider !== "uploadthing" && provider !== "vercel_blob") {
        return NextResponse.json({ error: "Unsupported upload storage provider." }, { status: 400 });
      }
      if (provider === "uploadthing" && !process.env.UPLOADTHING_TOKEN) {
        return NextResponse.json({ error: "UploadThing is not configured on this deployment." }, { status: 400 });
      }
      if (provider === "vercel_blob" && !process.env.BLOB_READ_WRITE_TOKEN) {
        return NextResponse.json({ error: "Vercel Blob is not configured on this deployment." }, { status: 400 });
      }
      const rawFileUrl = asTrimmedString(sf.fileUrl, 2001);
      const hostedOk =
        provider === "uploadthing"
          ? isUploadThingHostedUrl(rawFileUrl)
          : isVercelBlobHostedUrl(rawFileUrl);
      if (!hostedOk) {
        return NextResponse.json(
          { error: "Uploaded file URL could not be verified for the selected storage provider." },
          { status: 400 }
        );
      }
      const rawFileName =
        asTrimmedString(sf.fileName, 181) ||
        `${title.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 80)}.pdf`;
      const mimeType = normalizeUploadMimeType(String(sf.mimeType ?? ""), rawFileName);
      if (!mimeType) {
        return NextResponse.json(
          { error: "Allowed formats: PDF, JPG, PNG, WebP, PPT/PPTX, DOC/DOCX, TXT." },
          { status: 400 }
        );
      }
      const sizeNum = Number(sf.fileSizeBytes);
      if (!Number.isFinite(sizeNum) || sizeNum <= 0 || sizeNum > MAX_DIRECT_UPLOAD_BYTES) {
        return NextResponse.json(
          { error: "Direct files must be 15 MB or smaller." },
          { status: 400 }
        );
      }
      storedFileInput = {
        provider,
        fileUrl: new URL(rawFileUrl).toString(),
        fileName: rawFileName,
        mimeType,
        fileSizeBytes: Math.round(sizeNum),
      };
    }

    let fileUrl = "";
    let fileName = "";
    let mimeType = "text/uri-list";
    let fileSizeBytes = 0;
    let storageProvider: StorageProvider = "external_url";
    let routingReason = "Shared as an external link ($0 storage pool).";
    let imageBase64: string | undefined;

    if (storedFileInput) {
      fileUrl = storedFileInput.fileUrl;
      fileName = storedFileInput.fileName;
      mimeType = storedFileInput.mimeType;
      fileSizeBytes = storedFileInput.fileSizeBytes;
      storageProvider = storedFileInput.provider;
      routingReason =
        storedFileInput.provider === "uploadthing"
          ? "Uploaded directly to your UploadThing pool (2 GB free)."
          : "Uploaded directly to your Vercel Blob pool (1 GB free).";

      const previewBase64 =
        typeof payload.previewImageBase64 === "string"
          ? payload.previewImageBase64.replace(/^data:[^;]+;base64,/, "")
          : "";
      if (
        mimeType.startsWith("image/") &&
        previewBase64.length > 0 &&
        previewBase64.length <= 2_700_000 &&
        /^[A-Za-z0-9+/=\r\n]+$/.test(previewBase64)
      ) {
        imageBase64 = previewBase64;
      }
    } else if (uploadedFile) {
      if (uploadedFile.size > MAX_DIRECT_UPLOAD_BYTES) {
        return NextResponse.json(
          { error: "Direct files must be 15 MB or smaller. For larger files, paste a Google Drive or OneDrive link." },
          { status: 400 }
        );
      }
      const normalizedMime = normalizeUploadMimeType(uploadedFile.type, uploadedFile.name);
      if (!normalizedMime) {
        return NextResponse.json(
          { error: "Allowed formats: PDF, JPG, PNG, WebP, PPT/PPTX, DOC/DOCX, TXT." },
          { status: 400 }
        );
      }
      const normalizedFile =
        uploadedFile.type === normalizedMime
          ? uploadedFile
          : new File([uploadedFile], uploadedFile.name, { type: normalizedMime });

      if (normalizedMime.startsWith("image/") && normalizedFile.size <= 3 * 1024 * 1024) {
        const bytes = Buffer.from(await normalizedFile.arrayBuffer());
        imageBase64 = bytes.toString("base64");
      }

      const stats = await getPlatformStats();
      const stored = await storeUploadedFile({
        file: normalizedFile,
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
    } else if (validatedExternalUrl) {
      fileUrl = validatedExternalUrl;
      fileName = title.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 60);
      mimeType = "text/uri-list";
      fileSizeBytes = 0;
      storageProvider = "external_url";
      routingReason = "Shared as an external link ($0 storage pool).";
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
      externalUrl: validatedExternalUrl,
      subject,
      imageBase64: mimeType.startsWith("image/") ? imageBase64 : undefined,
    });

    const goesToHiddenQueue = aiCheck.verdict !== "approved";
    const finalTopics =
      topics.length > 0 ? topics : (aiCheck.suggestedTags?.topics ?? []).slice(0, 8);

    if (!isAnonymous && Object.keys(profileLinksToSave).length > 0) {
      await updateUserProfile(user.id, {
        socialLinks: {
          ...user.socialLinks,
          ...profileLinksToSave,
        },
      });
    }

    const isOfficial =
      isOfficialHostUrl(validatedExternalUrl) ||
      isOfficialHostUrl(validatedSourceUrl);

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
        (storageProvider !== "external_url" && validatedExternalUrl ? validatedExternalUrl : undefined),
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
