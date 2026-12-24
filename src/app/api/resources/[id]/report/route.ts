import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  REPORT_QUARANTINE_THRESHOLD,
  getResourceById,
  reportResource,
} from "@/lib/store";
import type { ReportItem } from "@/types";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "Please sign in to report a resource so reports stay accountable." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const resource = await getResourceById(id);
  if (!resource || resource.status === "removed") {
    return NextResponse.json({ error: "Resource not found." }, { status: 404 });
  }
  if (resource.status !== "published") {
    return NextResponse.json(
      { error: "This resource is already in the hidden review queue for moderators." },
      { status: 409 }
    );
  }
  if (resource.uploaderId === user.id) {
    return NextResponse.json(
      { error: "You cannot report a resource that you uploaded." },
      { status: 400 }
    );
  }

  let body: { reason?: ReportItem["reason"]; details?: string } = {};
  try {
    body = (await req.json()) as { reason?: ReportItem["reason"]; details?: string };
  } catch {
    body = {};
  }

  const validReasons: ReportItem["reason"][] = [
    "irrelevant",
    "spam",
    "wrong_subject",
    "incorrect_info",
    "copyright",
  ];
  const reason = body.reason && validReasons.includes(body.reason) ? body.reason : "irrelevant";

  const result = await reportResource({
    resourceId: id,
    reporterId: user.id,
    reason,
    details: String(body.details ?? "").trim().slice(0, 500),
  });

  if (!result) {
    return NextResponse.json({ error: "Resource not found." }, { status: 404 });
  }

  if (result.duplicate) {
    return NextResponse.json({
      reportCount: result.resource.reportCount,
      quarantined: false,
      duplicate: true,
      threshold: REPORT_QUARANTINE_THRESHOLD,
      message: "You have already reported this resource. Moderators will review it.",
    });
  }

  return NextResponse.json({
    reportCount: result.resource.reportCount,
    quarantined: result.quarantined,
    duplicate: false,
    threshold: REPORT_QUARANTINE_THRESHOLD,
    message: result.quarantined
      ? `This resource reached ${REPORT_QUARANTINE_THRESHOLD} reports and has been moved to the hidden review queue for moderators.`
      : "Report recorded. Moderators will inspect this item.",
  });
}
