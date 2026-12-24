import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { REPORT_QUARANTINE_THRESHOLD, reportResource } from "@/lib/store";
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
  const body = (await req.json()) as {
    reason?: ReportItem["reason"];
    details?: string;
  };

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

  return NextResponse.json({
    reportCount: result.resource.reportCount,
    quarantined: result.quarantined,
    threshold: REPORT_QUARANTINE_THRESHOLD,
    message: result.quarantined
      ? `This resource reached ${REPORT_QUARANTINE_THRESHOLD} reports and has been moved to the hidden review queue for moderators.`
      : "Report recorded. Moderators will inspect this item.",
  });
}
