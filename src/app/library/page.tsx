import { getBranches, getResources, getSubjects } from "@/lib/store";
import { LibraryExplorer } from "@/components/LibraryExplorer";

export const dynamic = "force-dynamic";

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{
    branch?: string;
    semester?: string;
    q?: string;
    view?: string;
  }>;
}) {
  const params = await searchParams;
  const [branches, subjects, resources] = await Promise.all([
    getBranches(),
    getSubjects(),
    getResources({ status: "published" }),
  ]);

  return (
    <LibraryExplorer
      branches={branches}
      subjects={subjects}
      initialResources={resources}
      initialBranch={params.branch}
      initialSemester={params.semester}
      initialQuery={params.q}
      initialView={params.view}
    />
  );
}
