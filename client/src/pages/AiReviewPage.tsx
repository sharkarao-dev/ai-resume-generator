import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { errorMessage } from "../api/client";
import { aiApi, jobApi, resumeApi } from "../api/endpoints";
import { GENERATED_SECTIONS, type GeneratedSection, type Resume } from "../api/types";
import { Button, ButtonLink } from "../components/Button";
import { Alert, ErrorAlert, PageLoading, Spinner } from "../components/Feedback";
import { TextArea, TextField } from "../components/Fields";
import { draftFromSaved, mergeGenerated, toAiContentInput, type Draft } from "../resume/ai-draft";
import { FormSection } from "../resume/EntryList";
import { experienceLabel, LIMITS, toInput } from "../resume/resume-form";
import { ResumePreview } from "../resume/ResumePreview";

/** Sections the resume has something to write from: no project bullets without projects. */
function availableSections(resume: Resume): GeneratedSection[] {
  return GENERATED_SECTIONS.filter(
    (section) =>
      (section !== "experience" || resume.experience.length > 0) &&
      (section !== "projects" || resume.projects.length > 0),
  );
}

const SECTION_NAMES: Record<GeneratedSection, string> = {
  summary: "Summary",
  skills: "Skills",
  experience: "Experience bullet points",
  projects: "Project bullet points",
};

function BulletEditor({
  title,
  bullets,
  onChange,
}: {
  title: string;
  bullets: string[];
  onChange: (bullets: string[]) => void;
}) {
  return (
    <div className="rounded-lg border border-slate-200 p-4">
      <p className="text-sm font-medium text-slate-800">{title}</p>
      {bullets.length === 0 ? (
        <p className="mt-1 text-sm text-slate-500">
          No bullet points: your own description is used.
        </p>
      ) : (
        <ol className="mt-3 space-y-3">
          {bullets.map((bullet, index) => (
            <li key={index} className="flex items-start gap-2">
              <TextArea
                label={`Bullet point ${String(index + 1)}`}
                className="flex-1"
                maxLength={LIMITS.bullet}
                rows={2}
                value={bullet}
                onChange={(event) => {
                  onChange(bullets.map((line, i) => (i === index ? event.target.value : line)));
                }}
              />
              <Button
                variant="ghost"
                className="mt-6 px-2 text-red-700"
                aria-label={`Remove bullet point ${String(index + 1)} of ${title}`}
                onClick={() => {
                  onChange(bullets.filter((_, i) => i !== index));
                }}
              >
                Remove
              </Button>
            </li>
          ))}
        </ol>
      )}
      <Button
        variant="secondary"
        className="mt-3"
        disabled={bullets.length >= LIMITS.bulletsPerEntry}
        onClick={() => {
          onChange([...bullets, ""]);
        }}
      >
        + Add bullet point
      </Button>
    </div>
  );
}

