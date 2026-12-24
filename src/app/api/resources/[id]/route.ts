import { NextRequest, NextResponse } from "next/server";
import {
  getResourceById,
  incrementResourceMetric,
  toggleResourceUpvote,
} from "@/lib/store";
import { getSessionUser } from "@/lib/auth";
import crypto from "node:crypto";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const resource = await getResourceById(id);
  if (!resource || resource.status !== "published") {
    return NextResponse.json({ error: "Resource not found." }, { status: 404 });
  }

  return NextResponse.json({
    resource: {
      ...resource,
      uploaderId: resource.isAnonymous ? "anonymous" : resource.uploaderId,
    },
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  let body: { action?: "view" | "download" | "upvote"; voterId?: string };
  try {
    body = (await req.json()) as { action?: "view" | "download" | "upvote"; voterId?: string };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const target = await getResourceById(id);
  if (!target || target.status !== "published") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (body.action === "view" || body.action === "download") {
    const updated = await incrementResourceMetric(id, body.action);
    if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({
      viewCount: updated.viewCount,
      downloadCount: updated.downloadCount,
    });
  }

  if (body.action === "upvote") {
    const user = await getSessionUser();
    const ip = req.headers.get("x-forwarded-for") ?? "local";
    const clientVoter =
      typeof body.voterId === "string" && body.voterId.length > 0 && body.voterId.length <= 64
        ? body.voterId
        : "browser";
    const voterKey = user
      ? `u:${user.id}`
      : `anon:${crypto.createHash("sha256").update(`${ip}:${clientVoter}`).digest("hex").slice(0, 16)}`;

    const result = await toggleResourceUpvote(id, voterKey);
    if (!result) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(result);
  }

  return NextResponse.json({ error: "Invalid action." }, { status: 400 });
}
