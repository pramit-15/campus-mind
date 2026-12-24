import { GoogleGenerativeAI } from "@google/generative-ai";
import type { AiVerdict, ResourceType, Subject } from "@/types";

const SPAM_PATTERNS = [
  /\bcasino\b|\bbet(ting)?\b|\bcrypto\s*airdrop\b|\bporn\b|\bnsfw\b|\bxxx\b/i,
  /\bfree\s*money\b|\bearn\s*\$\d+/i,
  /\bmeme\b|\bshitpost\b|\bprank\b|\broast\b|\bselfie\b|\bparty\s*pic\b|\bvacation\b/i,
  /\bmovie\s*download\b|\bcrack(ed)?\s*software\b|\btorrent\b/i,
];

const ACADEMIC_KEYWORDS = [
  "notes",
  "unit",
  "pyq",
  "question",
  "paper",
  "exam",
  "syllabus",
  "semester",
  "sem",
  "lecture",
  "lab",
  "practical",
  "csvtu",
  "bit",
  "durg",
  "btech",
  "algorithm",
  "matrix",
  "circuit",
  "theorem",
  "timetable",
  "notice",
  "assignment",
  "ppt",
  "handwritten",
  "dbms",
  "os",
  "dsa",
  "cn",
  "physics",
  "chemistry",
  "maths",
  "math",
  "mechanics",
  "electrical",
  "electronics",
  "programming",
];

export interface AiValidationResult {
  verdict: AiVerdict;
  confidence: number;
  reason: string;
  aiExtracted: boolean;
  provider: "gemini" | "heuristic";
  suggestedTags?: {
    subjectCode?: string;
    unitNumber?: number | null;
    resourceType?: ResourceType;
    examYear?: string;
    summary?: string;
    topics?: string[];
  };
}

function getGeminiModel() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  const genAI = new GoogleGenerativeAI(apiKey);
  return genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
}

export const isAiConfigured = () => Boolean(process.env.GEMINI_API_KEY);

function safeParseJson<T>(raw: string): T | null {
  try {
    const cleaned = raw.replace(/```json\s*|```\s*/gi, "").trim();
    return JSON.parse(cleaned) as T;
  } catch {
    return null;
  }
}

function heuristicValidate(params: {
  title: string;
  description: string;
  fileName: string;
  externalUrl?: string;
  subject?: Subject;
}): AiValidationResult {
  const combined = `${params.title} ${params.description} ${params.fileName} ${params.externalUrl ?? ""}`;
  const lower = combined.toLowerCase();

  for (const rx of SPAM_PATTERNS) {
    if (rx.test(combined)) {
      return {
        verdict: "review",
        confidence: 88,
        reason: "AI-check flagged potential non-academic or spam terms. Moved to hidden review queue for a moderator.",
        aiExtracted: true,
        provider: "heuristic",
      };
    }
  }

  const unitMatch = combined.match(/\b(?:unit|ch|chapter|module)\s*[-_:]?\s*([1-5])\b/i);
  const yearMatch = combined.match(/\b(201\d|202\d)(?:\s*-\s*(?:20)?\d{2})?\b/);

  let suggestedType: ResourceType | undefined;
  if (/\bpyq\b|question\s*paper|mid\s*sem|end\s*sem|ese|ct[-\s]?[12]/i.test(lower)) {
    suggestedType = "pyq";
  } else if (/syllabus|scheme|curriculum/i.test(lower)) {
    suggestedType = "syllabus";
  } else if (/timetable|schedule|routine/i.test(lower)) {
    suggestedType = "timetable";
  } else if (/notice|circular/i.test(lower)) {
    suggestedType = "notice";
  } else if (/\.pptx?$|\bppt\b|slide|presentation/i.test(lower)) {
    suggestedType = "presentation";
  } else if (/handwritten|scan|notebook/i.test(lower)) {
    suggestedType = "handwritten";
  } else if (/note|lecture|pdf/i.test(lower)) {
    suggestedType = "notes";
  }

  const academicHits = ACADEMIC_KEYWORDS.filter((kw) => lower.includes(kw)).length;
  const matchesSubject =
    params.subject &&
    (lower.includes(params.subject.code.toLowerCase()) ||
      params.subject.name
        .toLowerCase()
        .split(/\s+/)
        .some((w) => w.length > 3 && lower.includes(w)));

  const matchedTopics: string[] = [];
  if (params.subject) {
    for (const unit of params.subject.units) {
      for (const topic of unit.topics) {
        const keywords = topic
          .toLowerCase()
          .split(/\s+/)
          .filter((w) => w.length > 4);
        if (keywords.some((kw) => lower.includes(kw))) {
          matchedTopics.push(topic);
        }
      }
    }
  }

  if (params.title.trim().length < 5) {
    return {
      verdict: "review",
      confidence: 70,
      reason: "Title is too short to confirm coursework relevance. Sent to hidden review queue.",
      aiExtracted: true,
      provider: "heuristic",
    };
  }

  if (academicHits === 0 && !matchesSubject) {
    return {
      verdict: "review",
      confidence: 62,
      reason: "No clear academic keywords matched this subject. Sent to hidden review queue for moderator verification.",
      aiExtracted: true,
      provider: "heuristic",
    };
  }

  const confidence = Math.min(94, 66 + academicHits * 7 + (matchesSubject ? 14 : 0));

  return {
    verdict: "approved",
    confidence,
    reason: matchesSubject
      ? "Relevant to the selected BIT Durg subject. Verify AI-extracted tags."
      : "Looks like valid college coursework material. Verify AI-extracted tags.",
    aiExtracted: true,
    provider: "heuristic",
    suggestedTags: {
      subjectCode: params.subject?.code,
      unitNumber: unitMatch ? Number(unitMatch[1]) : null,
      resourceType: suggestedType,
      examYear: yearMatch?.[0],
      topics: matchedTopics.slice(0, 4),
    },
  };
}

