/** The resume fields that AI generation reads. Contact details are deliberately absent. */
export interface ResumeSource {
  personalInfo?: { headline?: string | null; summary?: string | null } | null;
  education?: {
    institution?: string | null;
    degree?: string | null;
    fieldOfStudy?: string | null;
  }[];
  experience?: {
    jobTitle?: string | null;
    company?: string | null;
    current?: boolean | null;
    description?: string | null;
  }[];
  projects?: {
    name?: string | null;
    role?: string | null;
    technologies?: string[];
    description?: string | null;
  }[];
  skills?: string[];
  certifications?: { name?: string | null }[];
}

/** Identifies an entry, so content stays tied to it if the profile's entries change. */
export function experienceLabel(entry: NonNullable<ResumeSource["experience"]>[number]) {
  return `${entry.jobTitle ?? ""} at ${entry.company ?? ""}`;
}

export function projectLabel(entry: NonNullable<ResumeSource["projects"]>[number]) {
  return entry.name ?? "";
}
