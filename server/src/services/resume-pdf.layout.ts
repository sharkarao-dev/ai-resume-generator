import type { ResumeTemplate } from "../validators/resume.validator.js";
import type { StoredAiContent, StoredEntry } from "./resume-ai-content.js";

/** The resume fields the PDF shows. */
export interface PdfResume {
  template?: ResumeTemplate | null;
  personalInfo?: {
    fullName?: string | null;
    headline?: string | null;
    email?: string | null;
    phone?: string | null;
    location?: string | null;
    summary?: string | null;
    links?: { label?: string | null; url?: string | null }[];
  } | null;
  education?: {
    institution?: string | null;
    degree?: string | null;
    fieldOfStudy?: string | null;
    startDate?: string | null;
    endDate?: string | null;
    grade?: string | null;
    description?: string | null;
  }[];
  experience?: {
    jobTitle?: string | null;
    company?: string | null;
    location?: string | null;
    startDate?: string | null;
    endDate?: string | null;
    current?: boolean | null;
    description?: string | null;
  }[];
  projects?: {
    name?: string | null;
    role?: string | null;
    technologies?: string[];
    link?: string | null;
    description?: string | null;
  }[];
  skills?: string[];
  certifications?: {
    name?: string | null;
    issuer?: string | null;
    date?: string | null;
    link?: string | null;
  }[];
  languages?: { name?: string | null; proficiency?: string | null }[];
}

// A small part of pdfmake's document format: only what this layout uses.
interface TextNode {
  text: string | Text[];
  style?: string;
  link?: string;
  bold?: boolean;
}
type Text = string | TextNode;
export type PdfNode =
  | Text
  | { stack: PdfNode[]; margin?: number[]; unbreakable?: boolean }
  | { ul: Text[]; style?: string; margin?: number[] }
  | { canvas: object[]; margin?: number[] }
  | { columns: (TextNode & { width?: string })[]; columnGap?: number };

export interface PdfDefinition {
  info: { title: string; author: string; creator: string };
  pageSize: "A4";
  pageMargins: number[];
  content: PdfNode[];
  styles: Record<string, object>;
  defaultStyle: object;
}

/**
 * One entry of a section. Its head (title, details and first line) is never split across
 * pages; the rest may continue on the next page.
 */
interface Entry {
  head: PdfNode[];
  rest: PdfNode[];
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2024-09" becomes "Sep 2024". Dates are checked as YYYY-MM when saved. */
export function formatMonth(value: string | null | undefined): string {
  if (!value) return "";
  const [year, month] = value.split("-");
  const name = MONTHS[Number(month) - 1];
  return name && year ? `${name} ${year}` : value;
}

export function dateRange(
  start: string | null | undefined,
  end: string | null | undefined,
  current?: boolean | null,
): string {
  const from = formatMonth(start);
  const to = current ? "Present" : formatMonth(end);
  if (from && to) return `${from} – ${to}`;
  return from || to;
}

/**
 * A description as bullet points: one per line, without the "-", "*" or "•" users type.
 * A description written as one paragraph stays a paragraph.
 */
export function descriptionLines(description: string | null | undefined): string[] {
  return (description ?? "")
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*[-*•·]\s*/, "").trim())
    .filter(Boolean);
}

// Helpers, so each text node is typed as a node and never mistaken for a string.
const strong = (text: string): TextNode => ({ text, bold: true });
// Links are checked as http(s) when saved. Checked again here, so a link that reached the
// database another way is printed as plain text and can never run anything when clicked.
const linked = (url: string, style = "link"): TextNode =>
  /^https?:\/\//i.test(url) ? { text: url, link: url, style } : { text: url, style };
const styled = (text: string, style: string): TextNode => ({ text, style });

/** The trimmed text, or undefined when there is none. */
const filled = (value: string | null | undefined) => (value?.trim() ? value.trim() : undefined);

const present = (...parts: (string | null | undefined)[]) =>
  parts.filter((part): part is string => Boolean(part?.trim()));

/** What differs between templates. The text and its order are the same in all of them. */
interface Look {
  /** Left and right, then top and bottom. */
  margins: [number, number];
  heading: (title: string) => PdfNode[];
  /** Drawn between the contact details and the first section. */
  headerRule?: PdfNode;
  entryGap: number;
  styles: Record<string, object>;
}

const A4_WIDTH = 595;

