import { createContext, use, type ReactNode } from "react";
import type { ResumeInput, ResumeTemplate } from "../api/types";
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
  name: string;
  headline: string;
  contact: string;
  rule?: string;
  section: string;
  heading: string;
  entries: string;
  /** Dates, technologies and grades. */
  small: string;
  link: string;
}

const LOOKS: Record<ResumeTemplate, Look> = {
  classic: {
    page: "p-7 text-[12px] leading-snug",
    name: "text-xl font-semibold text-slate-900",
    headline: "text-sm",
    contact: "mt-1 text-[11px]",
    section: "mt-4",
    heading:
      "border-b border-slate-300 pb-0.5 text-[11px] font-semibold tracking-wide text-slate-900 uppercase",
    entries: "mt-1.5 space-y-2",
    small: "text-[11px]",
    link: "text-sky-800",
  },
  modern: {
    page: "p-8 text-[12px] leading-normal",
    name: "text-[28px] leading-tight font-semibold text-[#1d4d36]",
    headline: "text-[15px]",
    contact: "mt-1.5 text-[11px]",
    rule: "mt-3 h-[3px] bg-[#1d4d36]",
    section: "mt-4",
    heading: "text-[15px] font-semibold text-[#1d4d36]",
    entries: "mt-1 space-y-2.5",
    small: "text-[11px]",
    link: "text-[#1d4d36]",
  },
  compact: {
    page: "p-5 text-[11px] leading-tight",
    name: "text-center text-lg leading-tight font-semibold text-slate-900",
    headline: "text-center text-[12px]",
    contact: "mt-0.5 justify-center text-[10px]",
    section: "mt-2.5",
    heading:
      "border-b border-slate-300 pb-0.5 text-[10.5px] font-semibold tracking-wide text-slate-900 uppercase",
    entries: "mt-1 space-y-1",
    small: "text-[10px]",
    link: "text-sky-800",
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
      {dates && <p className={`${look.small} text-slate-600`}>{dates}</p>}
    </div>
  );
}

function Lines({ lines }: { lines: string[] }) {
  if (lines.length === 0) return null;
  if (lines.length === 1) return <p>{lines[0]}</p>;
  return (
    <ul className="list-disc space-y-0.5 pl-4">
      {lines.map((line, index) => (
        <li key={index}>{line}</li>
      ))}
    </ul>
  );
}

function WebLink({ url }: { url?: string }) {
  const look = use(LookContext);
  if (!url) return null;
  return isWebLink(url) ? (
    <a href={url} target="_blank" rel="noopener noreferrer" className={`${look.link} underline`}>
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
      >
        <h2 className={look.name}>{filled(info.fullName) ?? "Your name"}</h2>
        {info.headline && <p className={`text-slate-700 ${look.headline}`}>{info.headline}</p>}
        {(contact.length > 0 || (info.links?.length ?? 0) > 0) && (
          <p className={`flex flex-wrap gap-x-2 text-slate-600 ${look.contact}`}>
            {contact.map((item) => (
              <span key={item}>{item}</span>
            ))}
            {info.links?.map((link) => (
              <WebLink key={link.url} url={link.url} />
            ))}
          </p>
        )}

        {look.rule && <div className={look.rule} />}
        {summary && (
          <Section title="Summary">
            <p>{summary}</p>
          </Section>
        )}
        {skills.length > 0 && (
          <Section title="Skills">
            <p>{skills.join(", ")}</p>
          </Section>
        )}
        {resume.experience.length > 0 && (
          <Section title="Experience">
            {resume.experience.map((job, index) => (
              <div key={index}>
                <EntryTitle
                  left={
                    <>
                      <strong className="font-semibold">{job.jobTitle || "Job title"}</strong>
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
                      <strong className="font-semibold">{project.name || "Project name"}</strong>
                      {project.role && ` – ${project.role}`}
                    </>
                  }
                />
                {(project.technologies?.length ?? 0) > 0 && (
                  <p className={`${look.small} text-slate-600`}>
                    {project.technologies?.join(", ")}
                  </p>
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
                      <strong className="font-semibold">
                        {[item.degree, item.fieldOfStudy].filter(Boolean).join(" in ") || "Degree"}
                      </strong>
                      {item.institution && `, ${item.institution}`}
                    </>
                  }
                  dates={dateRange(item.startDate, item.endDate)}
                />
                {item.grade && (
                  <p className={`${look.small} text-slate-600`}>Grade: {item.grade}</p>
                )}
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
                    <strong className="font-semibold">{cert.name || "Certification"}</strong>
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