function SkillsEditor({
  skills,
  profileSkills,
  onChange,
}: {
  skills: string[];
  profileSkills: string[];
  onChange: (skills: string[]) => void;
}) {
  const unused = profileSkills.filter(
    (skill) => !skills.some((chosen) => chosen.toLowerCase() === skill.toLowerCase()),
  );
  const move = (from: number, to: number) => {
    const next = [...skills];
    const [skill] = next.splice(from, 1);
    if (skill !== undefined) next.splice(to, 0, skill);
    onChange(next);
  };
  return (
    <div className="space-y-3">
      {skills.length === 0 ? (
        <p className="text-sm text-slate-500">
          No skills chosen: all your profile skills are used.
        </p>
      ) : (
        <ol className="space-y-1">
          {skills.map((skill, index) => (
            <li
              key={skill}
              className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-sm"
            >
              <span>
                {index + 1}. {skill}
              </span>
              <span className="flex gap-1">
                <Button
                  variant="ghost"
                  className="px-2 py-0.5"
                  disabled={index === 0}
                  aria-label={`Move ${skill} up`}
                  onClick={() => {
                    move(index, index - 1);
                  }}
                >
                  ↑
                </Button>
                <Button
                  variant="ghost"
                  className="px-2 py-0.5 text-red-700"
                  aria-label={`Remove ${skill}`}
                  onClick={() => {
                    onChange(skills.filter((item) => item !== skill));
                  }}
                >
                  Remove
                </Button>
              </span>
            </li>
          ))}
        </ol>
      )}
      {unused.length > 0 && (
        <div>
          <p className="text-xs text-slate-600">Add from your profile:</p>
          <div className="mt-1 flex flex-wrap gap-2">
            {unused.map((skill) => (
              <button
                key={skill}
                type="button"
                className="rounded-full border border-dashed border-slate-300 px-3 py-1 text-sm text-slate-700 hover:border-indigo-400"
                onClick={() => {
                  onChange([...skills, skill]);
                }}
              >
                + {skill}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function AiReviewPage() {
  const { id = "" } = useParams();
  const [resume, setResume] = useState<Resume>();
  const [draft, setDraft] = useState<Draft>();
  const [loadError, setLoadError] = useState<string>();
  const [chosen, setChosen] = useState<GeneratedSection[]>([...GENERATED_SECTIONS]);
  const [busy, setBusy] = useState<"generate" | GeneratedSection | "save">();
  const [error, setError] = useState<unknown>();
  const [result, setResult] = useState<{ provider: string; warnings: string[] }>();
  const [notice, setNotice] = useState<string>();
  // Opened from a job match with ?analysis=: start from the content tailored for that job.
  const [searchParams] = useSearchParams();
  const analysisId = searchParams.get("analysis");
  const [tailoredFor, setTailoredFor] = useState<{
    analysisId: string;
    jobTitle: string;
    suggestions: string[];
  }>();
  const [tailoredMissing, setTailoredMissing] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    // A job that cannot be loaded only means there is no tailored content to start from.
    const job = analysisId
      ? jobApi.get(analysisId, controller.signal).catch(() => undefined)
      : Promise.resolve(undefined);
    Promise.all([resumeApi.get(id, controller.signal), job])
      .then(([{ data }, jobAnswer]) => {
        setResume(data.resume);
        setChosen(availableSections(data.resume));
        const saved = draftFromSaved(data.resume.aiGeneratedContent);
        const analysis = jobAnswer?.data.analysis;
        const tailored = analysis?.tailoredContent;
        // Only content written for this resume: the link could name another one.
        if (analysis && tailored?.resumeId === id) {
          const merged = mergeGenerated(saved, tailored.content, tailored.sections);
          setDraft({ ...merged, targetRole: tailored.targetRole ?? merged.targetRole });
          setResult({ provider: tailored.provider, warnings: tailored.warnings });
          setTailoredFor({
            analysisId: analysis.id,
            jobTitle: analysis.jobTitle ?? "this job",
            suggestions: tailored.suggestions,
          });
        } else {
          setDraft(saved);
          setTailoredMissing(analysisId !== null);
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setLoadError(errorMessage(failure));
      });
    return () => {
      controller.abort();
    };
  }, [id, analysisId]);

  if (loadError) return <Alert tone="error" title={loadError} />;
  if (!resume || !draft) return <PageLoading />;

  const fail = (failure: unknown) => {
    setError(failure);
  };

  const generate = async (sections: GeneratedSection[], label: typeof busy) => {
    setBusy(label);
    setError(undefined);
    setNotice(undefined);
    try {
      const { data } = await aiApi.generate({
        resumeId: id,
        targetRole: draft.targetRole.trim() || undefined,
        sections,
      });
      setDraft(mergeGenerated(draft, data.content, data.sections));
      setResult({ provider: data.provider, warnings: data.warnings });
    } catch (failure) {
      fail(failure);
    } finally {
      setBusy(undefined);
    }
  };

  const save = async () => {
    setBusy("save");
    setError(undefined);
    setNotice(undefined);
    try {
      const { data } = await resumeApi.saveAiContent(id, toAiContentInput(draft));
      setResume(data.resume);
      setNotice("Saved to your resume. It is used in the preview and the PDF.");
    } catch (failure) {
      fail(failure);
    } finally {
      setBusy(undefined);
    }
  };

  const input = toInput(resume);
  const preview = toAiContentInput(draft);

  if (!resume.completeness.isComplete) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">Write with AI</h1>
        <Alert
          tone="warning"
          title="Complete your resume before using AI writing"
          items={resume.completeness.missing.map((item) => `Missing: ${item}`)}
        />
        <ButtonLink to={`/resumes/${id}/edit`}>Edit resume</ButtonLink>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Write with AI</h1>
        <p className="mt-1 text-sm text-slate-600">
          {resume.title}. The AI writes only from your profile. Review everything before saving: AI
          can make mistakes.
        </p>
        <p className="mt-1 text-sm text-slate-600">
          Your headline, summary, education, experience, projects, skills, certifications and target
          role are sent to Google Gemini; your name and contact details are not.
        </p>
      </div>

      {tailoredFor && (
        <Alert tone="info" title={`Tailored for ${tailoredFor.jobTitle}`}>
          <p className="mt-1">
            The content below was written for this job and is not saved yet. Edit it, then save what
            you accept.
          </p>
          {tailoredFor.suggestions.length > 0 && (
            <ul className="mt-2 list-disc space-y-0.5 pl-5" aria-label="Suggestions">
              {tailoredFor.suggestions.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
          <p className="mt-2">
            <Link to={`/jobs/${tailoredFor.analysisId}`} className="font-medium underline">
              Back to the job match
            </Link>
          </p>
        </Alert>
      )}
      {tailoredMissing && (
        <Alert
          tone="warning"
          title="No tailored content was found for this resume, so your saved content is shown."
        />
      )}
      {error !== undefined && <ErrorAlert error={error} />}
      {notice && <Alert tone="success" title={notice} />}
      {result?.provider === "demo" && (
        <Alert
          tone="info"
          title="Demo mode: this content was written by simple rules, not by AI."
        />
      )}
      {result && result.warnings.length > 0 && (
        <Alert
          tone="warning"
          title="Some AI suggestions were removed because they were not in your profile"
          items={result.warnings}
        />
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
        <div className="space-y-6">
          <FormSection
            title="Generate"
            description="Choose what to write. You can edit it all afterwards."
          >
            <TextField
              label="Target role (optional)"
              placeholder="Junior Frontend Developer"
              maxLength={LIMITS.targetRole}
              value={draft.targetRole}
              onChange={(event) => {
                setDraft({ ...draft, targetRole: event.target.value });
              }}
            />
            <fieldset>
              <legend className="text-sm font-medium text-slate-700">Sections</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {availableSections(resume).map((section) => (
                  <label key={section} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="size-4 rounded border-slate-300 text-indigo-600"
                      checked={chosen.includes(section)}
                      onChange={(event) => {
                        setChosen(
                          event.target.checked
                            ? GENERATED_SECTIONS.filter((s) => s === section || chosen.includes(s))
                            : chosen.filter((s) => s !== section),
                        );
                      }}
                    />
                    {SECTION_NAMES[section]}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="flex items-center gap-3">
              <Button
                disabled={busy !== undefined || chosen.length === 0}
                onClick={() => void generate(chosen, "generate")}
              >
                Generate
              </Button>
              {busy === "generate" && <Spinner label="Writing… this can take a few seconds" />}
            </div>
          </FormSection>

          <FormSection title="Summary">
            <TextArea
              label="Professional summary"
              hint="Empty means your own summary is used."
              maxLength={LIMITS.aiSummary}
              rows={5}
              value={draft.summary}
              onChange={(event) => {
                setDraft({ ...draft, summary: event.target.value });
              }}
            />
            <RegenerateButton section="summary" busy={busy} onClick={generate} />
          </FormSection>

          <FormSection
            title="Skills"
            description="The order the PDF shows. Only your profile's skills can be used."
          >
            <SkillsEditor
              skills={draft.skills}
              profileSkills={resume.skills}
              onChange={(skills) => {
                setDraft({ ...draft, skills });
              }}
            />
            <RegenerateButton section="skills" busy={busy} onClick={generate} />
          </FormSection>

          {resume.experience.length > 0 && (
            <FormSection title="Experience bullet points">
              {resume.experience.map((job, index) => (
                <BulletEditor
                  key={index}
                  title={experienceLabel(job)}
                  bullets={draft.experience[index] ?? []}
                  onChange={(bullets) => {
                    setDraft({ ...draft, experience: { ...draft.experience, [index]: bullets } });
                  }}
                />
              ))}
              <RegenerateButton section="experience" busy={busy} onClick={generate} />
            </FormSection>
          )}

          {resume.projects.length > 0 && (
            <FormSection title="Project bullet points">
              {resume.projects.map((project, index) => (
                <BulletEditor
                  key={index}
                  title={project.name}
                  bullets={draft.projects[index] ?? []}
                  onChange={(bullets) => {
                    setDraft({ ...draft, projects: { ...draft.projects, [index]: bullets } });
                  }}
                />
              ))}
              <RegenerateButton section="projects" busy={busy} onClick={generate} />
            </FormSection>
          )}

          <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
            <Button disabled={busy !== undefined} onClick={() => void save()}>
              {busy === "save" ? "Saving…" : "Save to resume"}
            </Button>
            <ButtonLink to={`/resumes/${id}/export`} variant="secondary">
              Export PDF
            </ButtonLink>
            <ButtonLink to={`/resumes/${id}/edit`} variant="ghost">
              Edit profile
            </ButtonLink>
          </div>
        </div>

        <aside className="lg:sticky lg:top-6 lg:self-start">
          <h2 className="mb-2 text-sm font-medium text-slate-700">Preview with your edits</h2>
          <ResumePreview resume={input} ai={preview} />
        </aside>
      </div>
    </div>
  );
}

function RegenerateButton({
  section,
  busy,
  onClick,
}: {
  section: GeneratedSection;
  busy: string | undefined;
  onClick: (sections: GeneratedSection[], label: GeneratedSection) => Promise<void>;
}) {
  return (
    <div className="flex items-center gap-3">
      <Button
        variant="secondary"
        disabled={busy !== undefined}
        onClick={() => void onClick([section], section)}
      >
        Regenerate {SECTION_NAMES[section].toLowerCase()}
      </Button>
      {busy === section && <Spinner label="Writing…" />}
    </div>
  );
}
