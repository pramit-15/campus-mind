import { notFound } from "next/navigation";
import { getBranches, getResources, getSubjectById } from "@/lib/store";
import { buildSubjectStudyPack } from "@/lib/study-pack";
import { SubjectWorkspace } from "@/components/SubjectWorkspace";

export const dynamic = "force-dynamic";

export default async function SubjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const subject = await getSubjectById(id);
  if (!subject) notFound();

  const [branches, resources] = await Promise.all([
    getBranches(),
    getResources({ subjectId: id, status: "published" }),
  ]);

  const studyPack = buildSubjectStudyPack(subject, resources);

  return (
    <SubjectWorkspace
      subject={subject}
      branches={branches}
      initialResources={resources}
      studyPack={studyPack}
    />
  );
}
