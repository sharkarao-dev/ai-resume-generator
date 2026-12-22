import { env } from "../config/env.js";
import { AiServiceError } from "../integrations/ai/index.js";
import type { ResumeDocument } from "../models/resume.model.js";
import { JobAnalysis, type JobAnalysisDocument } from "../models/job-analysis.model.js";
import { AppError, ConflictError, NotFoundError } from "../utils/errors.js";
import { aiAnswerSchema, GENERATED_SECTIONS } from "../validators/ai.validator.js";
import {
  jobAnalysisAnswerSchema,
  type AnalyzeJobInput,
  type MatchJobInput,
  type TailoredResumeInput,
  type TailorJobInput,
} from "../validators/job.validator.js";
import { runAiTask } from "./ai-task.service.js";
import { scoreResume } from "./ats-score.js";
import { checkGeneratedContent } from "./generated-content.check.js";
import { checkJobAnalysis } from "./job-analysis.check.js";
import {
  ANALYSIS_SYSTEM_PROMPT,
  analysisAnswerSchema,
  buildAnalysisPrompt,
  demoAnalysis,
  redactContactDetails,
} from "./job-analysis.prompt.js";
import { answerSchema } from "./resume-generation.prompt.js";
import { sectionsToWrite } from "./resume-generation.service.js";
import {
  buildTailorPrompt,
  demoTailoring,
  removeMissingClaims,
  suggestionsFor,
  TAILOR_SYSTEM_PROMPT,
  type TailoringJob,
} from "./resume-tailoring.js";
import { copyResumeForJob, findOwnedResume } from "./resume.service.js";

// An analysis that does not exist and one that belongs to someone else get the same answer
// (NFR004).
const notFound = () => new NotFoundError("Job analysis not found");

function toAnalysisResponse(analysis: JobAnalysisDocument) {
  const { _id, userId: _owner, __v: _version, resumeId, ...fields } = analysis.toObject();
  return { id: String(_id), ...fields, resumeId: resumeId ? String(resumeId) : null };
}

function toAnalysisSummary(analysis: JobAnalysisDocument) {
  return {
    id: analysis.id,
    jobTitle: analysis.jobTitle ?? null,
    keywordCount: analysis.extractedKeywords.length,
    resumeId: analysis.resumeId ? String(analysis.resumeId) : null,
    atsScore: analysis.atsScore ?? null,
    matchedAt: analysis.matchedAt ?? null,
    createdAt: analysis.createdAt,
  };
}

// Analysis IDs are checked by the route before they reach the service.
async function findOwnedAnalysis(userId: string, analysisId: string) {
  const analysis = await JobAnalysis.findOne({ _id: analysisId, userId });
  if (!analysis) throw notFound();
  return analysis;
}

/**
 * Reads a job description and keeps what it asks for (FR006, UC004). Contact details are
 * removed before the AI service sees it, and anything the description does not contain is
 * dropped from the answer.
 */
export async function analyzeJob(userId: string, input: AnalyzeJobInput) {
  // Checked before calling the AI, so a full history costs nothing. Two simultaneous
  // requests could both pass; going over by one is acceptable.
  const count = await JobAnalysis.countDocuments({ userId });
  if (count >= env.JOB_ANALYSES_PER_USER_MAX) {
    throw new ConflictError(
      `You can keep at most ${String(env.JOB_ANALYSES_PER_USER_MAX)} job analyses. Delete one to analyze another.`,
    );
  }

  const description = redactContactDetails(input.jobDescription);
  const result = await runAiTask(
    userId,
    {
      name: "analyze-job",
      system: ANALYSIS_SYSTEM_PROMPT,
      prompt: buildAnalysisPrompt(description, input.jobTitle),
      schema: analysisAnswerSchema,
      demo: () => demoAnalysis(description, input.jobTitle),
    },
    (output) => {
      const parsed = jobAnalysisAnswerSchema.safeParse(output);
      if (!parsed.success) {
        throw new AiServiceError("invalid_response", "Answer did not match the schema");
      }
      return { checked: checkJobAnalysis(parsed.data, description, input.jobTitle) };
    },
  );

  const { checked } = result;
  if (checked.extractedKeywords.length === 0) {
    throw new AppError(
      422,
      "No skills or requirements were found in this job description. Paste the full description and try again.",
    );
  }

  const analysis = await JobAnalysis.create({
    userId,
    jobTitle: checked.jobTitle,
    jobDescription: input.jobDescription,
    requirements: checked.requirements,
    extractedKeywords: checked.extractedKeywords,
    analysisProvider: result.provider,
  });
  return {
    analysis: toAnalysisResponse(analysis),
    warnings:
      checked.removed > 0
        ? [
            `Removed ${String(checked.removed)} ${checked.removed === 1 ? "item" : "items"} the AI listed that the job description does not contain.`,
          ]
        : [],
  };
}

