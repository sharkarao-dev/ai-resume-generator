import { env } from "../config/env.js";
import { Resume, type ResumeDocument } from "../models/resume.model.js";
import { ConflictError, NotFoundError } from "../utils/errors.js";
import { isObjectId } from "../utils/object-id.js";
import type { ResumeInput } from "../validators/resume.validator.js";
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
    createdAt: resume.createdAt,
    updatedAt: resume.updatedAt,
  };
}

async function findOwned(userId: string, resumeId: string) {
  if (!isObjectId(resumeId)) throw notFound();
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
  return toResumeResponse(await findOwned(userId, resumeId));
}

export async function createResume(userId: string, input: ResumeInput) {
  // Two simultaneous requests could both pass this check; the limit guards against abuse,
  // so going over by one is acceptable.
  const count = await Resume.countDocuments({ userId });
  if (count >= env.RESUMES_PER_USER_MAX) {
    throw new ConflictError(
      `You can keep at most ${String(env.RESUMES_PER_USER_MAX)} resumes. Delete one to create another.`,
    );
  }
  const resume = await Resume.create({ ...input, userId });
  return toResumeResponse(resume);
}

/** Replaces the profile with the input (PUT). AI-generated content is kept. */
export async function updateResume(userId: string, resumeId: string, input: ResumeInput) {
  const resume = await findOwned(userId, resumeId);
  resume.set(input);
  await resume.save();
  return toResumeResponse(resume);
}

export async function deleteResume(userId: string, resumeId: string) {
  if (!isObjectId(resumeId)) throw notFound();
  const { deletedCount } = await Resume.deleteOne({ _id: resumeId, userId });
  if (deletedCount === 0) throw notFound();
}
