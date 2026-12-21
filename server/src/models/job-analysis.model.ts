import { model, Schema, type HydratedDocument, type InferSchemaType } from "mongoose";

// Request bodies are checked by validators/job.validator.ts, and AI answers by
// services/job-analysis.check.ts, before anything reaches the database.

const options = { _id: false } as const;

const requirements = new Schema(
  {
    skills: [String],
    keywords: [String],
    responsibilities: [String],
    qualifications: [String],
  },
  options,
);

const feedback = new Schema(
  { section: String, status: { type: String, enum: ["good", "improve"] }, message: String },
  options,
);

const scoreBreakdown = new Schema(
  { keywords: Number, completeness: Number, relevance: Number, formatting: Number },
  options,
);

/**
 * A job description, what was found in it (FR006), and its match against one of the user's
 * resumes (FR007) and the tailoring suggestions (FR008). SDD section 5, JOB_ANALYSES.
 */
const jobAnalysisSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    jobTitle: { type: String, default: null },
    jobDescription: { type: String, required: true },
    requirements: { type: requirements, required: true },
    // Skills and keywords together: what the resume is matched against.
    extractedKeywords: [String],
    analysisProvider: { type: String, required: true },

    // Set by matching; null until then.
    resumeId: { type: Schema.Types.ObjectId, ref: "Resume", default: null },
    atsScore: { type: Number, default: null },
    scoreBreakdown: { type: scoreBreakdown, default: null },
    matchedKeywords: { type: [String], default: [] },
    missingKeywords: { type: [String], default: [] },
    feedback: { type: [feedback], default: [] },
    matchedAt: { type: Date, default: null },

    // Suggestions only; the user saves what they accept with PUT /api/resumes/:id/ai-content.
    tailoredContent: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true },
);

jobAnalysisSchema.index({ userId: 1, createdAt: -1 });

export type JobAnalysisFields = InferSchemaType<typeof jobAnalysisSchema>;
export type JobAnalysisDocument = HydratedDocument<JobAnalysisFields>;
export const JobAnalysis = model("JobAnalysis", jobAnalysisSchema);