export async function validateAndTagResource(params: {
  title: string;
  description: string;
  fileName: string;
  mimeType?: string;
  externalUrl?: string;
  subject?: Subject;
  imageBase64?: string;
}): Promise<AiValidationResult> {
  const model = getGeminiModel();

  if (!model) {
    return heuristicValidate(params);
  }

  try {
    const prompt = `You are CampusMind's coursework relevance validator for BIT Durg (B.Tech college library).
Analyze the submission below and decide if it is legitimate college coursework (notes, handwritten notes, PYQs, syllabus, slides, timetables, notices) OR spam/irrelevant/abusive junk.

Submission:
- Title: ${params.title}
- Description: ${params.description}
- Filename: ${params.fileName}
- External URL: ${params.externalUrl ?? "none"}
- Selected Subject: ${params.subject ? `${params.subject.code} - ${params.subject.name} (Sem ${params.subject.semester})` : "unspecified"}
- Known unit topics: ${params.subject ? params.subject.units.map((u) => `Unit ${u.number}: ${u.topics.join(", ")}`).join(" | ") : "none"}

Return STRICT JSON only (no markdown):
{
  "verdict": "approved" | "review" | "rejected",
  "confidence": 0-100,
  "reason": "short 1-sentence reason",
  "suggestedTags": {
    "subjectCode": "string or null",
    "unitNumber": 1-5 or null,
    "resourceType": "notes"|"handwritten"|"pyq"|"syllabus"|"presentation"|"timetable"|"notice",
    "examYear": "string or null",
    "summary": "short 1-line summary",
    "topics": ["matching topics"]
  }
}`;

    const parts: Array<string | { inlineData: { data: string; mimeType: string } }> = [prompt];

    if (params.imageBase64 && params.mimeType?.startsWith("image/")) {
      parts.push({
        inlineData: {
          data: params.imageBase64,
          mimeType: params.mimeType,
        },
      });
    }

    const result = await model.generateContent(parts);
    const text = result.response.text();
    const parsed = safeParseJson<{
      verdict?: AiVerdict;
      confidence?: number;
      reason?: string;
      suggestedTags?: AiValidationResult["suggestedTags"];
    }>(text);

    if (parsed && parsed.verdict && typeof parsed.confidence === "number") {
      return {
        verdict: parsed.verdict,
        confidence: Math.max(0, Math.min(100, Math.round(parsed.confidence))),
        reason: parsed.reason ?? "Checked by Gemini AI.",
        aiExtracted: true,
        provider: "gemini",
        suggestedTags: parsed.suggestedTags,
      };
    }
  } catch {
    // Graceful fallback to local heuristic validator
  }

  return heuristicValidate(params);
}

