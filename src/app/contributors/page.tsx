import {
  GithubLogo,
  InstagramLogo,
  LinkedinLogo,
  Trophy,
} from "@phosphor-icons/react/dist/ssr";
import { getContributorLeaderboard, getPlatformStats } from "@/lib/store";

export const dynamic = "force-dynamic";

const TONE_CLASS: Record<string, string> = {
  blue: "badge-blue",
  yellow: "badge-yellow",
  green: "badge-green",
  red: "badge-red",
};

export default async function ContributorsPage() {
  const [contributors, stats] = await Promise.all([
    getContributorLeaderboard(),
    getPlatformStats(),
  ]);

  return (
    <div className="space-y-8">
      <div className="max-w-2xl space-y-2">
        <p className="font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
          Community Recognition
        </p>
        <h1
          className="text-3xl font-normal tracking-[-0.025em]"
          style={{ fontFamily: "var(--font-serif)", color: "var(--text-strong)" }}
        >
          Contributors
        </h1>
        <p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
          Students who chose to share notes, past papers, or official circulars publicly. Posts
          submitted anonymously are intentionally excluded from this list and badges.
        </p>
      </div>

      {/* Subtle summary */}
      <div className="grid grid-cols-3 gap-3">
        <div className="surface-card p-4">
          <p className="font-mono text-xl font-medium" style={{ color: "var(--text-strong)" }}>
            {contributors.length}
          </p>
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>
            Public contributors
          </p>
        </div>
        <div className="surface-card p-4">
          <p className="font-mono text-xl font-medium" style={{ color: "var(--text-strong)" }}>
            {stats.totalResources}
          </p>
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>
            Resources pooled
          </p>
        </div>
        <div className="surface-card p-4">
          <p className="font-mono text-xl font-medium" style={{ color: "var(--text-strong)" }}>
            {stats.totalDownloads.toLocaleString()}
          </p>
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>
            Student downloads
          </p>
        </div>
      </div>

      {/* Leaderboard list */}
      <div className="space-y-2.5">
        {contributors.length === 0 ? (
          <div className="surface-card p-8 text-center text-sm" style={{ color: "var(--text-muted)" }}>
            No public contributors yet.
          </div>
        ) : (
          contributors.map((person, index) => (
            <div
              key={person.userId}
              className="surface-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <span
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md font-mono text-xs font-semibold"
                  style={{
                    background: index === 0 ? "var(--pastel-yellow-bg)" : "var(--surface-hover)",
                    color: index === 0 ? "var(--pastel-yellow-fg)" : "var(--text-muted)",
                  }}
                >
                  {index === 0 ? <Trophy size={15} weight="fill" /> : `#${index + 1}`}
                </span>
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-medium" style={{ color: "var(--text-strong)" }}>
                      {person.displayName}
                    </h2>
                    {(person.branchShort || person.semester) && (
                      <span className="font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                        {[person.branchShort, person.semester ? `Sem ${person.semester}` : null]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {person.badges.map((badge) => (
                      <span
                        key={badge.id}
                        title={badge.description}
                        className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-medium ${TONE_CLASS[badge.tone]}`}
                      >
                        {badge.label}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 sm:justify-end">
                <div className="flex items-center gap-4 font-mono text-xs" style={{ color: "var(--text-muted)" }}>
                  <span>
                    <strong style={{ color: "var(--text-strong)" }}>{person.totalUploads}</strong>{" "}
                    uploads
                  </span>
                  <span>
                    <strong style={{ color: "var(--text-strong)" }}>{person.helpfulVotes}</strong>{" "}
                    helpful
                  </span>
                </div>
                {(person.socialLinks.linkedin ||
                  person.socialLinks.github ||
                  person.socialLinks.instagram) && (
                  <div className="flex items-center gap-2" style={{ color: "var(--text-muted)" }}>
                    {person.socialLinks.linkedin && (
                      <a href={person.socialLinks.linkedin} target="_blank" rel="noreferrer" aria-label="LinkedIn" className="hover:opacity-70">
                        <LinkedinLogo size={16} weight="bold" />
                      </a>
                    )}
                    {person.socialLinks.github && (
                      <a href={person.socialLinks.github} target="_blank" rel="noreferrer" aria-label="GitHub" className="hover:opacity-70">
                        <GithubLogo size={16} weight="bold" />
                      </a>
                    )}
                    {person.socialLinks.instagram && (
                      <a href={person.socialLinks.instagram} target="_blank" rel="noreferrer" aria-label="Instagram" className="hover:opacity-70">
                        <InstagramLogo size={16} weight="bold" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
