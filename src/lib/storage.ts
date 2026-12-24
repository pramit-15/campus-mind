import { put } from "@vercel/blob";
import { UTApi } from "uploadthing/server";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import type { StorageProvider } from "@/types";

export const UPLOADTHING_FREE_LIMIT_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB
export const VERCEL_BLOB_FREE_LIMIT_BYTES = 1 * 1024 * 1024 * 1024; // 1 GB
export const UPLOADTHING_SOFT_CAP_BYTES = Number(
  process.env.UPLOADTHING_SOFT_CAP_BYTES ?? Math.floor(1.7 * 1024 * 1024 * 1024)
);

export const MAX_DIRECT_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB per file

export const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/msword",
  "text/plain",
]);

export interface HybridUploadInput {
  file: File;
  preferredProvider?: "auto" | "uploadthing" | "vercel_blob";
  currentUploadthingBytes: number;
  currentVercelBlobBytes: number;
}

export interface HybridUploadResult {
  fileUrl: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  storageProvider: StorageProvider;
  routingReason: string;
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
}

/**
 * Hybrid zero-cost storage router:
 *   1. UploadThing (2 GB free, unlimited downloads) as primary pool
 *   2. Vercel Blob (1 GB free, 10 GB/mo transfer) as automatic spillover
 *   3. Local disk fallback only for local development when no cloud tokens are configured
 */
export async function storeUploadedFile(
  input: HybridUploadInput
): Promise<HybridUploadResult> {
  const {
    file,
    preferredProvider = "auto",
    currentUploadthingBytes,
    currentVercelBlobBytes,
  } = input;

  const hasUploadThing = Boolean(process.env.UPLOADTHING_TOKEN);
  const hasVercelBlob = Boolean(process.env.BLOB_READ_WRITE_TOKEN);

  const safeName = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}-${sanitizeFileName(file.name)}`;

  const shouldTryUploadThing =
    hasUploadThing &&
    preferredProvider !== "vercel_blob" &&
    currentUploadthingBytes + file.size <= UPLOADTHING_SOFT_CAP_BYTES;

  const shouldTryVercelBlob =
    hasVercelBlob &&
    (preferredProvider === "vercel_blob" ||
      !shouldTryUploadThing) &&
    currentVercelBlobBytes + file.size <= VERCEL_BLOB_FREE_LIMIT_BYTES;

  // Pool 1: UploadThing (2 GB free, unlimited downloads)
  if (shouldTryUploadThing) {
    try {
      const utapi = new UTApi({ token: process.env.UPLOADTHING_TOKEN });
      const renamedFile = new File([file], safeName, { type: file.type });
      const uploaded = await utapi.uploadFiles(renamedFile);
      if (uploaded.data?.ufsUrl || uploaded.data?.url) {
        return {
          fileUrl: uploaded.data.ufsUrl ?? uploaded.data.url,
          fileName: file.name,
          mimeType: file.type || "application/octet-stream",
          fileSizeBytes: file.size,
          storageProvider: "uploadthing",
          routingReason: "Stored in UploadThing primary pool (2 GB free, unlimited downloads).",
        };
      }
    } catch {
      // Spill over seamlessly to Vercel Blob below
    }
  }

  // Pool 2: Vercel Blob (1 GB free)
  if (shouldTryVercelBlob) {
    const blob = await put(`campusmind/${safeName}`, file, {
      access: "public",
      token: process.env.BLOB_READ_WRITE_TOKEN,
      contentType: file.type || "application/octet-stream",
    });
    return {
      fileUrl: blob.url,
      fileName: file.name,
      mimeType: file.type || "application/octet-stream",
      fileSizeBytes: file.size,
      storageProvider: "vercel_blob",
      routingReason: hasUploadThing
        ? "Spilled over to Vercel Blob secondary pool (1 GB free)."
        : "Stored in Vercel Blob pool (1 GB free).",
    };
  }

  // Pool 3: Local preview storage (no keys needed for localhost)
  if (process.env.VERCEL && !hasUploadThing && !hasVercelBlob) {
    throw new Error(
      "No cloud storage token configured on Vercel. Add UPLOADTHING_TOKEN or BLOB_READ_WRITE_TOKEN, or share an external Drive/official URL."
    );
  }

  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  await mkdir(uploadsDir, { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(uploadsDir, safeName), buffer);

  return {
    fileUrl: `/uploads/${safeName}`,
    fileName: file.name,
    mimeType: file.type || "application/octet-stream",
    fileSizeBytes: file.size,
    storageProvider: "local",
    routingReason:
      "Saved to local preview storage. Configure UPLOADTHING_TOKEN and/or BLOB_READ_WRITE_TOKEN on Vercel for the 3 GB hybrid cloud pool.",
  };
}

export function getStoragePoolStatus() {
  return {
    uploadthingConfigured: Boolean(process.env.UPLOADTHING_TOKEN),
    vercelBlobConfigured: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
    combinedDirectLimitBytes: UPLOADTHING_FREE_LIMIT_BYTES + VERCEL_BLOB_FREE_LIMIT_BYTES,
    uploadthingLimitBytes: UPLOADTHING_FREE_LIMIT_BYTES,
    vercelBlobLimitBytes: VERCEL_BLOB_FREE_LIMIT_BYTES,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 KB";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / Math.pow(1024, idx);
  return `${val >= 100 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}
