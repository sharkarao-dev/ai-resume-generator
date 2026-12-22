import { model, Schema, type HydratedDocument, type InferSchemaType } from "mongoose";
import { RESUME_COLORS, RESUME_TEMPLATES } from "../validators/resume.validator.js";

// Request bodies are fully checked by validators/resume.validator.ts before they reach the
// database. This schema describes the stored shape and keeps unknown fields out.

const options = { _id: false } as const;

const link = new Schema({ label: String, url: String }, options);

const education = new Schema(
  {
    institution: String,
    degree: String,
    fieldOfStudy: String,
    startDate: String,
    endDate: String,
    grade: String,
    description: String,
  },
  options,
);

const experience = new Schema(
  {
    jobTitle: String,
    company: String,
    location: String,
    startDate: String,
    endDate: String,
    current: Boolean,
    description: String,
  },
  options,
);

const project = new Schema(
  { name: String, role: String, technologies: [String], link: String, description: String },
  options,
);

const certification = new Schema(
  { name: String, issuer: String, date: String, link: String },
  options,
);

const language = new Schema({ name: String, proficiency: String }, options);

const tailoredFor = new Schema(
  { analysisId: { type: Schema.Types.ObjectId, ref: "JobAnalysis" }, jobTitle: String },
  options,
);

const resumeSchema = new Schema(
  {
    // Every query includes the owner, so users only ever reach their own resumes (NFR004).
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true },
    // Resumes saved before templates existed have none stored, and read as classic in charcoal.
    template: { type: String, enum: RESUME_TEMPLATES, default: "classic" },
    color: { type: String, enum: RESUME_COLORS, default: "charcoal" },
    personalInfo: {
      fullName: String,
      headline: String,
      email: String,
      phone: String,
      location: String,
      summary: String,
      links: [link],
    },
    education: [education],
    experience: [experience],
    projects: [project],
    skills: [String],
    certifications: [certification],
    languages: [language],
    // Written by the AI generation feature (PR 4), never directly by clients.
    aiGeneratedContent: { type: Schema.Types.Mixed, default: null },
    // The job this resume was copied and tailored for. The title is kept here, so the label
    // stays if the job analysis is deleted. null for every other resume.
    tailoredFor: { type: tailoredFor, default: null },
  },
  { timestamps: true },
);

// Serves the owner's resume list, newest first.
resumeSchema.index({ userId: 1, updatedAt: -1 });

export type ResumeDocument = HydratedDocument<InferSchemaType<typeof resumeSchema>>;

export const Resume = model("Resume", resumeSchema);
