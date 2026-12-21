import { AiServiceError } from "../integrations/ai/ai-provider.js";
import {
  AI_CONTENT_LIMITS,
  type AiAnswer,
  type GeneratedSection,
} from "../validators/ai.validator.js";
import type { ResumeSource } from "./resume-source.js";

export interface EntryBullets {
  index: number;
  bullets: string[];
}

export interface GeneratedContent {
  summary?: string;
  skills?: string[];
  experience?: EntryBullets[];
  projects?: EntryBullets[];
}

const NUMBER = /\d+(?:[.,]\d+)*/g;

const UNITS = [
  "",
  "",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const ONES = ["", "one", ...UNITS.slice(2, 10)];

// "one" is left out: it is mostly used as a word ("one of the developers"), not a figure.
const NUMBER_WORDS = new Map<string, string>([
  ...UNITS.flatMap((word, value) => (word ? [[word, String(value)] as const] : [])),
  ...TENS.flatMap((tens, t) =>
    tens
      ? [
          [tens, String(t * 10)] as const,
          ...ONES.slice(1).map((one, o) => [`${tens}-${one}`, String(t * 10 + o + 1)] as const),
        ]
      : [],
  ),
]);

/** Words for large amounts. A bullet may only use one its entry also uses. */
const SCALE_WORDS = /\b(hundreds?|thousands?|millions?|billions?|dozens?)\b/gi;

/** Figures in a text, whether written as digits or as words ("twelve" counts as 12). */
function numbersIn(text: string) {
  const words = text.toLowerCase().match(/[a-z]+(?:-[a-z]+)?/g) ?? [];
  return new Set([
    ...(text.match(NUMBER) ?? []),
    ...words.flatMap((word) => NUMBER_WORDS.get(word) ?? []),
    ...(text.match(SCALE_WORDS) ?? []).map((word) => word.toLowerCase().replace(/s$/, "")),
  ]);
}

/** Bullets for real entries only, without numbers that the entry's own text does not contain. */
function checkEntries(
  answer: { index: number; bullets: string[] }[] | undefined,
  entries: readonly object[],
  section: string,
  warnings: string[],
): EntryBullets[] {
  const seen = new Set<number>();
  let invented = 0;
  const result: EntryBullets[] = [];

  for (const { index, bullets } of answer ?? []) {
    const entry = entries[index];
    if (!Number.isInteger(index) || !entry || seen.has(index)) continue;
    seen.add(index);

    const known = numbersIn(JSON.stringify(entry));
    const kept = bullets
      .map((bullet) => bullet.trim())
      .filter((bullet) => bullet.length > 0 && bullet.length <= AI_CONTENT_LIMITS.bullet)
      .filter((bullet) => {
        const ok = [...numbersIn(bullet)].every((number) => known.has(number));
        if (!ok) invented += 1;
        return ok;
      })
      .slice(0, AI_CONTENT_LIMITS.bulletsPerEntry);

    if (kept.length > 0) result.push({ index, bullets: kept });
  }

  if (invented > 0) {
    warnings.push(
      `Removed ${String(invented)} ${section} bullet point${invented === 1 ? "" : "s"} with numbers not found in your profile.`,
    );
  }
  return result.sort((a, b) => a.index - b.index);
}

/**
 * Cleans an AI answer and enforces what the prompt asks for, without trusting the model to
 * have followed it (SDD section 7.1: "The system will validate AI response before
 * displaying or saving it").
 */
export function checkGeneratedContent(
  answer: AiAnswer,
  resume: ResumeSource,
  sections: readonly GeneratedSection[],
): { content: GeneratedContent; warnings: string[] } {
  const warnings: string[] = [];
  const content: GeneratedContent = {};

  if (sections.includes("summary")) {
    const summary = answer.summary?.trim() ?? "";
    if (summary.length === 0 || summary.length > AI_CONTENT_LIMITS.summary) {
      throw new AiServiceError("invalid_response", "Summary missing or too long");
    }
    content.summary = summary;
  }

  if (sections.includes("skills")) {
    // Only the user's own skills, in the suggested order, using the user's spelling. Any skill
    // left out by the AI is added back at the end, so none are lost.
    const own = new Map((resume.skills ?? []).map((skill) => [skill.toLowerCase(), skill]));
    const suggested = (answer.skills ?? [])
      .map((skill) => own.get(skill.trim().toLowerCase()))
      .filter((skill): skill is string => skill !== undefined);
    const added = (answer.skills ?? []).length - suggested.length;
    const ordered = [...new Set([...suggested, ...own.values()])];
    if (added > 0) {
      warnings.push(
        `Removed ${String(added)} skill${added === 1 ? "" : "s"} that ${added === 1 ? "is" : "are"} not in your profile.`,
      );
    }
    content.skills = ordered;
  }

  if (sections.includes("experience")) {
    content.experience = checkEntries(
      answer.experience,
      resume.experience ?? [],
      "experience",
      warnings,
    );
  }
  if (sections.includes("projects")) {
    content.projects = checkEntries(answer.projects, resume.projects ?? [], "project", warnings);
  }

  const empty =
    !content.summary &&
    !content.skills?.length &&
    !content.experience?.length &&
    !content.projects?.length;
  if (empty) throw new AiServiceError("invalid_response", "No usable content in the answer");

  return { content, warnings };
}
