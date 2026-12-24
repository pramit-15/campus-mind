import Link from "next/link";
import { BIT_DURG_INFO } from "@/lib/seed-data";

export function Footer() {
  return (
    <footer className="border-t" style={{ borderColor: "var(--border)" }}>
      <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-8 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-6" style={{ color: "var(--text-muted)" }}>
        <div className="space-y-1">
          <p style={{ color: "var(--text-strong)" }} className="font-medium">
            CampusMind · {BIT_DURG_INFO.shortName}
          </p>
          <p>
            Student-maintained academic archive. Open to browse and download without login.
            Uploaders sign in for community accountability.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <a href={BIT_DURG_INFO.officialWebsite} target="_blank" rel="noreferrer" className="hover:underline">
            bitdurg.ac.in
          </a>
          <a href={BIT_DURG_INFO.csvtuUrl} target="_blank" rel="noreferrer" className="hover:underline">
            csvtu.ac.in
          </a>
          <Link href="/contributors" className="hover:underline">
            Contributors
          </Link>
          <Link href="/requests" className="hover:underline">
            Requests
          </Link>
        </div>
      </div>
    </footer>
  );
}
