import { z } from "zod";
import { aiContentSchema, generateResumeSchema } from "../validators/ai.validator.js";
import { loginSchema, registerSchema } from "../validators/auth.validator.js";
import {
  analyzeJobSchema,
  matchJobSchema,
  tailoredResumeSchema,
  tailorJobSchema,
} from "../validators/job.validator.js";
import { resumeSchema, templateSchema } from "../validators/resume.validator.js";

/**
 * The API's OpenAPI 3.1 description, served by Swagger UI at /api/docs.
 *
 * Request bodies are generated from the same Zod schemas that validate requests, so a change
 * to a validation rule changes the docs too. Rules Zod cannot express as JSON Schema, such as
 * the common-password check, are described in words. tests/api-docs.test.ts fails if a route
 * is added to the app without being documented here, or documented without existing.
 */

// --- Schemas -------------------------------------------------------------------------------

function jsonSchema(schema: z.ZodType) {
  // "input" describes what a client sends, before trimming and lowercasing.
  const { $schema: _dialect, ...rest } = z.toJSONSchema(schema, { io: "input" });
  return rest;
}

const publicUser = z.object({
  id: z.string().meta({ example: "6765f1c2a1b2c3d4e5f60718" }),
  name: z.string().meta({ example: "Ayesha Khan" }),
  email: z.string().meta({ format: "email", example: "ayesha@example.com" }),
  role: z.enum(["user", "admin"]),
});

const errorResponse = z.object({
  success: z.literal(false),
  message: z.string(),
  errors: z
    .array(z.string())
    .optional()
    .meta({ description: "One message per invalid field. Present on validation errors only." }),
});

/** The success format from SDD section 6.2, wrapping a response's data. */
function successResponse(data: Record<string, unknown>, example: string) {
  return {
    type: "object",
    properties: {
      success: { const: true },
      message: { type: "string", example },
      data,
    },
    required: ["success", "message", "data"],
  };
}

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });

const resumeRequest = jsonSchema(resumeSchema) as {
  properties: Record<string, unknown>;
  required: string[];
};

const completeness = {
  type: "object",
  description: "What FR003 still needs before AI generation: name, email, education and skills.",
  properties: {
    isComplete: { type: "boolean" },
    missing: {
      type: "array",
      items: { type: "string" },
      example: ["Email", "At least one skill"],
    },
  },
  required: ["isComplete", "missing"],
};

const timestamp = { type: "string", format: "date-time" };

const tailoredFor = {
  type: ["object", "null"],
  description:
    "The job this resume was copied and tailored for (POST /api/jobs/tailored-resume). null " +
    "for every other resume. Stays if the job analysis is deleted.",
  properties: {
    analysisId: { type: "string" },
    jobTitle: { type: ["string", "null"], example: "Junior Frontend Developer" },
  },
  required: ["analysisId", "jobTitle"],
};

