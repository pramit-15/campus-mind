import type { Badge } from "@/types";

export function computeBadges(stats: {
  totalUploads: number;
  notesCount: number;
  pyqCount: number;
  helpfulVotes: number;
}): Badge[] {
  const badges: Badge[] = [];

  if (stats.totalUploads >= 1) {
    badges.push({
      id: "first-hero",
      label: "First Hero",
      description: "Shared their first study resource",
      tone: "green",
    });
  }
  if (stats.pyqCount >= 2) {
    badges.push({
      id: "pyq-hero",
      label: "PYQ Hero",
      description: "Preserved previous-year question papers",
      tone: "yellow",
    });
  }
  if (stats.notesCount >= 3) {
    badges.push({
      id: "notes-builder",
      label: "Notes Builder",
      description: "Built multi-unit lecture notes",
      tone: "blue",
    });
  }
  if (stats.helpfulVotes >= 20) {
    badges.push({
      id: "exam-lifesaver",
      label: "Exam Lifesaver",
      description: "Earned 20+ helpful votes from classmates",
      tone: "red",
    });
  }

  return badges;
}

export const RESOURCE_TYPE_META: Record<
  string,
  { label: string; shortLabel: string; tone: "blue" | "yellow" | "green" | "red" }
> = {
  notes: { label: "Lecture Notes", shortLabel: "Notes", tone: "blue" },
  handwritten: { label: "Handwritten Notes", shortLabel: "Handwritten", tone: "blue" },
  pyq: { label: "Previous Year Paper", shortLabel: "PYQ", tone: "yellow" },
  syllabus: { label: "Official Syllabus", shortLabel: "Syllabus", tone: "green" },
  presentation: { label: "Faculty Slides (PPT)", shortLabel: "Slides", tone: "blue" },
  timetable: { label: "Timetable", shortLabel: "Timetable", tone: "green" },
  notice: { label: "Notice / Circular", shortLabel: "Notice", tone: "red" },
};