/** A heading in capitals over a thin line that runs from margin to margin. */
const ruledHeading =
  (sideMargin: number, after: number) =>
  (title: string): PdfNode[] => [
    { text: title.toUpperCase(), style: "heading" },
    {
      canvas: [
        {
          type: "line",
          x1: 0,
          y1: 0,
          x2: A4_WIDTH - 2 * sideMargin,
          y2: 0,
          lineWidth: 0.5,
          lineColor: "#999",
        },
      ],
      margin: [0, 2, 0, after],
    },
  ];

const MODERN_GREEN = "#1d4d36";

// The web app's preview uses the same looks (client/src/resume/ResumePreview.tsx).
const LOOKS: Record<ResumeTemplate, Look> = {
  classic: {
    margins: [40, 36],
    heading: ruledHeading(40, 4),
    entryGap: 6,
    styles: {
      name: { fontSize: 18, bold: true },
      headline: { fontSize: 11, color: "#333", margin: [0, 2, 0, 0] },
      contact: { fontSize: 9, color: "#333", margin: [0, 4, 0, 0] },
      heading: { fontSize: 10.5, bold: true, margin: [0, 12, 0, 0] },
      entryTitle: { fontSize: 10 },
      dates: { fontSize: 9, color: "#333" },
      detail: { fontSize: 9, color: "#333", margin: [0, 1, 0, 0] },
      link: { fontSize: 9, color: "#1a4f8b" },
      body: { fontSize: 10, lineHeight: 1.2, margin: [0, 2, 0, 0] },
    },
  },
  modern: {
    margins: [46, 42],
    heading: (title) => [{ text: title, style: "heading" }],
    headerRule: {
      canvas: [{ type: "rect", x: 0, y: 0, w: A4_WIDTH - 2 * 46, h: 2.5, color: MODERN_GREEN }],
      margin: [0, 10, 0, 0],
    },
    entryGap: 8,
    styles: {
      name: { fontSize: 25, bold: true, color: MODERN_GREEN },
      headline: { fontSize: 12.5, color: "#333", margin: [0, 2, 0, 0] },
      contact: { fontSize: 9, color: "#333", margin: [0, 5, 0, 0] },
      heading: { fontSize: 13, bold: true, color: MODERN_GREEN, margin: [0, 14, 0, 2] },
      entryTitle: { fontSize: 10.5 },
      dates: { fontSize: 9, color: "#333" },
      detail: { fontSize: 9, color: "#333", margin: [0, 1, 0, 0] },
      link: { fontSize: 9, color: MODERN_GREEN },
      body: { fontSize: 10, lineHeight: 1.25, margin: [0, 2, 0, 0] },
    },
  },
  compact: {
    margins: [34, 28],
    heading: ruledHeading(34, 2),
    entryGap: 3,
    styles: {
      name: { fontSize: 16, bold: true, alignment: "center" },
      headline: { fontSize: 10, color: "#333", alignment: "center", margin: [0, 1, 0, 0] },
      contact: { fontSize: 8.5, color: "#333", alignment: "center", margin: [0, 2, 0, 0] },
      heading: { fontSize: 9.5, bold: true, margin: [0, 7, 0, 0] },
      entryTitle: { fontSize: 9 },
      dates: { fontSize: 8.5, color: "#333" },
      detail: { fontSize: 8.5, color: "#333" },
      link: { fontSize: 8.5, color: "#1a4f8b" },
      body: { fontSize: 9, lineHeight: 1.1, margin: [0, 1, 0, 0] },
    },
  },
};

/** A line with the entry's title on the left and its dates on the right. */
function entryTitle(left: Text[], dates: string): PdfNode {
  return {
    columns: [
      { text: left, style: "entryTitle" },
      { text: dates, style: "dates", width: "auto" },
    ],
    columnGap: 8,
  };
}

/** An entry with its title, details and description as bullet points. */
function entry(title: PdfNode, details: PdfNode[], lines: string[]): Entry {
  if (lines.length <= 1) {
    return { head: [title, ...details, ...lines.map((line) => styled(line, "body"))], rest: [] };
  }
  const [first, ...others] = lines;
  return {
    head: [title, ...details, { ul: [first ?? ""], style: "body", margin: [0, 1, 0, 0] }],
    rest: [{ ul: others, style: "body" }],
  };
}

/** The saved AI bullets for an entry, if there are any. */
function aiBullets(entries: StoredEntry[] | undefined, index: number): string[] | undefined {
  const bullets = entries?.find((item) => item.index === index)?.bullets;
  return bullets && bullets.length > 0 ? bullets : undefined;
}

/**
 * A section, or nothing when it has no entries. The heading is kept on the same page as the
 * head of its first entry, so a page never ends with a heading.
 */
