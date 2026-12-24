import { getSubjects } from "@/lib/store";
import { getStoragePoolStatus } from "@/lib/storage";
import { isAiConfigured } from "@/lib/ai";
import { UploadForm } from "@/components/UploadForm";

export const dynamic = "force-dynamic";

export default async function UploadPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string }>;
}) {
  const params = await searchParams;
  const subjects = await getSubjects();
  const storageInfo = getStoragePoolStatus();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-1.5">
        <p className="font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
          Contribute to BIT Durg Archive
        </p>
        <h1
          className="text-3xl font-normal tracking-[-0.025em]"
          style={{ fontFamily: "var(--font-serif)", color: "var(--text-strong)" }}
        >
          Upload notes, PYQs, or timetables
        </h1>
      </div>

      <UploadForm
        subjects={subjects}
        defaultSubjectId={params.subject}
        storageInfo={storageInfo}
        aiMode={isAiConfigured() ? "gemini-flash" : "local-heuristic"}
      />
    </div>
  );
}
