import type { ResumeColor, ResumeTemplate } from "../validators/resume.validator.js";
import type { StoredAiContent, StoredEntry } from "./resume-ai-content.js";

/** The resume fields the PDF shows. */
export interface PdfResume {
  template?: ResumeTemplate | null;
  color?: ResumeColor | null;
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

// A small part of pdfmake's document format: only what these layouts use.
interface TextNode {
  text: string | Text[];
  style?: string;
  link?: string;
  bold?: boolean;
  preserveLeadingSpaces?: boolean;
  margin?: number[];
}
type Text = string | TextNode;
interface Stack {
  stack: PdfNode[];
  margin?: number[];
  unbreakable?: boolean;
}
interface Canvas {
  canvas: object[];
  margin?: number[];
}
export type PdfNode =
  | Text
  | Stack
  | Canvas
  | { ul: Text[]; style?: string; margin?: number[] }
  | {
      columns: ((TextNode | Stack | Canvas) & { width?: string | number })[];
      columnGap?: number;
      margin?: number[];
    }
  | {
      table: { widths: string[]; body: (PdfNode & { fillColor?: string })[][] };
      layout: object;
      margin?: number[];
    };

export interface PdfDefinition {
  info: { title: string; author: string; creator: string };
  pageSize: "A4";
  pageMargins: number[];
  background?: () => PdfNode;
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
const strong = (text: string): TextNode => ({ text, bold: true, style: "title" });
// Links are checked as http(s) when saved. Checked again here, so a link that reached the
// database another way is printed as plain text and can never run anything when clicked.
const linked = (url: string, style = "link"): TextNode =>
  /^https?:\/\//i.test(url) ? { text: url, link: url, style } : { text: url, style };
const styled = (text: string, style: string): TextNode => ({ text, style });

/** The trimmed text, or undefined when there is none. */
const filled = (value: string | null | undefined) => (value?.trim() ? value.trim() : undefined);

const present = (...parts: (string | null | undefined)[]) =>
  parts.filter((part): part is string => Boolean(part?.trim()));

/** The accent, and a pale tint of it that dark text stays readable on. */
interface Palette {
  accent: string;
  tint: string;
}

// The web app's preview uses the same colours (client/src/resume/colors.ts).
const PALETTES: Record<ResumeColor, Palette> = {
  charcoal: { accent: "#2f343b", tint: "#eceef0" },
  green: { accent: "#1d4d36", tint: "#e4efe8" },
  navy: { accent: "#1f3b73", tint: "#e6ebf5" },
  burgundy: { accent: "#7a1f3d", tint: "#f6e8ed" },
  purple: { accent: "#4b2e83", tint: "#ede8f6" },
  teal: { accent: "#0f5c66", tint: "#e2f0f1" },
};

interface Header {
  name: string;
  headline: string | undefined;
  contact: Text[];
}

/** What differs between templates. The words and their order are the same in all of them. */
interface Look {
  /** Left, top, right, bottom. */
  margins: [number, number, number, number];
  background?: () => PdfNode;
  header: (header: Header) => PdfNode[];
  heading: (title: string) => PdfNode;
  skills: (skills: string[]) => PdfNode;
  entryGap: number;
  styles: Record<string, object>;
}

const A4 = { width: 595.28, height: 841.89 };

/** The contact details on one line. */
const contactLine = (contact: Text[]): TextNode => ({
  text: contact.flatMap((item, index) => (index > 0 ? ["  |  ", item] : [item])),
  style: "contact",
});

const nameAndHeadline = ({ name, headline }: Header): TextNode[] => [
  { text: name, style: "name" },
  ...(headline ? [styled(headline, "headline")] : []),
];

/** A table with no lines or padding: a box that can be filled with colour. */
const PLAIN_BOX = {
  hLineWidth: () => 0,
  vLineWidth: () => 0,
  paddingLeft: () => 0,
  paddingRight: () => 0,
  paddingTop: () => 0,
  paddingBottom: () => 0,
};

/** Centred name, with headings in capitals over a coloured line. */
function classic({ accent }: Palette): Look {
  const side = 42;
  return {
    margins: [side, 38, side, 38],
    header: (header) => [
      ...nameAndHeadline(header),
      ...(header.contact.length > 0 ? [contactLine(header.contact)] : []),
    ],
    heading: (title) => ({
      stack: [
        { text: title.toUpperCase(), style: "heading" },
        {
          canvas: [
            {
              type: "line",
              x1: 0,
              y1: 0,
              x2: A4.width - 2 * side,
              y2: 0,
              lineWidth: 1,
              lineColor: accent,
            },
          ],
          margin: [0, 2, 0, 4],
        },
      ],
    }),
    skills: (skills) => styled(skills.join(", "), "body"),
    entryGap: 6,
    styles: {
      name: { fontSize: 22, bold: true, color: accent, alignment: "center" },
      headline: { fontSize: 11, color: "#333", alignment: "center", margin: [0, 2, 0, 0] },
      contact: { fontSize: 9, color: "#333", alignment: "center", margin: [0, 4, 0, 0] },
      contactLink: { color: accent },
      heading: {
        fontSize: 11,
        bold: true,
        color: accent,
        characterSpacing: 0.6,
        margin: [0, 13, 0, 0],
      },
      title: { color: "#111" },
      entryTitle: { fontSize: 10.5 },
      dates: { fontSize: 9, color: "#444" },
      detail: { fontSize: 9, color: "#444", margin: [0, 1, 0, 0] },
      link: { fontSize: 9, color: accent },
      body: { markerColor: accent, fontSize: 10, lineHeight: 1.2, margin: [0, 2, 0, 0] },
    },
  };
}

/** Splits skills into rows that fit the page, by a generous estimate of their width. */
export function skillRows(skills: string[], width: number, fontSize: number): string[][] {
  const rows: string[][] = [];
  let used = Infinity;
  for (const skill of skills) {
    // About 0.58 em a letter, and 4 letters' worth of space in and around each skill.
    const needed = (skill.length + 4) * 0.58 * fontSize;
    if (used + needed > width) {
      rows.push([]);
      used = 0;
    }
    rows.at(-1)?.push(skill);
    used += needed;
  }
  return rows;
}

/** The name on a band of colour across the page, and each skill highlighted. */
function modern({ accent, tint }: Palette): Look {
  const side = 44;
  const top = 40;
  return {
    margins: [side, top, side, top],
    header: (header) => [
      {
        // Drawn over the page's margins, so the colour reaches its edges.
        margin: [-side, -top, -side, 0],
        layout: PLAIN_BOX,
        table: {
          widths: ["*"],
          body: [
            [
              {
                fillColor: accent,
                margin: [side, 30, side, 24],
                stack: [
                  ...nameAndHeadline(header),
                  ...(header.contact.length > 0 ? [contactLine(header.contact)] : []),
                ],
              },
            ],
          ],
        },
      },
    ],
    heading: (title) => ({
      columns: [
        { width: 26, canvas: [{ type: "rect", x: 0, y: 6, w: 18, h: 4, color: accent }] },
        { text: title, style: "heading" },
      ],
      margin: [0, 15, 0, 3],
    }),
    skills: (skills) => ({
      stack: skillRows(skills, A4.width - 2 * side, 10).map((row) => ({
        // The wider gaps between skills are taller too, which centres the text in its colour.
        text: row.flatMap((skill, index) => [
          ...(index > 0 ? [styled(" ", "skillGap")] : []),
          { ...styled(`\u00a0\u00a0${skill}\u00a0\u00a0`, "skill"), preserveLeadingSpaces: true },
        ]),
        preserveLeadingSpaces: true,
        margin: [0, 2, 0, 2],
      })),
    }),
    entryGap: 9,
    styles: {
      name: { fontSize: 30, bold: true, color: "#fff" },
      headline: { fontSize: 12.5, color: "#fff", margin: [0, 2, 0, 0] },
      contact: { fontSize: 9, color: "#fff", margin: [0, 8, 0, 0] },
      contactLink: { color: "#fff" },
      heading: { fontSize: 14, bold: true, color: accent },
      skill: { fontSize: 10, color: accent, background: tint },
      skillGap: { fontSize: 13 },
      title: { color: accent },
      entryTitle: { fontSize: 10.5 },
      dates: { fontSize: 9, bold: true, color: accent },
      detail: { fontSize: 9, color: "#444", margin: [0, 1, 0, 0] },
      link: { fontSize: 9, color: accent },
      body: { markerColor: accent, fontSize: 10, lineHeight: 1.25, margin: [0, 2, 0, 0] },
    },
  };
}

/** A stripe of colour down every page, shaded headings and small text, to fit the most. */
function compact({ accent, tint }: Palette): Look {
  return {
    margins: [46, 28, 34, 28],
    background: () => ({
      canvas: [{ type: "rect", x: 0, y: 0, w: 16, h: Math.floor(A4.height), color: accent }],
    }),
    header: (header) => [
      {
        columns: [
          { stack: nameAndHeadline(header) },
          {
            width: 200,
            stack: header.contact.map((item) => ({ text: [item], style: "contact" })),
          },
        ],
        columnGap: 12,
      },
    ],
    heading: (title) => ({
      margin: [0, 8, 0, 2],
      layout: {
        ...PLAIN_BOX,
        vLineWidth: (index: number) => (index === 0 ? 3 : 0),
        vLineColor: () => accent,
        paddingLeft: () => 7,
        paddingTop: () => 2.5,
        paddingBottom: () => 2.5,
      },
      table: {
        widths: ["*"],
        body: [[{ text: title.toUpperCase(), style: "heading", fillColor: tint }]],
      },
    }),
    skills: (skills) => styled(skills.join("\u00a0\u00a0•  "), "body"),
    entryGap: 4,
    styles: {
      name: { fontSize: 21, bold: true, color: accent },
      headline: { fontSize: 10, color: "#333" },
      contact: { fontSize: 8.5, color: "#333", alignment: "right" },
      contactLink: { color: accent },
      heading: { fontSize: 9.5, bold: true, color: accent, characterSpacing: 0.5 },
      title: { color: "#111" },
      entryTitle: { fontSize: 9.5 },
      dates: { fontSize: 8.5, color: accent },
      detail: { fontSize: 8.5, color: "#444" },
      link: { fontSize: 8.5, color: accent },
      body: { markerColor: accent, fontSize: 9, lineHeight: 1.12, margin: [0, 1.5, 0, 0] },
    },
  };
}

const LOOKS: Record<ResumeTemplate, (palette: Palette) => Look> = { classic, modern, compact };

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
    // No margin, so the first two points are as close as the rest.
    rest: [{ ul: others, style: "body", margin: [0, 0, 0, 0] }],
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
      { stack: [...(index === 0 ? [look.heading(title)] : []), ...item.head], unbreakable: true },
      ...item.rest,
    ],
    margin: [0, 0, 0, index === entries.length - 1 ? 0 : look.entryGap],
  }));
}

/** A section with one paragraph, such as the summary. */
const paragraph = (text: string | undefined): Entry[] =>
  text ? [{ head: [styled(text, "body")], rest: [] }] : [];

/**
 * Builds the PDF for a resume (FR009) in the template and colour it uses. Every section is a
 * single column with a standard heading and real text, which applicant tracking systems read
 * reliably (SDD 3.x: simple ATS-friendly layout). With AI content, the saved summary, skills and bullet points replace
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
  const look = LOOKS[resume.template ?? "classic"](PALETTES[resume.color ?? "charcoal"]);

  const contact: Text[] = [
    ...present(info.email, info.phone, info.location),
    // The URL is printed in full, because an ATS reads the text, not the link behind it.
    ...present(...(info.links ?? []).map((link) => link.url)).map((url) =>
      linked(url, "contactLink"),
    ),
  ];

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
    pageMargins: look.margins,
    ...(look.background && { background: look.background }),
    content: [
      ...look.header({ name, headline: filled(info.headline), contact }),
      ...section(look, "Summary", paragraph(summary)),
      ...section(
        look,
        "Skills",
        skills.length > 0 ? [{ head: [look.skills(skills)], rest: [] }] : [],
      ),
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