function section(look: Look, title: string, entries: Entry[]): PdfNode[] {
  return entries.map((item, index) => ({
    stack: [
      { stack: [...(index === 0 ? look.heading(title) : []), ...item.head], unbreakable: true },
      ...item.rest,
    ],
    margin: [0, 0, 0, index === entries.length - 1 ? 0 : look.entryGap],
  }));
}

/** A section with one paragraph, such as the summary. */
const paragraph = (text: string | undefined): Entry[] =>
  text ? [{ head: [styled(text, "body")], rest: [] }] : [];

/**
 * Builds the PDF for a resume (FR009) in the template it uses. Every layout is a single column with standard section
 * headings and real text, which applicant tracking systems read reliably (SDD 3.x: simple
 * ATS-friendly layout). With AI content, the saved summary, skills and bullet points replace
 * the profile's; anything without saved AI content comes from the profile.
 *
 * Content must already be reconciled with the profile, so AI bullets match their entries.
 */
export function buildResumePdf(
  resume: PdfResume,
  ai: Partial<StoredAiContent> | null,
): PdfDefinition {
  const info = resume.personalInfo ?? {};
  const name = filled(info.fullName) ?? "Resume";
  const look = LOOKS[resume.template ?? "classic"];
  const [side, end] = look.margins;

  const contact: Text[] = [];
  for (const item of present(info.email, info.phone, info.location)) {
    if (contact.length > 0) contact.push("  |  ");
    contact.push(item);
  }
  for (const link of info.links ?? []) {
    if (!link.url) continue;
    if (contact.length > 0) contact.push("  |  ");
    // The URL is printed in full, because an ATS reads the text, not the link behind it.
    contact.push(linked(link.url));
  }

  const summary = filled(ai?.summary) ?? filled(info.summary);
  const skills = ai?.skills && ai.skills.length > 0 ? ai.skills : (resume.skills ?? []);

  const experience = (resume.experience ?? []).map((job, index) =>
    entry(
      entryTitle(
        [
          strong(job.jobTitle ?? ""),
          ...present(job.company, job.location).map((part) => `, ${part}`),
        ],
        dateRange(job.startDate, job.endDate, job.current),
      ),
      [],
      aiBullets(ai?.experience, index) ?? descriptionLines(job.description),
    ),
  );

  const projects = (resume.projects ?? []).map((project, index) =>
    entry(
      entryTitle([strong(project.name ?? ""), ...present(project.role).map((r) => ` – ${r}`)], ""),
      [
        ...(project.technologies && project.technologies.length > 0
          ? [styled(project.technologies.join(", "), "detail")]
          : []),
        ...(project.link ? [linked(project.link)] : []),
      ],
      aiBullets(ai?.projects, index) ?? descriptionLines(project.description),
    ),
  );

  const education = (resume.education ?? []).map((item) =>
    entry(
      entryTitle(
        [
          strong(present(item.degree, item.fieldOfStudy).join(" in ")),
          ...present(item.institution).map((part) => `, ${part}`),
        ],
        dateRange(item.startDate, item.endDate),
      ),
      item.grade ? [styled(`Grade: ${item.grade}`, "detail")] : [],
      descriptionLines(item.description),
    ),
  );

  const certifications = (resume.certifications ?? []).map((cert) =>
    entry(
      entryTitle(
        [strong(cert.name ?? ""), ...present(cert.issuer).map((i) => `, ${i}`)],
        formatMonth(cert.date),
      ),
      cert.link ? [linked(cert.link)] : [],
      [],
    ),
  );

  const languages = present(
    ...(resume.languages ?? []).map((language) =>
      present(language.name, language.proficiency && `(${language.proficiency})`).join(" "),
    ),
  );

  return {
    info: { title: `${name} – Resume`, author: name, creator: "Resuway" },
    pageSize: "A4",
    pageMargins: [side, end, side, end],
    content: [
      { text: name, style: "name" },
      ...(info.headline ? [{ text: info.headline, style: "headline" }] : []),
      ...(contact.length > 0 ? [{ text: contact, style: "contact" }] : []),
      ...(look.headerRule ? [look.headerRule] : []),
      ...section(look, "Summary", paragraph(summary)),
      ...section(look, "Skills", paragraph(skills.join(", "))),
      ...section(look, "Experience", experience),
      ...section(look, "Projects", projects),
      ...section(look, "Education", education),
      ...section(look, "Certifications", certifications),
      ...section(look, "Languages", paragraph(languages.join(", "))),
    ],
    styles: look.styles,
    defaultStyle: { font: "Roboto", fontSize: 10 },
  };
}
