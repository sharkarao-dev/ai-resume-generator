import pdfmake from "pdfmake";
import { describe, expect, it } from "vitest";
import { pdfFileName, renderResumePdf } from "../src/services/pdf.service.js";
import {
  buildResumePdf,
  dateRange,
  descriptionLines,
  formatMonth,
  type PdfResume,
  skillRows,
} from "../src/services/resume-pdf.layout.js";
import { RESUME_COLORS, RESUME_TEMPLATES } from "../src/validators/resume.validator.js";
import { pdfPages, pdfText } from "./pdf-text.js";

const resume: PdfResume = {
  personalInfo: {
    fullName: "Ayesha Khan",
    headline: "Frontend Developer",
    email: "ayesha@example.com",
    phone: "+92 300 1234567",
    location: "Bahawalpur",
    summary: "Student who builds web apps.",
    links: [{ label: "GitHub", url: "https://github.com/example" }],
  },
  education: [
    {
      institution: "IUB",
      degree: "BS",
      fieldOfStudy: "Information Technology",
      startDate: "2022-09",
      endDate: "2026-06",
      grade: "CGPA 3.6",
    },
  ],
  experience: [
    {
      jobTitle: "Web Intern",
      company: "Tech Co",
      startDate: "2025-06",
      current: true,
      description: "- Built React components\n- Fixed 12 bugs",
    },
    { jobTitle: "Tutor", company: "Academy", description: "Taught maths." },
  ],
  projects: [
    {
      name: "Resume Builder",
      role: "Developer",
      technologies: ["React", "Node.js"],
      description: "A web app.",
    },
  ],
  skills: ["JavaScript", "React", "Git"],
  certifications: [{ name: "Web Design", issuer: "freeCodeCamp", date: "2024-03" }],
  languages: [{ name: "Urdu", proficiency: "Native" }],
};

const ai = {
  summary: "Frontend developer who writes AI-polished summaries.",
  skills: ["React", "JavaScript"],
  experience: [{ index: 0, label: "Web Intern at Tech Co", bullets: ["Built 8 React components"] }],
  projects: [],
};

describe("PDF layout helpers", () => {
  it("writes months as words", () => {
    expect(formatMonth("2024-09")).toBe("Sep 2024");
    expect(formatMonth("2024-01")).toBe("Jan 2024");
    expect(formatMonth(undefined)).toBe("");
  });

  it("shows date ranges, with Present for a current job", () => {
    expect(dateRange("2022-09", "2026-06")).toBe("Sep 2022 – Jun 2026");
    expect(dateRange("2025-06", "2025-12", true)).toBe("Jun 2025 – Present");
    expect(dateRange(undefined, "2026-06")).toBe("Jun 2026");
    expect(dateRange(undefined, undefined)).toBe("");
  });

  it("splits descriptions into lines without the bullet marks users type", () => {
    expect(descriptionLines("- One\n* Two\r\n• Three\n\n  Four  ")).toEqual([
      "One",
      "Two",
      "Three",
      "Four",
    ]);
    expect(descriptionLines(undefined)).toEqual([]);
  });

  it("makes safe file names from resume titles", () => {
    expect(pdfFileName("Ayesha Khan – Frontend CV")).toBe("Ayesha-Khan-Frontend-CV.pdf");
    expect(pdfFileName('../../etc/passwd"; x=1')).toBe("etcpasswd-x1.pdf");
    expect(pdfFileName("Résumé")).toBe("Resume.pdf");
    expect(pdfFileName("سی وی")).toBe("resume.pdf");
    expect(pdfFileName("a".repeat(200))).toBe(`${"a".repeat(60)}.pdf`);
  });

  it("makes only web addresses clickable", () => {
    const definition = buildResumePdf(
      {
        ...resume,
        personalInfo: {
          fullName: "A",
          links: [{ url: "javascript:alert(1)" }, { url: "https://example.com" }],
        },
      },
      null,
    );
    const contact = JSON.stringify(definition.content[1]);
    expect(contact).toContain('{"text":"javascript:alert(1)","style":"contactLink"}');
    expect(contact).toContain('"link":"https://example.com"');
  });

  it("sets the document title and author from the name", () => {
    expect(buildResumePdf(resume, null).info).toEqual({
      title: "Ayesha Khan – Resume",
      author: "Ayesha Khan",
      creator: "Resuway",
    });
  });
});

