import type { Types } from "mongoose";
import { env } from "../config/env.js";
import { Resume, type ResumeDocument } from "../models/resume.model.js";
import { ConflictError, NotFoundError, ValidationError } from "../utils/errors.js";
import type { AiContentInput } from "../validators/ai.validator.js";
import type { ResumeInput, TemplateInput } from "../validators/resume.validator.js";
import {
  aiContentProblems,
  reconcileAiContent,
  toStoredAiContent,
  type StoredAiContent,
} from "./resume-ai-content.js";
import { checkCompleteness } from "./resume-completeness.js";

// A resume that does not exist and one that belongs to someone else get the same answer,
// so the API never reveals which resume IDs exist (NFR004).
const notFound = () => new NotFoundError("Resume not found");

function toResumeResponse(resume: ResumeDocument) {
  const { _id, userId: _owner, __v: _version, ...fields } = resume.toObject();
  return { id: String(_id), ...fields, completeness: checkCompleteness(fields) };
}

function toResumeSummary(resume: ResumeDocument) {
  return {
    id: resume.id,
    title: resume.title,
    fullName: resume.personalInfo?.fullName ?? null,
    completeness: checkCompleteness(resume),
    tailoredFor: resume.tailoredFor ?? null,
    createdAt: resume.createdAt,
    updatedAt: resume.updatedAt,
  };
}

// Resume IDs are checked by the route (validateParams) before they reach the service.
export async function findOwnedResume(userId: string, resumeId: string) {
  const resume = await Resume.findOne({ _id: resumeId, userId });
  if (!resume) throw notFound();
  return resume;
}

/** The user's resumes, most recently changed first, as summaries for the dashboard. */
export async function listResumes(userId: string) {
  const resumes = await Resume.find({ userId }).sort({ updatedAt: -1 });
  return resumes.map(toResumeSummary);
}

export async function getResume(userId: string, resumeId: string) {
  return toResumeResponse(await findOwnedResume(userId, resumeId));
}

async function checkResumeLimit(userId: string) {
  // Two simultaneous requests could both pass this check; the limit guards against abuse,
  // so going over by one is acceptable.
  const count = await Resume.countDocuments({ userId });
  if (count >= env.RESUMES_PER_USER_MAX) {
    throw new ConflictError(
      `You can keep at most ${String(env.RESUMES_PER_USER_MAX)} resumes. Delete one to create another.`,
    );
  }
}

export async function createResume(userId: string, input: ResumeInput) {
  await checkResumeLimit(userId);
  const resume = await Resume.create({ ...input, userId });
  return toResumeResponse(resume);
}

/**
 * Copies one of the user's resumes for a job, with the content they reviewed for it (FR008).
 * The original is not changed, so one resume can be tailored for any number of jobs.
 */
export async function copyResumeForJob(
  userId: string,
  resumeId: string,
  copy: {
    title: string;
    content: AiContentInput;
    tailoredFor: { analysisId: Types.ObjectId; jobTitle: string | null };
  },
) {
  const source = await findOwnedResume(userId, resumeId);
  const problems = aiContentProblems(copy.content, source);
  if (problems.length > 0) throw new ValidationError(problems);
  await checkResumeLimit(userId);

  // Everything the user filled in, but nothing that belongs to the original document.
  const { _id, __v, createdAt: _created, updatedAt: _updated, ...profile } = source.toObject();
  const resume = await Resume.create({
    ...profile,
    userId,
    title: copy.title,
    aiGeneratedContent: toStoredAiContent(copy.content, source),
    tailoredFor: copy.tailoredFor,
  });
  return { document: resume, response: toResumeResponse(resume) };
}

/**
 * Replaces the profile with the input (PUT). Saved AI content is kept, except for parts
 * whose entry or skill no longer exists.
 */
export async function updateResume(userId: string, resumeId: string, input: ResumeInput) {
  const resume = await findOwnedResume(userId, resumeId);
  resume.set(input);
  resume.aiGeneratedContent = reconcileAiContent(
    resume.aiGeneratedContent as Partial<StoredAiContent> | null,
    resume,
  );
  await resume.save();
  return toResumeResponse(resume);
}

/** Changes only how the resume looks, so it cannot overwrite edits made elsewhere. */
export async function saveTemplate(userId: string, resumeId: string, look: TemplateInput) {
  const resume = await findOwnedResume(userId, resumeId);
  resume.set({ template: look.template, color: look.color });
  await resume.save();
  return toResumeResponse(resume);
}

/** Saves AI content after the user has reviewed and edited it (FR005, UC003 step 7). */
export async function saveAiContent(userId: string, resumeId: string, input: AiContentInput) {
  const resume = await findOwnedResume(userId, resumeId);
  const problems = aiContentProblems(input, resume);
  if (problems.length > 0) throw new ValidationError(problems);
  resume.aiGeneratedContent = toStoredAiContent(input, resume);
  await resume.save();
  return toResumeResponse(resume);
}

export async function deleteResume(userId: string, resumeId: string) {
  const { deletedCount } = await Resume.deleteOne({ _id: resumeId, userId });
  if (deletedCount === 0) throw notFound();
}
