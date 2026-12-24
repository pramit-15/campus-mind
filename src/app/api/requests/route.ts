import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { getSessionUser } from "@/lib/auth";
import {
  createRequest,
  getRequests,
  getSubjectById,
  toggleRequestUpvote,
} from "@/lib/store";
import { isValidResourceType } from "@/lib/validation";
import type { ResourceType } from "@/types";

export async function GET() {
  const requests = await getRequests();
  const sanitized = requests.map((r) => ({
    ...r,
    requesterId: r.isAnonymous ? "anonymous" : r.requesterId,
  }));
  return NextResponse.json({ requests: sanitized });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "Please sign in to post a note or PYQ request." },
      { status: 401 }
    );
  }

  let body: {
    title?: string;
    details?: string;
    subjectId?: string;
    resourceType?: ResourceType;
    isAnonymous?: boolean;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const title = String(body.title ?? "").trim();
  if (!title || !body.subjectId) {
    return NextResponse.json(
      { error: "Request title and subject are required." },
      { status: 400 }
    );
  }
  if (title.length > 140) {
    return NextResponse.json(
      { error: "Request title must be 140 characters or fewer." },
      { status: 400 }
    );
  }

  const subject = await getSubjectById(String(body.subjectId));
  if (!subject) {
    return NextResponse.json({ error: "Subject not found." }, { status: 404 });
  }

  const resourceType = isValidResourceType(body.resourceType) ? body.resourceType : "notes";

  const created = await createRequest({
    title,
    details: String(body.details ?? "").trim().slice(0, 500),
    subjectId: subject.id,
    semester: subject.semester,
    resourceType,
    requesterId: user.id,
    isAnonymous: Boolean(body.isAnonymous),
  });

  return NextResponse.json({ request: created }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  let body: { id?: string; voterId?: string };
  try {
    body = (await req.json()) as { id?: string; voterId?: string };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (!body.id) {
    return NextResponse.json({ error: "Request ID required." }, { status: 400 });
  }

  const user = await getSessionUser();
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  const clientVoter =
    typeof body.voterId === "string" && body.voterId.length > 0 && body.voterId.length <= 64
      ? body.voterId
      : "browser";
  const voterKey = user
    ? `u:${user.id}`
    : `anon:${crypto.createHash("sha256").update(`${ip}:${clientVoter}`).digest("hex").slice(0, 16)}`;

  const updated = await toggleRequestUpvote(body.id, voterKey);
  if (!updated) {
    return NextResponse.json({ error: "Request not found." }, { status: 404 });
  }
  return NextResponse.json({ request: updated.request, upvoted: updated.upvoted });
}