describe("resume PDF (FR009)", () => {
  it.each(RESUME_TEMPLATES)("%s has every section as text, in order", async (template) => {
    const text = await pdfText(await renderResumePdf({ ...resume, template }, null));

    expect(text.startsWith("Ayesha Khan")).toBe(true);
    const positions = [
      "Summary",
      "Skills",
      "Experience",
      "Projects",
      "Education",
      "Certifications",
      "Languages",
    ].map((title) => text.search(new RegExp(`^${title}$`, "im")));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));

    // Templates put different marks between skills.
    expect(text).toMatch(/JavaScript\W+React\W+Git/);
    for (const part of [
      "Frontend Developer",
      "ayesha@example.com",
      "+92 300 1234567",
      "https://github.com/example",
      "Student who builds web apps.",
      "Web Intern",
      "Jun 2025 – Present",
      "Built React components",
      "Fixed 12 bugs",
      "Taught maths.",
      "React, Node.js",
      "BS in Information Technology",
      "Sep 2022 – Jun 2026",
      "Grade: CGPA 3.6",
      "Web Design",
      "Mar 2024",
      "Urdu (Native)",
    ]) {
      expect(text).toContain(part);
    }
  });

  it("uses the saved AI content where there is some, and the profile for the rest", async () => {
    const text = await pdfText(await renderResumePdf(resume, ai));

    expect(text).toContain("Frontend developer who writes AI-polished summaries.");
    expect(text).not.toContain("Student who builds web apps.");
    expect(text).toContain("React, JavaScript");
    expect(text).toContain("Built 8 React components");
    expect(text).not.toContain("Fixed 12 bugs");
    // The second job has no AI bullets, so its own description stays.
    expect(text).toContain("Taught maths.");
  });

  it("uses classic in charcoal when no look is stored", () => {
    expect(buildResumePdf(resume, null)).toEqual(
      buildResumePdf({ ...resume, template: "classic", color: "charcoal" }, null),
    );
  });

  it.each(RESUME_TEMPLATES)("%s has the same words in every colour", async (template) => {
    const styles = new Set<string>();
    const texts = new Set<string>();
    for (const color of RESUME_COLORS) {
      styles.add(JSON.stringify(buildResumePdf({ ...resume, template, color }, null).styles));
      texts.add(await pdfText(await renderResumePdf({ ...resume, template, color }, null)));
    }
    expect(styles.size).toBe(RESUME_COLORS.length);
    expect(texts.size).toBe(1);
  });

  it("starts a new row of skills when one is full", () => {
    const skills = ["React", "Node.js", "MongoDB", "x".repeat(80), "Git"];
    const rows = skillRows(skills, 150, 10);
    expect(rows).toEqual([["React", "Node.js"], ["MongoDB"], ["x".repeat(80)], ["Git"]]);
  });

  it.each(RESUME_TEMPLATES)("%s prints long skills and links in full", async (template) => {
    const skills = Array.from({ length: 50 }, (_, i) => `Wide WWWW skill ${String(i)}`);
    const url = `https://example.com/${"portfolio-".repeat(27)}`;
    const text = await pdfText(
      await renderResumePdf(
        {
          ...resume,
          template,
          skills,
          personalInfo: { ...resume.personalInfo, links: [{ label: "Site", url }] },
        },
        null,
      ),
    );
    for (const skill of skills) expect(text.replace(/\s+/g, " ")).toContain(skill);
    expect(text.replace(/\s+/g, "")).toContain(url);
  });

  it("fits more on a page with compact", async () => {
    const long: PdfResume = {
      ...resume,
      experience: Array.from({ length: 11 }, () => resume.experience?.[0] ?? {}),
    };
    const pages = async (template: "classic" | "compact") =>
      (await pdfPages(await renderResumePdf({ ...long, template }, null))).length;
    expect(await pages("classic")).toBe(2);
    expect(await pages("compact")).toBe(1);
  });

  it("leaves out sections the resume does not have", async () => {
    const text = await pdfText(
      await renderResumePdf(
        {
          personalInfo: { fullName: "Bilal", email: "b@example.com" },
          education: [{ institution: "IUB", degree: "BS IT" }],
          skills: ["Excel"],
        },
        null,
      ),
    );
    expect(text).toContain("EDUCATION");
    for (const heading of ["SUMMARY", "EXPERIENCE", "PROJECTS", "CERTIFICATIONS", "LANGUAGES"]) {
      expect(text).not.toContain(heading);
    }
  });

  it.each(RESUME_TEMPLATES)("%s never ends a page with a heading or title", async (template) => {
    // Entries of one title and one line each, after a summary of growing length, so that in
    // some of these layouts a page would otherwise end between a title and its line.
    for (let lines = 0; lines < 8; lines++) {
      const shifted: PdfResume = {
        template,
        personalInfo: { fullName: "A", summary: "Summary line. ".repeat(12 * lines) },
        experience: Array.from({ length: 70 }, (_, i) => ({
          jobTitle: `Job ${String(i)}`,
          company: "Co",
          description: `Delivered feature ${String(i)}`,
        })),
      };
      const pages = await pdfPages(await renderResumePdf(shifted, null));
      expect(pages.length).toBeGreaterThan(1);
      for (const page of pages.slice(0, -1)) {
        expect(page.trim().split("\n").at(-1)).toMatch(/^Delivered feature \d+$/);
      }
    }
  });
});

describe("pdfmake access rules", () => {
  // Importing the service sets the rules. A document can name images by URL or file path,
  // so these show that a future change putting user text into an image cannot reach out.
  it("refuses to fetch web addresses", async () => {
    // Without the rule, pdfmake would try to download the image (nothing listens on port 9).
    const doc = pdfmake.createPdf({
      images: { photo: "http://127.0.0.1:9/x.png" },
      content: [{ image: "photo" }],
    });
    await expect(doc.getBuffer()).rejects.toThrow("Access to URL denied");
  });

  it("refuses to read files other than the fonts", async () => {
    const doc = pdfmake.createPdf({ content: [{ image: "/etc/hosts" }] });
    await expect(doc.getBuffer()).rejects.toThrow(/denied/);
  });
});