export async function extractTagsFromHeading(params: {
  fileName: string;
  title?: string;
  mimeType?: string;
  imageBase64?: string;
  subjects: Subject[];
}): Promise<{
  subjectId?: string;
  subjectCode?: string;
  semester?: number;
  unitNumber?: number | null;
  resourceType?: ResourceType;
  academicYear?: string;
  examSession?: string;
  suggestedTitle?: string;
  topics: string[];
  provider: "gemini" | "heuristic";
  aiNote: string;
}> {
  const model = getGeminiModel();
  const subjectList = params.subjects.map((s) => `${s.id} | ${s.code} | ${s.name} | Sem ${s.semester}`).join("\n");

  if (model) {
    try {
      const prompt = `Extract academic metadata from this college document filename/heading/image for BIT Durg.
Match against this subject list if possible:
${subjectList}

Filename: ${params.fileName}
Current title: ${params.title ?? ""}

Return STRICT JSON only:
{
  "subjectId": "matching id or null",
  "subjectCode": "string or null",
  "semester": 1-8 or null,
  "unitNumber": 1-5 or null,
  "resourceType": "notes"|"handwritten"|"pyq"|"syllabus"|"presentation"|"timetable"|"notice",
  "academicYear": "e.g. 2024-25",
  "examSession": "e.g. Nov-Dec 2024 or null",
  "suggestedTitle": "clean concise title",
  "topics": ["up to 4 topic names"]
}`;
      const parts: Array<string | { inlineData: { data: string; mimeType: string } }> = [prompt];
      if (params.imageBase64 && params.mimeType?.startsWith("image/")) {
        parts.push({
          inlineData: { data: params.imageBase64, mimeType: params.mimeType },
        });
      }
      const res = await model.generateContent(parts);
      const parsed = safeParseJson<{
        subjectId?: string;
        subjectCode?: string;
        semester?: number;
        unitNumber?: number | null;
        resourceType?: ResourceType;
        academicYear?: string;
        examSession?: string;
        suggestedTitle?: string;
        topics?: string[];
      }>(res.response.text());

      if (parsed) {
        return {
          ...parsed,
          topics: parsed.topics ?? [],
          provider: "gemini",
          aiNote: "AI-extracted from heading/filename. Please verify before publishing.",
        };
      }
    } catch {
      // fall back to heuristic
    }
  }

  const raw = `${params.fileName} ${params.title ?? ""}`.replace(/\.[^.]+$/, "");
  const lower = raw.toLowerCase();
  const unitMatch = raw.match(/\b(?:unit|mod(?:ule)?|u|ch)[-_.\s]*([1-5])\b/i);
  const yearMatch = raw.match(/\b(201\d|202\d)\b/);

  let matchedSubject: Subject | undefined;
  for (const s of params.subjects) {
    const codeNorm = s.code.toLowerCase().replace(/[^a-z0-9]/g, "");
    const rawNorm = lower.replace(/[^a-z0-9]/g, "");
    const initials = s.name
      .split(/\s+/)
      .filter((w) => !["and", "of", "for", "the", "in"].includes(w.toLowerCase()))
      .map((w) => w[0]?.toLowerCase())
      .join("");
    if (
      rawNorm.includes(codeNorm) ||
      (initials.length >= 2 && new RegExp(`\\b${initials}\\b`, "i").test(raw)) ||
      lower.includes(s.name.toLowerCase().slice(0, 10))
    ) {
      matchedSubject = s;
      break;
    }
  }

  let resourceType: ResourceType = "notes";
  if (/pyq|paper|ese|ct|mid.?sem|question/i.test(lower)) resourceType = "pyq";
  else if (/syllabus|scheme/i.test(lower)) resourceType = "syllabus";
  else if (/timetable|routine/i.test(lower)) resourceType = "timetable";
  else if (/notice|circular/i.test(lower)) resourceType = "notice";
  else if (/ppt|slide/i.test(lower)) resourceType = "presentation";
  else if (/hand|scan|written/i.test(lower)) resourceType = "handwritten";

  const cleanTitle = raw
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());

  const yearNum = yearMatch ? Number(yearMatch[1]) : 2024;
  return {
    subjectId: matchedSubject?.id,
    subjectCode: matchedSubject?.code,
    semester: matchedSubject?.semester,
    unitNumber: unitMatch ? Number(unitMatch[1]) : null,
    resourceType,
    academicYear: `${yearNum}-${String((yearNum + 1) % 100).padStart(2, "0")}`,
    examSession: yearMatch ? `Nov-Dec ${yearNum}` : undefined,
    suggestedTitle: cleanTitle || "Coursework Resource",
    topics: matchedSubject
      ? matchedSubject.units
          .filter((u) => !unitMatch || u.number === Number(unitMatch[1]))
          .flatMap((u) => u.topics)
          .slice(0, 3)
      : [],
    provider: "heuristic",
    aiNote: "AI-extracted locally from filename/heading. Please verify before publishing.",
  };
}