/** Scores a resume against the job and makes it the analysis's matched resume. */
async function saveMatch(analysis: JobAnalysisDocument, resume: ResumeDocument) {
  const result = scoreResume(resume.toObject(), {
    jobTitle: analysis.jobTitle ?? null,
    requirements: analysis.requirements,
  });
  analysis.set({ resumeId: resume._id, ...result, matchedAt: new Date() });
  await analysis.save();
  return toAnalysisResponse(analysis);
}

/**
 * Scores one of the user's resumes against an analysed job (FR007, UC005 steps 1 to 4) and
 * saves the result on the analysis. Matching again, with the same or another resume,
 * replaces the previous result.
 */
export async function matchJob(userId: string, input: MatchJobInput) {
  const analysis = await findOwnedAnalysis(userId, input.analysisId);
  const resume = await findOwnedResume(userId, input.resumeId);
  return saveMatch(analysis, resume);
}

/**
 * Writes resume content for the matched job (FR008, UC005 steps 5 and 6). Like resume
 * generation, nothing is saved to the resume: the user edits what they accept and saves it
 * with PUT /api/resumes/:id/ai-content. The suggestions are kept on the analysis.
 */
export async function tailorResume(userId: string, input: TailorJobInput) {
  const analysis = await findOwnedAnalysis(userId, input.analysisId);
  if (!analysis.resumeId) {
    throw new AppError(422, "Match this job with one of your resumes first");
  }
  const resume = await findOwnedResume(userId, String(analysis.resumeId));
  const sections = sectionsToWrite(resume, GENERATED_SECTIONS);

  // Scored again, because the resume may have changed since it was matched.
  const { missingKeywords } = scoreResume(resume.toObject(), {
    jobTitle: analysis.jobTitle ?? null,
    requirements: analysis.requirements,
  });
  const job: TailoringJob = {
    jobTitle: analysis.jobTitle ?? null,
    requirements: analysis.requirements,
    missingKeywords,
  };

  const result = await runAiTask(
    userId,
    {
      name: "tailor-resume",
      system: TAILOR_SYSTEM_PROMPT,
      prompt: buildTailorPrompt(resume, sections, job),
      schema: answerSchema(sections),
      demo: () => demoTailoring(resume, sections, job),
    },
    (output) => {
      const parsed = aiAnswerSchema.safeParse(output);
      if (!parsed.success) {
        throw new AiServiceError("invalid_response", "Answer did not match the schema");
      }
      const checked = checkGeneratedContent(parsed.data, resume, sections);
      const honest = removeMissingClaims(checked.content, missingKeywords);
      return { content: honest.content, warnings: [...checked.warnings, ...honest.warnings] };
    },
  );

  const tailored = {
    resumeId: String(resume._id),
    ...(analysis.jobTitle && { targetRole: analysis.jobTitle }),
    sections,
    content: result.content,
    suggestions: suggestionsFor(job),
    warnings: result.warnings,
    provider: result.provider,
    model: result.model,
    createdAt: new Date(),
  };
  analysis.tailoredContent = tailored;
  await analysis.save();
  return { analysisId: analysis.id, ...tailored };
}

/**
 * Saves reviewed content as a new resume for the job, leaving the original as it was, and
 * matches the job with the new resume so its score is of the version the user will send.
 */
export async function createTailoredResume(userId: string, input: TailoredResumeInput) {
  const analysis = await findOwnedAnalysis(userId, input.analysisId);
  const { document, response } = await copyResumeForJob(userId, input.resumeId, {
    title: input.title,
    content: input.content,
    tailoredFor: { analysisId: analysis._id, jobTitle: analysis.jobTitle ?? null },
  });
  return { resume: response, analysis: await saveMatch(analysis, document) };
}

/** The user's analyses, newest first, as summaries for the dashboard. */
export async function listAnalyses(userId: string) {
  const analyses = await JobAnalysis.find({ userId }).sort({ createdAt: -1 });
  return analyses.map(toAnalysisSummary);
}

export async function getAnalysis(userId: string, analysisId: string) {
  return toAnalysisResponse(await findOwnedAnalysis(userId, analysisId));
}

export async function deleteAnalysis(userId: string, analysisId: string) {
  const { deletedCount } = await JobAnalysis.deleteOne({ _id: analysisId, userId });
  if (deletedCount === 0) throw notFound();
}
