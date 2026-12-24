import { NextRequest, NextResponse } from "next/server";
import { getResources, getSubjectById } from "@/lib/store";
import { buildSubjectStudyPack } from "@/lib/study-pack";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const subject = await getSubjectById(id);
  if (!subject) {
    return NextResponse.json({ error: "Subject not found." }, { status: 404 });
  }

  const resources = await getResources({ subjectId: id, status: "published" });
  const studyPack = buildSubjectStudyPack(subject, resources);

  return NextResponse.json({ subject, studyPack });
}
