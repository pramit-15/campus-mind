// Client-safe upload policy shared by the browser uploader and server routes.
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

const EXTENSION_MIME_MAP: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
};

export const ALLOWED_EXTENSIONS = new Set(Object.keys(EXTENSION_MIME_MAP));

export function inferMimeTypeFromName(fileName: string): string | null {
  const match = /\.([a-z0-9]+)$/i.exec(fileName.trim());
  if (!match) return null;
  return EXTENSION_MIME_MAP[match[1].toLowerCase()] ?? null;
}

/**
 * Returns an allowed MIME type for the upload, or null when the file is not accepted.
 * Some browsers leave File.type empty (or as application/octet-stream) for Office files,
 * so fall back to the file extension only in those cases.
 */
export function normalizeUploadMimeType(
  mimeType: string | null | undefined,
  fileName: string
): string | null {
  const clean = (mimeType ?? "").split(";")[0].trim().toLowerCase();
  if (clean && ALLOWED_MIME_TYPES.has(clean)) return clean;
  if (!clean || clean === "application/octet-stream") {
    return inferMimeTypeFromName(fileName);
  }
  return null;
}
