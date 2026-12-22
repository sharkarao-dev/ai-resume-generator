import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TEMPLATES } from "../src/api/types";
import { emptyResume } from "../src/resume/resume-form";
import { ResumePreview } from "../src/resume/ResumePreview";

const resume = {
  ...emptyResume(),
  personalInfo: {
    fullName: "Ayesha Khan",
    email: "ayesha@example.com",
    summary: "Own summary",
    links: [
      { label: "Site", url: "https://example.com" },
      { label: "Bad", url: "javascript:alert(1)" },
    ],
  },
  experience: [
    { jobTitle: "Intern", company: "Co", description: "- Own bullet one\n- Own bullet two" },
    { jobTitle: "Tutor", company: "Academy", description: "Taught maths." },
  ],
  skills: ["Git", "React"],
};

describe("resume preview", () => {
  it("shows the profile in the PDF's section order", () => {
    render(<ResumePreview resume={resume} />);
    const preview = screen.getByRole("article", { name: "Resume preview" });
    const headings = within(preview)
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);
    expect(headings).toEqual(["Summary", "Skills", "Experience"]);
    expect(preview).toHaveTextContent("Own bullet one");
  });

  it("uses saved AI content in place of the profile's, entry by entry", () => {
    render(
      <ResumePreview
        resume={resume}
        ai={{
          summary: "AI summary",
          skills: ["React"],
          experience: [{ index: 0, bullets: ["AI bullet"] }],
        }}
      />,
    );
    const preview = screen.getByRole("article");
    expect(preview).toHaveTextContent("AI summary");
    expect(preview).not.toHaveTextContent("Own summary");
    expect(preview).toHaveTextContent("AI bullet");
    expect(preview).not.toHaveTextContent("Own bullet one");
    expect(preview).toHaveTextContent("Taught maths.");
  });

  it("links only web addresses", () => {
    render(<ResumePreview resume={resume} />);
    expect(screen.getByRole("link", { name: "https://example.com" })).toHaveAttribute(
      "rel",
      "noopener noreferrer",
    );
    expect(screen.queryByRole("link", { name: /javascript/ })).toBeNull();
    expect(screen.getByText("javascript:alert(1)")).toBeInTheDocument();
  });

  it("shows the same text in every template", () => {
    const texts = TEMPLATES.map((template) => {
      const view = render(<ResumePreview resume={{ ...resume, template }} />);
      const { textContent, className } = screen.getByRole("article");
      view.unmount();
      return { textContent, className };
    });
    expect(new Set(texts.map((item) => item.textContent)).size).toBe(1);
    expect(new Set(texts.map((item) => item.className)).size).toBe(TEMPLATES.length);
  });
});
