import { createRequire } from "node:module";
import path from "node:path";
import pdfmake from "pdfmake";
import { AppError } from "../utils/errors.js";
import type { PdfContent } from "../validators/pdf.validator.js";
import { reconcileAiContent, type StoredAiContent } from "./resume-ai-content.js";
import { checkCompleteness } from "./resume-completeness.js";
import { buildResumePdf, type PdfResume } from "./resume-pdf.layout.js";
import { findOwnedResume } from "./resume.service.js";

// pdfmake can fetch images and read files named in a document. This app's documents name
// neither, so all web access is refused and only the bundled font files may be read.
const fontDir = path.join(
  path.dirname(createRequire(import.meta.url).resolve("pdfmake")),
  "..",
  "fonts",
  "Roboto",
);
const font = (file: string) => path.join(fontDir, file);
const fonts = {
  Roboto: {
    normal: font("Roboto-Regular.ttf"),
    bold: font("Roboto-Medium.ttf"),
    italics: font("Roboto-Italic.ttf"),
    bolditalics: font("Roboto-MediumItalic.ttf"),
  },
};
const fontFiles = new Set(Object.values(fonts.Roboto));
pdfmake.setFonts(fonts);
pdfmake.setUrlAccessPolicy(() => false);
pdfmake.setLocalAccessPolicy((file) => fontFiles.has(file));

/** A file name made from the resume's title, using only letters, digits and dashes. */
export function pdfFileName(title: string): string {
  const base = title
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 60)
    .replace(/^-|-$/g, "");
  return `${base || "resume"}.pdf`;
}

/** Renders a resume with the layout in resume-pdf.layout.ts. */
export async function renderResumePdf(
  resume: PdfResume,
  ai: Partial<StoredAiContent> | null,
): Promise<Buffer> {
  return pdfmake.createPdf(buildResumePdf(resume, ai)).getBuffer();
}

/**
 * The user's resume as a PDF (FR009, UC006). Needs a complete resume, like AI generation.
 * With content "ai", the AI content the user saved replaces the profile's summary, skills
 * and bullet points where there is some.
 */
export async function exportResumePdf(userId: string, resumeId: string, content: PdfContent) {
  const resume = await findOwnedResume(userId, resumeId);
  const { isComplete, missing } = checkCompleteness(resume);
  if (!isComplete) {
    throw new AppError(422, "Complete your resume before exporting it", [
      `Missing: ${missing.join(", ")}`,
    ]);
  }

  const ai =
    content === "ai"
      ? reconcileAiContent(resume.aiGeneratedContent as Partial<StoredAiContent> | null, resume)
      : null;

  let buffer: Buffer;
  try {
    buffer = await renderResumePdf(resume.toObject(), ai);
  } catch (err) {
    console.error(`PDF export failed for resume ${resumeId}:`, err);
    throw new AppError(500, "The PDF could not be created. Please try again.");
  }
  return { buffer, fileName: pdfFileName(resume.title) };
}
