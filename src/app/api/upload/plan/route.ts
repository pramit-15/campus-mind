import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getPlatformStats } from "@/lib/store";
import {
  MAX_DIRECT_UPLOAD_BYTES,
  planStorageUpload,
  type StoragePreference,
} from "@/lib/storage";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "Please sign in to upload resources." },
      { status: 401 }
    );
  }

  let body: { size?: number; preference?: string };
  try {
    body = (await req.json()) as { size?: number; preference?: string };
  } catch {
    return NextResponse.json({ error: "Invalid upload plan request." }, { status: 400 });
  }

  const size = Number(body.size);
  if (!Number.isFinite(size) || size <= 0) {
    return NextResponse.json({ error: "A valid file size is required." }, { status: 400 });
  }
  if (size > MAX_DIRECT_UPLOAD_BYTES) {
    return NextResponse.json(
      {
        error:
          "Direct files must be 15 MB or smaller. For larger files, paste a Google Drive or official link.",
      },
      { status: 400 }
    );
  }

  const preference: StoragePreference =
    body.preference === "uploadthing" || body.preference === "vercel_blob"
      ? body.preference
      : "auto";

  const stats = await getPlatformStats();
  const plan = planStorageUpload({
    size,
    preferredProvider: preference,
    currentUploadthingBytes: stats.storageUsed.uploadthingBytes,
    currentVercelBlobBytes: stats.storageUsed.vercelBlobBytes,
  });

  if (plan.provider === "unavailable") {
    return NextResponse.json({ error: plan.reason, provider: plan.provider }, { status: 409 });
  }

  return NextResponse.json(plan);
}
