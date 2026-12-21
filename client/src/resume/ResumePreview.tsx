import type { ResumeInput } from "../api/types";
import {
  dateRange,
  descriptionLines,
  formatMonth,
  isWebLink,
  type PreviewAiContent,
} from "./resume-form";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-4">
      <h3 className="border-b border-slate-300 pb-0.5 text-[11px] font-semibold tracking-wide text-slate-900 uppercase">
        {title}
      </h3>
      <div className="mt-1.5 space-y-2">{children}</div>
    </section>
  );
}

function EntryTitle({ left, dates }: { left: React.ReactNode; dates?: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
      <p>{left}</p>
      {dates && <p className="text-[11px] text-slate-600">{dates}</p>}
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
  if (!url) return null;
  return isWebLink(url) ? (
    <a href={url} target="_blank" rel="noopener noreferrer" className="text-sky-800 underline">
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
 * The resume as the PDF shows it: one column, standard headings. With AI content, its summary,
 * skills and bullet points replace the profile's, as in the export.
 */
export function ResumePreview({
  resume,
  ai,
}: {
  resume: ResumeInput;
  ai?: PreviewAiContent | null;
}) {
  const info = resume.personalInfo;
  const contact = [info.email, info.phone, info.location].filter(Boolean);
  const summary = filled(ai?.summary) ?? filled(info.summary);
  const skills = ai?.skills && ai.skills.length > 0 ? ai.skills : resume.skills;

  return (
    <article
      aria-label="Resume preview"
      className="rounded-lg border border-slate-200 bg-white p-6 text-[12px] leading-snug text-slate-800 shadow-sm"
    >
      <h2 className="text-xl font-semibold text-slate-900">
        {filled(info.fullName) ?? "Your name"}
      </h2>
      {info.headline && <p className="text-sm text-slate-700">{info.headline}</p>}
      {(contact.length > 0 || (info.links?.length ?? 0) > 0) && (
        <p className="mt-1 flex flex-wrap gap-x-2 text-[11px] text-slate-600">
          {contact.map((item) => (
            <span key={item}>{item}</span>
          ))}
          {info.links?.map((link) => (
            <WebLink key={link.url} url={link.url} />
          ))}
        </p>
      )}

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
                <p className="text-[11px] text-slate-600">{project.technologies?.join(", ")}</p>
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
              {item.grade && <p className="text-[11px] text-slate-600">Grade: {item.grade}</p>}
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
  );
}
