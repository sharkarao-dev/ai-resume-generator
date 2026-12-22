import { createContext, use, type ReactNode } from "react";
import type { ResumeInput, ResumeTemplate } from "../api/types";
import { colorVariables } from "./colors";
import {
  dateRange,
  descriptionLines,
  formatMonth,
  isWebLink,
  type PreviewAiContent,
} from "./resume-form";

/** The same looks as the PDF's (LOOKS in server/src/services/resume-pdf.layout.ts). */
interface Look {
  page: string;
  header: string;
  name: string;
  headline: string;
  contact: string;
  contactLink: string;
  section: string;
  heading: string;
  entries: string;
  title: string;
  dates: string;
  /** Technologies and grades. */
  small: string;
  /** What goes between skills, or highlighted skills when there is nothing. */
  skillMark?: string;
}

const LOOKS: Record<ResumeTemplate, Look> = {
  classic: {
    page: "p-7 text-[12px] leading-snug",
    header: "text-center",
    name: "text-2xl font-semibold text-(--accent)",
    headline: "text-sm text-slate-700",
    contact: "mt-1 flex flex-wrap justify-center gap-x-2 text-[11px] text-slate-600",
    contactLink: "text-(--accent)",
    section: "mt-4",
    heading:
      "border-b border-(--accent) pb-0.5 text-[12px] font-semibold tracking-wide text-(--accent) uppercase",
    entries: "mt-1.5 space-y-2",
    title: "text-slate-900",
    dates: "text-[11px] text-slate-600",
    small: "text-[11px] text-slate-600",
    skillMark: ", ",
  },
  modern: {
    page: "p-7 text-[12px] leading-normal",
    header: "-mx-7 -mt-7 rounded-t-2xl bg-(--accent) px-7 pt-7 pb-5 text-white",
    name: "text-[30px] leading-tight font-semibold",
    headline: "text-[15px]",
    contact: "mt-2 flex flex-wrap gap-x-2 text-[11px]",
    contactLink: "text-white",
    section: "mt-4",
    heading:
      "text-[15px] font-semibold text-(--accent) before:mr-2 before:inline-block before:h-1 before:w-4 before:bg-(--accent) before:align-middle",
    entries: "mt-1 space-y-2.5",
    title: "text-(--accent)",
    dates: "text-[11px] font-semibold text-(--accent)",
    small: "text-[11px] text-slate-600",
  },
  compact: {
    page: "border-l-[12px] border-(--accent) p-5 text-[11px] leading-tight",
    header: "flex justify-between gap-3",
    name: "text-xl leading-tight font-semibold text-(--accent)",
    headline: "text-[12px] text-slate-700",
    contact: "flex max-w-1/2 min-w-0 flex-col text-right text-[10px] text-slate-600",
    contactLink: "text-(--accent)",
    section: "mt-2.5",
    heading:
      "border-l-[3px] border-(--accent) bg-(--tint) px-2 py-0.5 text-[10.5px] font-semibold tracking-wide text-(--accent) uppercase",
    entries: "mt-1 space-y-1",
    title: "text-slate-900",
    dates: "text-[10px] text-(--accent)",
    small: "text-[10px] text-slate-600",
    skillMark: "\u00a0• ",
  },
};

const LookContext = createContext<Look>(LOOKS.classic);

function Section({ title, children }: { title: string; children: ReactNode }) {
  const look = use(LookContext);
  return (
    <section className={look.section}>
      <h3 className={look.heading}>{title}</h3>
      <div className={look.entries}>{children}</div>
    </section>
  );
}

function EntryTitle({ left, dates }: { left: ReactNode; dates?: string }) {
  const look = use(LookContext);
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
      <p>{left}</p>
      {dates && <p className={look.dates}>{dates}</p>}
    </div>
  );
}

function Lines({ lines }: { lines: string[] }) {
  if (lines.length === 0) return null;
  if (lines.length === 1) return <p>{lines[0]}</p>;
  return (
    <ul className="list-disc space-y-0.5 pl-4 marker:text-(--accent)">
      {lines.map((line, index) => (
        <li key={index}>{line}</li>
      ))}
    </ul>
  );
}

function WebLink({ url, className = "text-(--accent)" }: { url?: string; className?: string }) {
  if (!url) return null;
  return isWebLink(url) ? (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={`break-all underline ${className}`}
    >
      {url}
    </a>
  ) : (
    <span>{url}</span>
  );
}

/** The trimmed text, or undefined when it is empty. */
const filled = (value: string | undefined) => (value?.trim() ? value.trim() : undefined);

const bulletsFor = (entries: { index: number; bullets: string[] }[] | undefined, index: number) => {
  const bullets = entries?.find((entry) => entry.index === index)?.bullets;
  return bullets && bullets.length > 0 ? bullets : undefined;
};

