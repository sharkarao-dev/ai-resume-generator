import { AiServiceError } from "../integrations/ai/index.js";
import type { ResumeDocument } from "../models/resume.model.js";
import { AppError } from "../utils/errors.js";
import {
  aiAnswerSchema,
  type GeneratedSection,
  type GenerateResumeInput,
} from "../validators/ai.validator.js";
import { checkGeneratedContent } from "./generated-content.check.js";
import { checkCompleteness } from "./resume-completeness.js";
import {
  answerSchema,
  buildPrompt,
  demoAnswer,
  SYSTEM_PROMPT,
} from "./resume-generation.prompt.js";
import { runAiTask } from "./ai-task.service.js";
import { findOwnedResume } from "./resume.service.js";

/**
 * The sections that can be written for this resume. The resume must be complete (FR003), and
 * bullet points need entries to write about.
 */
export function sectionsToWrite(
  resume: ResumeDocument,
  requested: readonly GeneratedSection[],
): GeneratedSection[] {
  const completeness = checkCompleteness(resume);
  if (!completeness.isComplete) {
    throw new AppError(
      422,
      "Complete your resume before generating content",
      completeness.missing.map((item) => `Missing: ${item}`),
    );
  }
  const sections = requested.filter(
    (section) =>
      (section !== "experience" || resume.experience.length > 0) &&
      (section !== "projects" || resume.projects.length > 0),
  );
  if (sections.length === 0) {
    throw new AppError(422, "Add experience or projects to generate bullet points for them");
  }
  return sections;
}

/**
 * Generates resume content for the user to review (FR004, UC003). Nothing is saved to the
 * resume: the user edits and approves it first, then saves it with saveAiContent.
 */
export async function generateResumeContent(userId: string, input: GenerateResumeInput) {
  const resume = await findOwnedResume(userId, input.resumeId);

  const sections = sectionsToWrite(resume, input.sections);

  return runAiTask(
    userId,
    {
      name: "generate-resume",
      system: SYSTEM_PROMPT,
      prompt: buildPrompt(resume, sections, input.targetRole),
      schema: answerSchema(sections),
      demo: () => demoAnswer(resume, sections, input.targetRole),
    },
    (output) => {
      const parsed = aiAnswerSchema.safeParse(output);
      if (!parsed.success) {
        throw new AiServiceError("invalid_response", "Answer did not match the schema");
      }
      const { content, warnings } = checkGeneratedContent(parsed.data, resume, sections);
      return {
        content,
        sections,
        ...(input.targetRole && { targetRole: input.targetRole }),
        warnings,
      };
    },
  );
}
