/** The parts of a resume FR003 requires before AI generation. */
export interface CompletenessInput {
  personalInfo?: { fullName?: string | null; email?: string | null } | null;
  education?: readonly unknown[] | null;
  skills?: readonly unknown[] | null;
}

export interface Completeness {
  /** True once the resume has everything needed for AI generation. */
  isComplete: boolean;
  /** What is still needed, in the order the builder form shows it. */
  missing: string[];
}

/**
 * Checks the fields FR003 requires before resume generation: name, email, at least one
 * education entry and at least one skill. A resume can be saved without them as a draft.
 */
export function checkCompleteness(resume: CompletenessInput): Completeness {
  const missing = [
    !resume.personalInfo?.fullName && "Full name",
    !resume.personalInfo?.email && "Email",
    !resume.education?.length && "At least one education entry",
    !resume.skills?.length && "At least one skill",
  ].filter((item): item is string => typeof item === "string");

  return { isComplete: missing.length === 0, missing };
}
