import { AiServiceError, getAiProvider } from "../integrations/ai/index.js";
import { AiRequestLog } from "../models/ai-request-log.model.js";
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
import { findOwnedResume } from "./resume.service.js";

/** What the user is told for each kind of AI failure (SRS NFR005: meaningful, retryable). */
const FAILURE_MESSAGES = {
  busy: [503, "The AI service is busy right now. Please try again in a minute."],
  unavailable: [503, "The AI service is not available right now. Please try again."],
  timeout: [504, "The AI service took too long to answer. Please try again."],
  misconfigured: [503, "The AI service is not available right now. Please try again."],
  blocked: [
    422,
    "The AI service declined to write this content. Edit the text in your resume and try again.",
  ],
  invalid_response: [502, "The AI service gave an unusable answer. Please try again."],
} as const;

/**
 * Generates resume content for the user to review (FR004, UC003). Nothing is saved to the
 * resume: the user edits and approves it first, then saves it with saveAiContent.
 */
export async function generateResumeContent(userId: string, input: GenerateResumeInput) {
  const resume = await findOwnedResume(userId, input.resumeId);

  const completeness = checkCompleteness(resume);
  if (!completeness.isComplete) {
    throw new AppError(
      422,
      "Complete your resume before generating content",
      completeness.missing.map((item) => `Missing: ${item}`),
    );
  }

  // Bullet points need entries to write about.
  const sections = input.sections.filter(
    (section: GeneratedSection) =>
      (section !== "experience" || resume.experience.length > 0) &&
      (section !== "projects" || resume.projects.length > 0),
  );
  if (sections.length === 0) {
    throw new AppError(422, "Add experience or projects to generate bullet points for them");
  }

  const provider = getAiProvider();
  const started = Date.now();
  const log = (status: "success" | "failed", extra: { tokens?: number; error?: string }) =>
    AiRequestLog.create({
      userId,
      requestType: "generate-resume",
      provider: provider.name,
      model: provider.model,
      status,
      tokenEstimate: extra.tokens ?? null,
      durationMs: Date.now() - started,
      errorMessage: extra.error ?? null,
    });

  try {
    const result = await provider.run({
      name: "generate-resume",
      system: SYSTEM_PROMPT,
      prompt: buildPrompt(resume, sections, input.targetRole),
      schema: answerSchema(sections),
      demo: () => demoAnswer(resume, sections, input.targetRole),
    });

    const parsed = aiAnswerSchema.safeParse(result.output);
    if (!parsed.success) {
      throw new AiServiceError("invalid_response", "Answer did not match the schema");
    }
    const { content, warnings } = checkGeneratedContent(parsed.data, resume, sections);

    await log("success", { ...(result.tokens !== undefined && { tokens: result.tokens }) });
    return {
      content,
      sections,
      ...(input.targetRole && { targetRole: input.targetRole }),
      provider: provider.name,
      model: provider.model,
      warnings,
    };
  } catch (error) {
    if (!(error instanceof AiServiceError)) throw error;
    await log("failed", { error: `${error.kind}: ${error.detail}` });
    if (error.kind === "misconfigured") {
      console.error(`AI service is misconfigured: ${error.detail}`);
    }
    const [status, message] = FAILURE_MESSAGES[error.kind];
    throw new AppError(status, message);
  }
}
