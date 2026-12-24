import { put, del } from "@vercel/blob";
import { UTApi } from "uploadthing/server";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import type { StorageProvider } from "@/types";
import { isUploadThingHostedUrl, isVercelBlobHostedUrl } from "@/lib/validation";

export {
  ALLOWED_MIME_TYPES,
  MAX_DIRECT_UPLOAD_BYTES,
} from "@/lib/upload-policy";

export const UPLOADTHING_FREE_LIMIT_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB
export const VERCEL_BLOB_FREE_LIMIT_BYTES = 1 * 1024 * 1024 * 1024; // 1 GB
export const UPLOADTHING_SOFT_CAP_BYTES = Number(
  process.env.UPLOADTHING_SOFT_CAP_BYTES ?? Math.floor(1.7 * 1024 * 1024 * 1024)
);

export type StoragePreference = "auto" | "uploadthing" | "vercel_blob";
export type StoragePlanProvider = "uploadthing" | "vercel_blob" | "local" | "unavailable";

export interface StorageUploadPlan {
  provider: StoragePlanProvider;
  reason: string;
}

/**
 * Decides where a direct client upload should go. The actual upload happens straight
 * from the browser to the provider so files stay under Vercel's serverless body limit.
 */
export function planStorageUpload(input: {
  size: number;
  preferredProvider?: StoragePreference;
  currentUploadthingBytes: number;
  currentVercelBlobBytes: number;
}): StorageUploadPlan {
  const { size, preferredProvider = "auto", currentUploadthingBytes, currentVercelBlobBytes } = input;
  const hasUploadThing = Boolean(process.env.UPLOADTHING_TOKEN);
  const hasVercelBlob = Boolean(process.env.BLOB_READ_WRITE_TOKEN);

  const uploadThingHasRoom =
    hasUploadThing && currentUploadthingBytes + size <= UPLOADTHING_SOFT_CAP_BYTES;
  const vercelBlobHasRoom =
    hasVercelBlob && currentVercelBlobBytes + size <= VERCEL_BLOB_FREE_LIMIT_BYTES;

  const chooseUploadThing: StorageUploadPlan = {
    provider: "uploadthing",
    reason:
      preferredProvider === "uploadthing"
        ? "Uploading directly to your UploadThing pool (2 GB free)."
        : "Auto-routed to UploadThing primary pool (2 GB free, unlimited downloads).",
  };
  const chooseVercelBlob: StorageUploadPlan = {
    provider: "vercel_blob",
    reason:
      preferredProvider === "vercel_blob"
        ? "Uploading directly to your Vercel Blob pool (1 GB free)."
        : "Spilled over to Vercel Blob secondary pool (1 GB free).",
  };

  if (preferredProvider === "uploadthing") {
    if (uploadThingHasRoom) return chooseUploadThing;
    if (vercelBlobHasRoom) return chooseVercelBlob;
  } else if (preferredProvider === "vercel_blob") {
    if (vercelBlobHasRoom) return chooseVercelBlob;
    if (uploadThingHasRoom) return chooseUploadThing;
  } else {
    if (uploadThingHasRoom) return chooseUploadThing;
    if (vercelBlobHasRoom) return chooseVercelBlob;
  }

  if (!hasUploadThing && !hasVercelBlob) {
    if (process.env.VERCEL) {
      return {
        provider: "unavailable",
        reason:
          "No cloud storage token configured on Vercel. Add UPLOADTHING_TOKEN or BLOB_READ_WRITE_TOKEN, or share an external link.",
      };
    }
    return {
      provider: "local",
      reason:
        "Saved to local preview storage. Configure UPLOADTHING_TOKEN and/or BLOB_READ_WRITE_TOKEN on Vercel for the 3 GB hybrid cloud pool.",
    };
  }

  return {
    provider: "unavailable",
    reason:
      "The free cloud storage pool is currently full for this file size. Please share an external Drive/official link instead.",
  };
}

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

/**
 * Best-effort removal of a directly uploaded file from the free cloud pool.
 * Returns false when the provider is unconfigured, the URL is not verified, or
 * the provider call fails; callers should still treat the resource as removed.
 */
export async function deleteStoredFile(input: {
  storageProvider: StorageProvider;
  fileUrl: string;
}): Promise<boolean> {
  try {
    if (
      input.storageProvider === "uploadthing" &&
      process.env.UPLOADTHING_TOKEN &&
      isUploadThingHostedUrl(input.fileUrl)
    ) {
      const key = decodeURIComponent(new URL(input.fileUrl).pathname.replace(/^\/f\//, ""));
      if (!key) return false;
      const utapi = new UTApi({ token: process.env.UPLOADTHING_TOKEN });
      const res = await utapi.deleteFiles(key);
      return Boolean(res.success);
    }
    if (
      input.storageProvider === "vercel_blob" &&
      process.env.BLOB_READ_WRITE_TOKEN &&
      isVercelBlobHostedUrl(input.fileUrl)
    ) {
      await del(input.fileUrl, { token: process.env.BLOB_READ_WRITE_TOKEN });
      return true;
    }
  } catch {
    return false;
  }
  return false;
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
