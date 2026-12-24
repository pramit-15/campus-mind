import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  createRequest,
  getRequests,
  getSubjectById,
  upvoteRequest,
} from "@/lib/store";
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

  const body = (await req.json()) as {
    title?: string;
    details?: string;
    subjectId?: string;
    resourceType?: ResourceType;
    isAnonymous?: boolean;
  };

  if (!body.title?.trim() || !body.subjectId) {
    return NextResponse.json(
      { error: "Request title and subject are required." },
      { status: 400 }
    );
  }

  const subject = await getSubjectById(body.subjectId);
  if (!subject) {
    return NextResponse.json({ error: "Subject not found." }, { status: 404 });
  }

  const created = await createRequest({
    title: body.title.trim().slice(0, 140),
    details: String(body.details ?? "").trim().slice(0, 500),
    subjectId: subject.id,
    semester: subject.semester,
    resourceType: body.resourceType ?? "notes",
    requesterId: user.id,
    isAnonymous: Boolean(body.isAnonymous),
  });

  return NextResponse.json({ request: created }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const body = (await req.json()) as { id?: string };
  if (!body.id) {
    return NextResponse.json({ error: "Request ID required." }, { status: 400 });
  }
  const updated = await upvoteRequest(body.id);
  if (!updated) {
    return NextResponse.json({ error: "Request not found." }, { status: 404 });
  }
  return NextResponse.json({ request: updated });
}