/**
 * The resume as the PDF shows it, in its template: one column, standard headings. With AI content, its summary,
 * skills and bullet points replace the profile's, as in the export.
 */
export function ResumePreview({
  resume,
  ai,
}: {
  resume: ResumeInput;
  ai?: PreviewAiContent | null;
}) {
  const look = LOOKS[resume.template];
  const info = resume.personalInfo;
  const contact = [info.email, info.phone, info.location].filter(Boolean);
  const summary = filled(ai?.summary) ?? filled(info.summary);
  const skills = ai?.skills && ai.skills.length > 0 ? ai.skills : resume.skills;

  return (
    <LookContext value={look}>
      <article
        aria-label="Resume preview"
        className={`paper rounded-2xl text-slate-800 ${look.page}`}
        style={colorVariables(resume.color)}
      >
        <header className={look.header}>
          <div className="min-w-0">
            <h2 className={look.name}>{filled(info.fullName) ?? "Your name"}</h2>
            {info.headline && <p className={look.headline}>{info.headline}</p>}
          </div>
          {(contact.length > 0 || (info.links?.length ?? 0) > 0) && (
            <p className={look.contact}>
              {contact.map((item) => (
                <span key={item} className="wrap-break-word">
                  {item}
                </span>
              ))}
              {info.links?.map((link) => (
                <WebLink key={link.url} url={link.url} className={look.contactLink} />
              ))}
            </p>
          )}
        </header>

        {summary && (
          <Section title="Summary">
            <p>{summary}</p>
          </Section>
        )}
        {skills.length > 0 && (
          <Section title="Skills">
            {look.skillMark ? (
              <p>{skills.join(look.skillMark)}</p>
            ) : (
              <ul className="flex flex-wrap gap-1.5">
                {skills.map((skill) => (
                  <li key={skill} className="bg-(--tint) px-1.5 py-0.5 text-(--accent)">
                    {skill}
                  </li>
                ))}
              </ul>
            )}
          </Section>
        )}
        {resume.experience.length > 0 && (
          <Section title="Experience">
            {resume.experience.map((job, index) => (
              <div key={index}>
                <EntryTitle
                  left={
                    <>
                      <strong className={`font-semibold ${look.title}`}>
                        {job.jobTitle || "Job title"}
                      </strong>
                      {[job.company, job.location].filter(Boolean).map((part) => `, ${part ?? ""}`)}
                    </>
                  }
                  dates={dateRange(job.startDate, job.endDate, job.current)}
                />
                <Lines
                  lines={bulletsFor(ai?.experience, index) ?? descriptionLines(job.description)}
                />
              </div>
            ))}
          </Section>
        )}
        {resume.projects.length > 0 && (
          <Section title="Projects">
            {resume.projects.map((project, index) => (
              <div key={index}>
                <EntryTitle
                  left={
                    <>
                      <strong className={`font-semibold ${look.title}`}>
                        {project.name || "Project name"}
                      </strong>
                      {project.role && ` – ${project.role}`}
                    </>
                  }
                />
                {(project.technologies?.length ?? 0) > 0 && (
                  <p className={look.small}>{project.technologies?.join(", ")}</p>
                )}
                <WebLink url={project.link} />
                <Lines
                  lines={bulletsFor(ai?.projects, index) ?? descriptionLines(project.description)}
                />
              </div>
            ))}
          </Section>
        )}
        {resume.education.length > 0 && (
          <Section title="Education">
            {resume.education.map((item, index) => (
              <div key={index}>
                <EntryTitle
                  left={
                    <>
                      <strong className={`font-semibold ${look.title}`}>
                        {[item.degree, item.fieldOfStudy].filter(Boolean).join(" in ") || "Degree"}
                      </strong>
                      {item.institution && `, ${item.institution}`}
                    </>
                  }
                  dates={dateRange(item.startDate, item.endDate)}
                />
                {item.grade && <p className={look.small}>Grade: {item.grade}</p>}
                <Lines lines={descriptionLines(item.description)} />
              </div>
            ))}
          </Section>
        )}
        {resume.certifications.length > 0 && (
          <Section title="Certifications">
            {resume.certifications.map((cert, index) => (
              <EntryTitle
                key={index}
                left={
                  <>
                    <strong className={`font-semibold ${look.title}`}>
                      {cert.name || "Certification"}
                    </strong>
                    {cert.issuer && `, ${cert.issuer}`}
                  </>
                }
                dates={formatMonth(cert.date)}
              />
            ))}
          </Section>
        )}
        {resume.languages.length > 0 && (
          <Section title="Languages">
            <p>
              {resume.languages
                .map((language) =>
                  [language.name, language.proficiency && `(${language.proficiency})`]
                    .filter(Boolean)
                    .join(" "),
                )
                .join(", ")}
            </p>
          </Section>
        )}
      </article>
    </LookContext>
  );
}
