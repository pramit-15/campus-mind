import { NextRequest, NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { getSessionUser } from "@/lib/auth";
import { ALLOWED_MIME_TYPES, MAX_DIRECT_UPLOAD_BYTES } from "@/lib/upload-policy";

// Issues short-lived Vercel Blob client upload tokens so browsers upload directly
// to Blob storage, bypassing Vercel's ~4.5 MB serverless request body limit.
export async function POST(req: NextRequest) {
  let body: HandleUploadBody;
  try {
    body = (await req.json()) as HandleUploadBody;
  } catch {
    return NextResponse.json({ error: "Invalid upload token request." }, { status: 400 });
  }

  try {
    const jsonResponse = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        const user = await getSessionUser();
        if (!user) {
          throw new Error("Please sign in to upload resources.");
        }
        if (
          !pathname.startsWith("campusmind/") ||
          pathname.includes("..") ||
          pathname.length > 220
        ) {
          throw new Error("Invalid upload path.");
        }
        return {
          allowedContentTypes: Array.from(ALLOWED_MIME_TYPES),
          maximumSizeInBytes: MAX_DIRECT_UPLOAD_BYTES,
          addRandomSuffix: true,
          cacheControlMaxAge: 60 * 60 * 24 * 30,
          tokenPayload: JSON.stringify({ userId: user.id }),
        };
      },
      onUploadCompleted: async () => {
        // The authenticated browser finalizes resource metadata via POST /api/resources.
      },
    });
    return NextResponse.json(jsonResponse);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not authorize Vercel Blob upload.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