/** A stored resume: the request fields, always present in a response, plus server fields. */
const resume = {
  type: "object",
  properties: {
    id: { type: "string", example: "6765f2d4a1b2c3d4e5f60719" },
    ...resumeRequest.properties,
    aiGeneratedContent: {
      type: ["object", "null"],
      description:
        "Content the user generated, reviewed and saved with PUT /api/resumes/{id}/ai-content. " +
        "null until then. Bullets and skills that no longer match the profile are dropped " +
        "when the profile is updated.",
      properties: {
        targetRole: { type: "string" },
        summary: { type: "string" },
        skills: { type: "array", items: { type: "string" } },
        experience: { type: "array", items: ref("SavedEntryBullets") },
        projects: { type: "array", items: ref("SavedEntryBullets") },
        savedAt: timestamp,
      },
      required: ["skills", "experience", "projects"],
    },
    tailoredFor,
    completeness: ref("Completeness"),
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  required: [
    "id",
    "title",
    "template",
    "color",
    "personalInfo",
    "education",
    "experience",
    "projects",
    "skills",
    "certifications",
    "languages",
    "aiGeneratedContent",
    "tailoredFor",
    "completeness",
    "createdAt",
    "updatedAt",
  ],
};

const entryBullets = {
  type: "object",
  properties: {
    index: { type: "integer", description: "Position of the entry in the resume's list" },
    bullets: { type: "array", items: { type: "string" } },
  },
  required: ["index", "bullets"],
};

const savedEntryBullets = {
  type: "object",
  properties: {
    index: { type: "integer" },
    label: {
      type: "string",
      description: 'The entry it was written for, e.g. "Intern at Tech Co"',
    },
    bullets: { type: "array", items: { type: "string" } },
  },
  required: ["index", "label", "bullets"],
};

const generatedContent = {
  type: "object",
  description: "Only the sections that were generated are present.",
  properties: {
    summary: { type: "string" },
    skills: {
      type: "array",
      items: { type: "string" },
      description: "The user's own skills, reordered. Never new ones.",
    },
    experience: { type: "array", items: ref("EntryBullets") },
    projects: { type: "array", items: ref("EntryBullets") },
  },
};

const generationResult = {
  type: "object",
  properties: {
    content: ref("GeneratedContent"),
    sections: { type: "array", items: { type: "string" } },
    targetRole: { type: "string" },
    provider: { type: "string", enum: ["gemini", "demo"] },
    model: { type: "string" },
    warnings: {
      type: "array",
      items: { type: "string" },
      description: "What was removed from the AI answer because it was not in the profile.",
      example: ["Removed 1 experience bullet point with numbers not found in your profile."],
    },
  },
  required: ["content", "sections", "provider", "model", "warnings"],
};

const strings = { type: "array", items: { type: "string" } };
const nullableTimestamp = { type: ["string", "null"], format: "date-time" };

const jobRequirements = {
  type: "object",
  description: "What the job asks for. Every skill and keyword appears in the description.",
  properties: {
    skills: { ...strings, example: ["React", "TypeScript", "REST API"] },
    keywords: { ...strings, example: ["Communication", "Fintech"] },
    responsibilities: { ...strings, example: ["Integrate REST APIs with the backend team"] },
    qualifications: { ...strings, example: ["Bachelor's degree in Computer Science"] },
  },
  required: ["skills", "keywords", "responsibilities", "qualifications"],
};

const scoreFeedback = {
  type: "object",
  properties: {
    section: {
      type: "string",
      enum: [
        "skills",
        "keywords",
        "relevance",
        "contact",
        "summary",
        "education",
        "experience",
        "formatting",
      ],
    },
    status: { type: "string", enum: ["improve", "good"] },
    message: {
      type: "string",
      example: "The job asks for TypeScript, which your resume does not mention.",
    },
  },
  required: ["section", "status", "message"],
};

const scoreBreakdown = {
  type: ["object", "null"],
  description:
    "Points per factor (SDD 7.2): keywords out of 40, completeness 25, relevance 20, formatting 15.",
  properties: {
    keywords: { type: "integer", example: 28 },
    completeness: { type: "integer", example: 25 },
    relevance: { type: "integer", example: 12 },
    formatting: { type: "integer", example: 15 },
  },
};

const tailoredFields = {
  resumeId: { type: "string" },
  targetRole: { type: "string", description: "The job's title, when known" },
  sections: strings,
  content: ref("GeneratedContent"),
  suggestions: {
    ...strings,
    description: "Missing requirements the user may add, only if they are true.",
    example: [
      "The job asks for TypeScript. If you have used it, add it to your skills and say where you used it.",
    ],
  },
  warnings: {
    ...strings,
    description: "What was removed from the AI answer because the profile does not show it.",
  },
  provider: { type: "string", enum: ["gemini", "demo"] },
  model: { type: "string" },
  createdAt: timestamp,
};
const tailoredRequired = [
  "resumeId",
  "sections",
  "content",
  "suggestions",
  "warnings",
  "provider",
  "model",
  "createdAt",
];

const jobAnalysis = {
  type: "object",
  properties: {
    id: { type: "string" },
    jobTitle: { type: ["string", "null"], example: "Junior Frontend Developer" },
    jobDescription: { type: "string", description: "As the user pasted it" },
    requirements: ref("JobRequirements"),
    extractedKeywords: {
      ...strings,
      description: "Skills and keywords together: what a resume is matched against.",
    },
    analysisProvider: { type: "string", enum: ["gemini", "demo"] },
    resumeId: {
      type: ["string", "null"],
      description: "The resume last matched against this job. null until matched.",
    },
    atsScore: {
      type: ["integer", "null"],
      description: "Estimated fit out of 100. Not the result of any company's real ATS.",
      example: 80,
    },
    scoreBreakdown,
    matchedKeywords: strings,
    missingKeywords: strings,
    feedback: {
      type: "array",
      items: ref("ScoreFeedback"),
      description: "What to improve first, then what is already good.",
    },
    matchedAt: nullableTimestamp,
    tailoredContent: {
      type: ["object", "null"],
      description: "The latest tailoring suggestions (POST /api/jobs/tailor). null until then.",
      properties: tailoredFields,
      required: tailoredRequired,
    },
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  required: [
    "id",
    "jobTitle",
    "jobDescription",
    "requirements",
    "extractedKeywords",
    "resumeId",
    "atsScore",
    "matchedKeywords",
    "missingKeywords",
    "feedback",
  ],
};

const jobAnalysisSummary = {
  type: "object",
  properties: {
    id: { type: "string" },
    jobTitle: { type: ["string", "null"] },
    keywordCount: { type: "integer" },
    resumeId: { type: ["string", "null"] },
    atsScore: { type: ["integer", "null"] },
    matchedAt: nullableTimestamp,
    createdAt: timestamp,
  },
  required: ["id", "jobTitle", "keywordCount", "resumeId", "atsScore", "matchedAt", "createdAt"],
};

const tailoringResult = {
  type: "object",
  properties: { analysisId: { type: "string" }, ...tailoredFields },
  required: ["analysisId", ...tailoredRequired],
};

const resumeSummary = {
  type: "object",
  properties: {
    id: { type: "string" },
    title: { type: "string" },
    fullName: { type: ["string", "null"] },
    completeness: ref("Completeness"),
    tailoredFor,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  required: ["id", "title", "fullName", "completeness", "tailoredFor", "createdAt", "updatedAt"],
};
const emptyObject = { type: "object", additionalProperties: false };

// --- Responses -----------------------------------------------------------------------------

function ok(description: string, data: Record<string, unknown>, message: string) {
  return {
    description,
    content: { "application/json": { schema: successResponse(data, message) } },
  };
}

function error(description: string, message: string) {
  return {
    description,
    content: {
      "application/json": { schema: ref("ErrorResponse"), example: { success: false, message } },
    },
  };
}

const validationError = {
  description: "Invalid input. `errors` lists every problem.",
  content: {
    "application/json": {
      schema: ref("ErrorResponse"),
      example: {
        success: false,
        message: "Validation failed",
        errors: ["Email is not valid", "Password must be at least 8 characters"],
      },
    },
  },
};

const unauthorized = error(
  "Missing, invalid or expired token, or the account was logged out everywhere or deleted",
  "Please log in to continue",
);
const tooManyAttempts = error(
  "Rate limit reached for this network address",
  "Too many attempts. Please try again in 15 minutes.",
);

const bearer = [{ bearerAuth: [] }];

const resumeNotFound = error(
  "No resume with this ID belongs to the user. Another user's resume gets the same answer.",
  "Resume not found",
);

const invalidResumeId = {
  description: "The ID is malformed (not 24 hex characters), or the body is invalid.",
  content: {
    "application/json": {
      schema: ref("ErrorResponse"),
      example: { success: false, message: "Validation failed", errors: ["Resume ID is not valid"] },
    },
  },
};

/** Failures of any request that calls the AI service. */
const aiErrors = {
  429: error(
    "The user reached AI_RATE_LIMIT_MAX requests for this window. Resume writing, job " +
      "analysis and tailoring share one allowance.",
    "You have used all your AI requests for now. Please try again in 60 minutes.",
  ),
  502: error(
    "The AI service gave an unusable answer. Safe to retry.",
    "The AI service gave an unusable answer. Please try again.",
  ),
  503: error(
    "The AI service is busy or unavailable, after one automatic retry for temporary errors. Safe to retry.",
    "The AI service is busy right now. Please try again in a minute.",
  ),
  504: error(
    "The AI service did not answer within AI_TIMEOUT_MS. Safe to retry.",
    "The AI service took too long to answer. Please try again.",
  ),
};

const analysisNotFound = error(
  "No analysis with this ID belongs to the user. Another user's analysis gets the same answer.",
  "Job analysis not found",
);

const analysisIdParameter = {
  name: "id",
  in: "path",
  required: true,
  description: "The job analysis's ID",
  schema: { type: "string", pattern: "^[a-fA-F0-9]{24}$" },
};

const analysisResponse = (description: string, message: string) =>
  ok(
    description,
    { type: "object", properties: { analysis: ref("JobAnalysis") }, required: ["analysis"] },
    message,
  );

const resumeIdParameter = {
  name: "id",
  in: "path",
  required: true,
  description: "The resume's ID",
  schema: { type: "string", pattern: "^[a-fA-F0-9]{24}$" },
};

const resumeExample = {
  title: "Software Engineer CV",
  personalInfo: {
    fullName: "Ayesha Khan",
    headline: "Full-stack developer",
    email: "ayesha@example.com",
    phone: "+92 300 1234567",
    location: "Bahawalpur, Pakistan",
    summary: "Final-year BSIT student who builds web apps with React and Node.js.",
    links: [{ label: "GitHub", url: "https://github.com/ayesha" }],
  },
  education: [
    {
      institution: "The Islamia University of Bahawalpur",
      degree: "BS Information Technology",
      startDate: "2022-09",
      endDate: "2026-06",
      grade: "3.6 CGPA",
    },
  ],
  experience: [
    {
      jobTitle: "Web Development Intern",
      company: "Tech Co",
      startDate: "2025-06",
      current: true,
      description: "Built React components for a booking dashboard.",
    },
  ],
  projects: [
    {
      name: "AI Resume Builder",
      technologies: ["React", "Node.js", "MongoDB"],
      link: "https://github.com/ayesha/resume-builder",
    },
  ],
  skills: ["TypeScript", "React", "Node.js", "MongoDB"],
  certifications: [{ name: "AWS Cloud Practitioner", issuer: "AWS", date: "2025-03" }],
  languages: [
    { name: "Urdu", proficiency: "native" },
    { name: "English", proficiency: "professional" },
  ],
};

const resumeBody = {
  required: true,
  description:
    "Only `title` is required, so an unfinished profile can be saved as a draft. Empty " +
    "strings are stored as no value. Dates are months (`YYYY-MM`) and links must start with " +
    "`http://` or `https://`. Unknown fields, including `userId` and `aiGeneratedContent`, " +
    "are ignored.",
  content: {
    "application/json": {
      schema: ref("ResumeRequest"),
      examples: {
        draft: { summary: "Draft with only a title", value: { title: "My first resume" } },
        complete: { summary: "Complete profile", value: resumeExample },
      },
    },
  },
};

const resumeResponse = (description: string, message: string) =>
  ok(
    description,
    { type: "object", properties: { resume: ref("Resume") }, required: ["resume"] },
    message,
  );

// --- Document ------------------------------------------------------------------------------

export function buildOpenApiDocument() {
  return {
    openapi: "3.1.0",
    info: {
      title: "Resuway API",
      version: "0.1.0",
      description:
        "REST API for Resuway, the AI-Powered Resume Builder & Job Matching System.\n\n" +
        "Every response uses one of two formats: `{ success: true, message, data }` or " +
        "`{ success: false, message, errors? }`.\n\n" +
        "To call a private endpoint here: log in, copy `data.token` from the response, " +
        "press **Authorize** and paste it.",
    },
    servers: [{ url: "/", description: "This server" }],
    tags: [
      { name: "System", description: "Service status" },
      { name: "Auth", description: "Accounts, login and sessions (FR001, FR002, NFR003)" },
      {
        name: "AI",
        description:
          "AI resume writing (FR004, FR005). Generated content is returned for review and saved " +
          "only when the user saves it. Contact details are never sent to the AI service.",
      },
      {
        name: "Jobs",
        description:
          "Job matching (FR006 to FR008): analyse a job description, score a resume against it " +
          "and get tailoring suggestions. Users can only reach their own analyses (NFR004).",
      },
      {
        name: "Resumes",
        description: "Resume profiles (FR003). Users can only reach their own resumes (NFR004).",
      },
      { name: "PDF", description: "Resume download as an ATS-friendly PDF (FR009)." },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "The token returned by register or login. Valid for JWT_EXPIRES_IN_HOURS.",
        },
      },
      schemas: {
        RegisterRequest: jsonSchema(registerSchema),
        LoginRequest: jsonSchema(loginSchema),
        PublicUser: jsonSchema(publicUser),
        Session: {
          type: "object",
          properties: {
            user: ref("PublicUser"),
            token: {
              type: "string",
              description: "JWT to send as `Authorization: Bearer <token>`",
            },
          },
          required: ["user", "token"],
        },
        ErrorResponse: jsonSchema(errorResponse),
        ResumeRequest: resumeRequest,
        Resume: resume,
        ResumeSummary: resumeSummary,
        Completeness: completeness,
        GenerateResumeRequest: jsonSchema(generateResumeSchema),
        GeneratedContent: generatedContent,
        GenerationResult: generationResult,
        EntryBullets: entryBullets,
        TemplateRequest: jsonSchema(templateSchema),
        AiContentRequest: jsonSchema(aiContentSchema),
        SavedEntryBullets: savedEntryBullets,
        AnalyzeJobRequest: jsonSchema(analyzeJobSchema),
        MatchJobRequest: jsonSchema(matchJobSchema),
        TailorJobRequest: jsonSchema(tailorJobSchema),
        TailoredResumeRequest: jsonSchema(tailoredResumeSchema),
        JobRequirements: jobRequirements,
        ScoreFeedback: scoreFeedback,
        JobAnalysis: jobAnalysis,
        JobAnalysisSummary: jobAnalysisSummary,
        TailoringResult: tailoringResult,
      },
    },
    paths: {
      "/api/health": {
        get: {
          tags: ["System"],
          summary: "Check that the API and database are running",
          operationId: "getHealth",
          responses: {
            200: ok("The API and its database are available", emptyObject, "API is running"),
            503: error("The database is not connected", "Database is not connected"),
          },
        },
      },
      "/api/auth/register": {
        post: {
          tags: ["Auth"],
          summary: "Create an account (FR001)",
          operationId: "register",
          description:
            "Creates an account and logs the user in. The email is trimmed and lowercased. " +
            "The password must also be at most 72 bytes, must not be a common password and " +
            "must not contain the user's name or the start of their email.\n\n" +
            "Limited to REGISTER_RATE_LIMIT_MAX requests per window for each network address.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: ref("RegisterRequest"),
                example: {
                  name: "Ayesha Khan",
                  email: "ayesha@example.com",
                  password: "Blue-Kite-River-42",
                },
              },
            },
          },
          responses: {
            201: ok("Account created", ref("Session"), "Account created"),
            400: validationError,
            409: error(
              "The email is already registered",
              "An account with this email already exists",
            ),
            429: tooManyAttempts,
          },
        },
      },
      "/api/auth/login": {
        post: {
          tags: ["Auth"],
          summary: "Log in (FR002)",
          operationId: "login",
          description:
            "Returns a token for the account. A wrong password and an unknown email give the " +
            "same answer, so the response does not reveal which emails are registered.\n\n" +
            "Only failed attempts count towards LOGIN_RATE_LIMIT_MAX for each network address.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: ref("LoginRequest"),
                example: { email: "ayesha@example.com", password: "Blue-Kite-River-42" },
              },
            },
          },
          responses: {
            200: ok("Logged in", ref("Session"), "Logged in"),
            400: validationError,
            401: error("Wrong email or password", "Incorrect email or password"),
            429: tooManyAttempts,
          },
        },
      },
      "/api/auth/me": {
        get: {
          tags: ["Auth"],
          summary: "Get the logged-in user",
          operationId: "getCurrentUser",
          security: bearer,
          responses: {
            200: ok(
              "The account the token belongs to",
              { type: "object", properties: { user: ref("PublicUser") }, required: ["user"] },
              "Current user",
            ),
            401: unauthorized,
          },
        },
      },
      "/api/auth/logout-all": {
        post: {
          tags: ["Auth"],
          summary: "Log out on all devices",
          operationId: "logoutEverywhere",
          description:
            "Makes every token issued to this account invalid, including the one used for " +
            "this request. Log in again to get a new token.",
          security: bearer,
          responses: {
            200: ok(
              "All of the account's tokens are now invalid",
              emptyObject,
              "Logged out on all devices",
            ),
            401: unauthorized,
          },
        },
      },
      "/api/resumes": {
        get: {
          tags: ["Resumes"],
          summary: "List the user's resumes",
          operationId: "listResumes",
          description: "Summaries for the dashboard, most recently changed first.",
          security: bearer,
          responses: {
            200: ok(
              "The user's resumes",
              {
                type: "object",
                properties: { resumes: { type: "array", items: ref("ResumeSummary") } },
                required: ["resumes"],
              },
              "Resumes",
            ),
            401: unauthorized,
          },
        },
        post: {
          tags: ["Resumes"],
          summary: "Create a resume profile (FR003)",
          operationId: "createResume",
          description:
            "Each user can keep at most RESUMES_PER_USER_MAX resumes. `completeness` in the " +
            "response says what is still needed before AI generation.",
          security: bearer,
          requestBody: resumeBody,
          responses: {
            201: resumeResponse("Resume created", "Resume created"),
            400: validationError,
            401: unauthorized,
            409: error(
              "The user already has RESUMES_PER_USER_MAX resumes",
              "You can keep at most 20 resumes. Delete one to create another.",
            ),
          },
        },
      },
      "/api/resumes/{id}": {
        parameters: [resumeIdParameter],
        get: {
          tags: ["Resumes"],
          summary: "Get one resume",
          operationId: "getResume",
          security: bearer,
          responses: {
            200: resumeResponse("The full resume profile", "Resume"),
            400: invalidResumeId,
            401: unauthorized,
            404: resumeNotFound,
          },
        },
        put: {
          tags: ["Resumes"],
          summary: "Replace a resume profile (FR003)",
          operationId: "updateResume",
          description:
            "Replaces the whole profile: a section left out of the request is cleared. " +
            "AI-generated content is kept.",
          security: bearer,
          requestBody: resumeBody,
          responses: {
            200: resumeResponse("Resume updated", "Resume updated"),
            400: invalidResumeId,
            401: unauthorized,
            404: resumeNotFound,
          },
        },
        delete: {
          tags: ["Resumes"],
          summary: "Delete a resume",
          operationId: "deleteResume",
          security: bearer,
          responses: {
            200: ok("Resume deleted", emptyObject, "Resume deleted"),
            400: invalidResumeId,
            401: unauthorized,
            404: resumeNotFound,
          },
        },
      },
      "/api/resumes/{id}/template": {
        parameters: [resumeIdParameter],
        put: {
          tags: ["Resumes"],
          summary: "Choose the resume's template and color (FR009)",
          operationId: "saveTemplate",
          description:
            "Changes how the PDF looks and nothing else. Every template is one column with " +
            "standard headings and real text, which applicant tracking systems can read.",
          security: bearer,
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: ref("TemplateRequest"),
                example: { template: "modern", color: "navy" },
              },
            },
          },
          responses: {
            200: resumeResponse("Template saved", "Template saved"),
            400: validationError,
            401: unauthorized,
            404: resumeNotFound,
          },
        },
      },
      "/api/resumes/{id}/ai-content": {
        parameters: [resumeIdParameter],
        put: {
          tags: ["AI"],
          summary: "Save reviewed AI content (FR005)",
          operationId: "saveAiContent",
          description:
            "Saves generated content after the user has reviewed and edited it (UC003 steps " +
            "6 and 7), replacing any saved before. Skills must be in the profile and indexes " +
            "must point at existing entries.",
          security: bearer,
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: ref("AiContentRequest"),
                example: {
                  targetRole: "Frontend Developer",
                  summary: "Final-year BSIT student who builds web apps with React and Node.js.",
                  skills: ["React", "Node.js", "MongoDB"],
                  experience: [
                    { index: 0, bullets: ["Built React components for a booking dashboard."] },
                  ],
                  projects: [{ index: 0, bullets: ["Built a resume builder with React."] }],
                },
              },
            },
          },
          responses: {
            200: resumeResponse("AI content saved", "AI content saved"),
            400: {
              description: "Invalid ID or body, or a skill or entry that is not in the profile",
              content: {
                "application/json": {
                  schema: ref("ErrorResponse"),
                  example: {
                    success: false,
                    message: "Validation failed",
                    errors: ['Skill "Kubernetes" is not in your profile. Add it there first.'],
                  },
                },
              },
            },
            401: unauthorized,
            404: resumeNotFound,
          },
        },
      },
      "/api/ai/generate-resume": {
        post: {
          tags: ["AI"],
          summary: "Generate resume content (FR004)",
          operationId: "generateResume",
          description:
            "Writes a summary, reorders skills and writes bullet points from the resume, " +
            "optionally for a target role. Nothing is saved: show the result, let the user " +
            "edit it, then save it with PUT /api/resumes/{id}/ai-content.\n\n" +
            "The answer is checked before it is returned: skills not in the profile and bullet " +
            "points with numbers not in the entry are removed, and `warnings` says so.\n\n" +
            "Limited to AI_RATE_LIMIT_MAX requests per user per window.",
          security: bearer,
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: ref("GenerateResumeRequest"),
                examples: {
                  all: {
                    summary: "Every section, for a role",
                    value: {
                      resumeId: "6765f2d4a1b2c3d4e5f60719",
                      targetRole: "Frontend Developer",
                    },
                  },
                  one: {
                    summary: "Regenerate the summary only",
                    value: { resumeId: "6765f2d4a1b2c3d4e5f60719", sections: ["summary"] },
                  },
                },
              },
            },
          },
          responses: {
            200: ok(
              "Content to review",
              ref("GenerationResult"),
              "Content generated. Review it, then save it to your resume.",
            ),
            400: validationError,
            401: unauthorized,
            404: resumeNotFound,
            422: {
              description:
                "The resume is incomplete, has nothing to write bullets for, or the AI service " +
                "declined the content.",
              content: {
                "application/json": {
                  schema: ref("ErrorResponse"),
                  example: {
                    success: false,
                    message: "Complete your resume before generating content",
                    errors: ["Missing: Email", "Missing: At least one skill"],
                  },
                },
              },
            },
            ...aiErrors,
          },
        },
      },
      "/api/jobs/analyze": {
        post: {
          tags: ["Jobs"],
          summary: "Analyse a job description (FR006)",
          operationId: "analyzeJob",
          description:
            "Finds the skills, keywords, responsibilities and qualifications in a pasted job " +
            "description, and saves them as a new analysis. Email addresses, links and phone " +
            "numbers are removed before the AI service sees the text. Anything the AI lists " +
            "that the description does not contain is dropped, and `warnings` says so.\n\n" +
            "Each user can keep JOB_ANALYSES_PER_USER_MAX analyses. Counts towards the AI allowance.",
          security: bearer,
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: ref("AnalyzeJobRequest"),
                example: {
                  jobTitle: "Junior Frontend Developer",
                  jobDescription:
                    "We are hiring a Junior Frontend Developer.\n\nResponsibilities:\n- Build " +
                    "responsive web applications using React and TypeScript\n- Integrate REST " +
                    "APIs with the backend team\n\nRequirements:\n- Bachelor's degree in " +
                    "Computer Science\n- Good communication skills",
                },
              },
            },
          },
          responses: {
            201: ok(
              "The analysis",
              {
                type: "object",
                properties: {
                  analysis: ref("JobAnalysis"),
                  warnings: {
                    ...strings,
                    example: [
                      "Removed 2 items the AI listed that the job description does not contain.",
                    ],
                  },
                },
                required: ["analysis", "warnings"],
              },
              "Job description analyzed",
            ),
            400: {
              description: "The description is missing, too short, too long or not written text.",
              content: {
                "application/json": {
                  schema: ref("ErrorResponse"),
                  example: {
                    success: false,
                    message: "Validation failed",
                    errors: [
                      "Job description is too short. Paste the full description (at least 100 characters).",
                    ],
                  },
                },
              },
            },
            401: unauthorized,
            409: error(
              "The user already has JOB_ANALYSES_PER_USER_MAX analyses. Checked before calling the AI.",
              "You can keep at most 50 job analyses. Delete one to analyze another.",
            ),
            422: error(
              "No skills or keywords were found, or the AI service declined the text. Nothing is saved.",
              "No skills or requirements were found in this job description. Paste the full description and try again.",
            ),
            ...aiErrors,
          },
        },
      },
      "/api/jobs/match": {
        post: {
          tags: ["Jobs"],
          summary: "Score a resume against a job (FR007)",
          operationId: "matchJob",
          description:
            "Estimates how well one of the user's resumes fits an analysed job, out of 100, " +
            "with matched and missing keywords and feedback per section, and saves the result " +
            "on the analysis. Rule-based (SDD 7.2: keywords 40, completeness 25, relevance 20, " +
            "formatting 15), so the same resume and job always give the same score. Does not " +
            "call the AI service. Matching again replaces the previous result.",
          security: bearer,
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: ref("MatchJobRequest"),
                example: {
                  analysisId: "6765f2d4a1b2c3d4e5f60720",
                  resumeId: "6765f2d4a1b2c3d4e5f60719",
                },
              },
            },
          },
          responses: {
            200: analysisResponse("The analysis with its score", "Resume matched with the job"),
            400: validationError,
            401: unauthorized,
            404: error(
              "The analysis or the resume does not belong to the user.",
              "Job analysis not found",
            ),
          },
        },
      },
      "/api/jobs/tailor": {
        post: {
          tags: ["Jobs"],
          summary: "Tailor a resume for a job (FR008)",
          operationId: "tailorResume",
          description:
            "Writes a summary, skill order and bullet points for the matched resume, aimed at " +
            "the job, plus suggestions for missing requirements. Like resume generation, " +
            "nothing is saved to the resume: the user edits what they accept and saves it with " +
            "PUT /api/resumes/{id}/ai-content. The latest suggestions are kept on the analysis.\n\n" +
            "The AI is told which requirements the resume does not show, and any sentence or " +
            "bullet point that mentions one is removed. Counts towards the AI allowance.",
          security: bearer,
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: ref("TailorJobRequest"),
                example: { analysisId: "6765f2d4a1b2c3d4e5f60720" },
              },
            },
          },
          responses: {
            200: ok(
              "Suggestions to review",
              ref("TailoringResult"),
              "Suggestions ready. Review them, then save what you accept to your resume.",
            ),
            400: validationError,
            401: unauthorized,
            404: error(
              "The analysis does not belong to the user, or the matched resume was deleted.",
              "Job analysis not found",
            ),
            422: {
              description:
                "The job has not been matched with a resume yet, the resume is incomplete, or " +
                "the AI service declined the content.",
              content: {
                "application/json": {
                  schema: ref("ErrorResponse"),
                  example: {
                    success: false,
                    message: "Match this job with one of your resumes first",
                  },
                },
              },
            },
            ...aiErrors,
          },
        },
      },
      "/api/jobs": {
        get: {
          tags: ["Jobs"],
          summary: "List the user's job analyses",
          operationId: "listAnalyses",
          description: "Newest first, as summaries for the dashboard.",
          security: bearer,
          responses: {
            200: ok(
              "The user's analyses",
              {
                type: "object",
                properties: {
                  analyses: { type: "array", items: ref("JobAnalysisSummary") },
                },
                required: ["analyses"],
              },
              "Job analyses",
            ),
            401: unauthorized,
          },
        },
      },
      "/api/jobs/tailored-resume": {
        post: {
          tags: ["Jobs"],
          summary: "Save tailored content as a new resume (FR008)",
          operationId: "createTailoredResume",
          description:
            "Copies one of the user's resumes with the content they reviewed for a job. The " +
            "original resume is not changed. The job is matched with the new resume, so its " +
            "score is of the tailored version. Skills must be in the profile and indexes must " +
            "point at existing entries. Counts towards RESUMES_PER_USER_MAX. Does not call the " +
            "AI service.",
          security: bearer,
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: ref("TailoredResumeRequest"),
                example: {
                  analysisId: "6765f2d4a1b2c3d4e5f60720",
                  resumeId: "6765f2d4a1b2c3d4e5f60719",
                  title: "Frontend CV - Junior Frontend Developer",
                  content: {
                    targetRole: "Junior Frontend Developer",
                    summary: "Final-year BSIT student who builds web apps with React.",
                    skills: ["React", "Node.js"],
                    experience: [{ index: 0, bullets: ["Built React components."] }],
                    projects: [],
                  },
                },
              },
            },
          },
          responses: {
            201: ok(
              "The new resume, and the job with its new score",
              {
                type: "object",
                properties: { resume: ref("Resume"), analysis: ref("JobAnalysis") },
                required: ["resume", "analysis"],
              },
              "Tailored resume created",
            ),
            400: validationError,
            401: unauthorized,
            404: error(
              "The analysis or the resume does not belong to the user.",
              "Job analysis not found",
            ),
            409: error(
              "The user already has RESUMES_PER_USER_MAX resumes",
              "You can keep at most 20 resumes. Delete one to create another.",
            ),
          },
        },
      },
      "/api/jobs/{id}": {
        parameters: [analysisIdParameter],
        get: {
          tags: ["Jobs"],
          summary: "Get one job analysis",
          operationId: "getAnalysis",
          security: bearer,
          responses: {
            200: analysisResponse("The analysis", "Job analysis"),
            400: error("The ID is malformed", "Validation failed"),
            401: unauthorized,
            404: analysisNotFound,
          },
        },
        delete: {
          tags: ["Jobs"],
          summary: "Delete a job analysis",
          operationId: "deleteAnalysis",
          security: bearer,
          responses: {
            200: ok("Deleted", emptyObject, "Job analysis deleted"),
            400: error("The ID is malformed", "Validation failed"),
            401: unauthorized,
            404: analysisNotFound,
          },
        },
      },
      "/api/pdf/resume/{id}": {
        parameters: [resumeIdParameter],
        get: {
          tags: ["PDF"],
          summary: "Download a resume as a PDF (FR009)",
          description:
            "Builds the resume as a PDF in a single-column layout with standard section " +
            "headings and real text, which applicant tracking systems read reliably. The resume " +
            "must be complete (name, email, an education entry and a skill). Saved AI content " +
            "replaces the profile's summary, skills and bullet points where there is some, " +
            "unless `content=profile`. Downloads are limited per user by PDF_RATE_LIMIT_MAX. " +
            "Swagger UI shows a download link for the file.",
          operationId: "exportResumePdf",
          security: bearer,
          parameters: [
            {
              name: "content",
              in: "query",
              required: false,
              description:
                "`ai` (default) uses the AI content the user saved where there is some; " +
                "`profile` uses the profile only.",
              schema: { type: "string", enum: ["ai", "profile"], default: "ai" },
            },
          ],
          responses: {
            200: {
              description: "The PDF file, named after the resume's title",
              headers: {
                "Content-Disposition": {
                  description:
                    "Tells the browser to download the file, e.g. `attachment; filename=Frontend-CV.pdf`",
                  schema: { type: "string" },
                },
              },
              content: { "application/pdf": { schema: { type: "string", format: "binary" } } },
            },
            400: {
              description: "The ID is malformed, or `content` is not `ai` or `profile`.",
              content: {
                "application/json": {
                  schema: ref("ErrorResponse"),
                  example: {
                    success: false,
                    message: "Validation failed",
                    errors: ["Content can only be ai or profile"],
                  },
                },
              },
            },
            401: unauthorized,
            404: resumeNotFound,
            422: {
              description: "The resume is not complete yet. `errors` says what is missing.",
              content: {
                "application/json": {
                  schema: ref("ErrorResponse"),
                  example: {
                    success: false,
                    message: "Complete your resume before exporting it",
                    errors: ["Missing: Email, At least one skill"],
                  },
                },
              },
            },
            429: error(
              "The user reached PDF_RATE_LIMIT_MAX downloads for this window",
              "You have downloaded too many PDFs for now. Please try again in 10 minutes.",
            ),
            500: error(
              "The PDF could not be built. Safe to retry.",
              "The PDF could not be created. Please try again.",
            ),
          },
        },
      },
    },
  };
}
