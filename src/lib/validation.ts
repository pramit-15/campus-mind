import type { ResourceType, SocialLinks } from "@/types";

export const RESOURCE_TYPE_VALUES: ResourceType[] = [
  "notes",
  "handwritten",
  "pyq",
  "syllabus",
  "presentation",
  "timetable",
  "notice",
];

export function isValidResourceType(value: unknown): value is ResourceType {
  return typeof value === "string" && (RESOURCE_TYPE_VALUES as string[]).includes(value);
}

/** Accepts only clean http(s) URLs and returns the normalized URL string. */
export function normalizeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    if (parsed.toString().length > 2000) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/** Exact/suffix hostname check so "bitdurg.ac.in.evil.com" never counts as official. */
export function isOfficialHostUrl(raw?: string | null): boolean {
  if (!raw) return false;
  try {
    const hostname = new URL(raw).hostname.toLowerCase().replace(/\.$/, "");
    return (
      hostname === "bitdurg.ac.in" ||
      hostname.endsWith(".bitdurg.ac.in") ||
      hostname === "csvtu.ac.in" ||
      hostname.endsWith(".csvtu.ac.in")
    );
  } catch {
    return false;
  }
}

export function isUploadThingHostedUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return false;
    const hostname = parsed.hostname.toLowerCase();
    const isHost = hostname === "utfs.io" || hostname === "ufs.sh" || hostname.endsWith(".ufs.sh");
    return isHost && parsed.pathname.startsWith("/f/") && !parsed.pathname.includes("..");
  } catch {
    return false;
  }
}

export function isVercelBlobHostedUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return false;
    const hostname = parsed.hostname.toLowerCase();
    return (
      hostname.endsWith(".public.blob.vercel-storage.com") &&
      parsed.pathname.startsWith("/campusmind/") &&
      !parsed.pathname.includes("..")
    );
  } catch {
    return false;
  }
}

const SOCIAL_HOSTS: Record<keyof SocialLinks, string> = {
  linkedin: "linkedin.com",
  github: "github.com",
  instagram: "instagram.com",
};

const SOCIAL_LABELS: Record<keyof SocialLinks, string> = {
  linkedin: "LinkedIn",
  github: "GitHub",
  instagram: "Instagram",
};

function normalizeSocialUrl(raw: unknown, kind: keyof SocialLinks): string | undefined | { error: string } {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== "string") return { error: `${SOCIAL_LABELS[kind]} link must be a URL.` };
  let candidate = raw.trim();
  if (!candidate) return undefined;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(candidate)) {
    candidate = `https://${candidate}`;
  }
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { error: `${SOCIAL_LABELS[kind]} link is not a valid URL.` };
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { error: `${SOCIAL_LABELS[kind]} link must use https://.` };
  }
  if (parsed.username || parsed.password) {
    return { error: `${SOCIAL_LABELS[kind]} link cannot include credentials.` };
  }
  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");
  const base = SOCIAL_HOSTS[kind];
  if (hostname !== base && !hostname.endsWith(`.${base}`)) {
    return { error: `${SOCIAL_LABELS[kind]} link must be a ${base} URL.` };
  }
  parsed.protocol = "https:";
  if (parsed.toString().length > 220) {
    return { error: `${SOCIAL_LABELS[kind]} link is too long.` };
  }
  return parsed.toString();
}

export function sanitizeSocialLinksInput(input: {
  linkedin?: unknown;
  github?: unknown;
  instagram?: unknown;
}): { links: SocialLinks; errors: string[] } {
  const links: SocialLinks = {};
  const errors: string[] = [];
  for (const kind of ["linkedin", "github", "instagram"] as const) {
    const result = normalizeSocialUrl(input[kind], kind);
    if (result === undefined) continue;
    if (typeof result === "object") {
      errors.push(result.error);
    } else {
      links[kind] = result;
    }
  }
  return { links, errors };
}
