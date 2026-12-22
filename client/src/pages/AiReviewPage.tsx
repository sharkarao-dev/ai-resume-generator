import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { errorMessage } from "../api/client";
import { aiApi, jobApi, resumeApi } from "../api/endpoints";
import { GENERATED_SECTIONS, type GeneratedSection, type Resume } from "../api/types";
import { Button, ButtonLink } from "../components/Button";
import { Alert, BusyScreen, PageLoading } from "../components/Feedback";
import { Icon } from "../components/Icon";
import { PageHeader, PreviewPane, SaveBar, WithPreview } from "../components/Page";
import { TextArea, TextField } from "../components/Fields";
import {
  copyTitle,
  draftFromSaved,
  mergeGenerated,
  toAiContentInput,
  type Draft,
} from "../resume/ai-draft";
import { FormSection } from "../resume/EntryList";
import { experienceLabel, LIMITS, toInput } from "../resume/resume-form";
import { ResumePreview } from "../resume/ResumePreview";
import { closeSnack, showError, showSuccess } from "../snackbar";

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
    <div className="rounded-2xl bg-ground p-4 sm:p-5">
      <p className="font-semibold text-ink">{title}</p>
      {bullets.length === 0 ? (
        <p className="mt-1 text-slate-600">No bullet points: your own description is used.</p>
      ) : (
        <ol className="mt-3 space-y-3">
          {bullets.map((bullet, index) => (
            <li key={index} className="flex items-start gap-2 max-sm:flex-col max-sm:items-stretch">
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
                size="sm"
                className="-mr-3 max-sm:self-end sm:mt-9 sm:mr-0"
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
        <p className="text-slate-600">No skills chosen: all your profile skills are used.</p>
      ) : (
        <ol className="space-y-1">
          {skills.map((skill, index) => (
            <li
              key={skill}
              className="flex items-center justify-between gap-2 rounded-2xl bg-ground py-1 pr-1.5 pl-4"
            >
              <span>
                {index + 1}. {skill}
              </span>
              <span className="flex gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={index === 0}
                  aria-label={`Move ${skill} up`}
                  onClick={() => {
                    move(index, index - 1);
                  }}
                >
                  <Icon name="up" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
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
          <p className="text-slate-600">Add from your profile:</p>
          <div className="mt-1 flex flex-wrap gap-2">
            {unused.map((skill) => (
              <button
                key={skill}
                type="button"
                className="rounded-full border border-dashed border-brand-300 px-3.5 py-1 font-medium text-brand-700 hover:bg-brand-50"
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
  const navigate = useNavigate();
  const [resume, setResume] = useState<Resume>();
  const [draft, setDraft] = useState<Draft>();
  const [loadError, setLoadError] = useState<string>();
  const [chosen, setChosen] = useState<GeneratedSection[]>([...GENERATED_SECTIONS]);
  const [busy, setBusy] = useState<"generate" | GeneratedSection | "save" | "copy">();
  const [result, setResult] = useState<{ provider: string; warnings: string[] }>();
  // Opened from a job match with ?analysis=: start from the content tailored for that job.
  const [searchParams] = useSearchParams();
  const analysisId = searchParams.get("analysis");
  const [tailoredFor, setTailoredFor] = useState<{
    analysisId: string;
    jobTitle: string;
    suggestions: string[];
  }>();
  const [newTitle, setNewTitle] = useState("");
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
          setNewTitle(copyTitle(data.resume, analysis.jobTitle ?? "tailored"));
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

  const generate = async (sections: GeneratedSection[], label: typeof busy) => {
    setBusy(label);
    closeSnack();
    try {
      const { data } = await aiApi.generate({
        resumeId: id,
        targetRole: draft.targetRole.trim() || undefined,
        sections,
      });
      // Onto the draft as it is now, not as it was when the writing started.
      setDraft((now) => now && mergeGenerated(now, data.content, data.sections));
      setResult({ provider: data.provider, warnings: data.warnings });
      showSuccess(
        data.warnings.length > 0
          ? "New content is ready. Some suggestions were removed: see the note at the top."
          : "New content is ready. Review it, then save it to your resume.",
      );
    } catch (failure) {
      showError(failure);
    } finally {
      setBusy(undefined);
    }
  };

  const save = async () => {
    setBusy("save");
    closeSnack();
    try {
      const { data } = await resumeApi.saveAiContent(id, toAiContentInput(draft));
      setResume(data.resume);
      showSuccess("Saved to your resume. It is used in the preview and the PDF.");
    } catch (failure) {
      showError(failure);
    } finally {
      setBusy(undefined);
    }
  };

  const saveCopy = async (jobAnalysisId: string) => {
    setBusy("copy");
    closeSnack();
    try {
      const { data } = await jobApi.createTailoredResume({
        analysisId: jobAnalysisId,
        resumeId: id,
        title: newTitle.trim(),
        content: toAiContentInput(draft),
      });
      showSuccess(`Saved as "${data.resume.title}". Its score for this job is below.`);
      await navigate(`/jobs/${jobAnalysisId}`);
    } catch (failure) {
      showError(failure);
      setBusy(undefined);
    }
  };

  // Tailoring a copy again improves that copy, so updating it comes first.
  const isCopyForThisJob =
    tailoredFor !== undefined && resume.tailoredFor?.analysisId === tailoredFor.analysisId;

  const input = toInput(resume);
  const preview = toAiContentInput(draft);
  const copyButton = (jobAnalysisId: string, variant: "accent" | "secondary") => (
    <Button
      variant={variant}
      busy={busy === "copy"}
      disabled={busy !== undefined}
      onClick={() => void saveCopy(jobAnalysisId)}
    >
      {busy === "copy" ? "Saving…" : "Save as new resume"}
    </Button>
  );

  if (!resume.completeness.isComplete) {
    return (
      <div className="space-y-4">
        <h1 className="text-4xl font-semibold">Write with AI</h1>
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
    <WithPreview
      preview={
        <aside>
          <PreviewPane title="Preview with your edits">
            <ResumePreview resume={input} ai={preview} />
          </PreviewPane>
        </aside>
      }
    >
      <PageHeader title="Write with AI">
        <p>
          {resume.title}. The AI writes only from your profile. Review everything before saving: AI
          can make mistakes.
        </p>
        <p>
          Your headline, summary, education, experience, projects, skills, certifications and target
          role are sent to Google Gemini; your name and contact details are not.
        </p>
      </PageHeader>

      {tailoredFor && (
        <Alert tone="info" title={`Tailored for ${tailoredFor.jobTitle}`}>
          <p className="mt-1">
            The content below was written for this job and is not saved yet. Edit it, then save it
            {isCopyForThisJob
              ? " to this resume."
              : ` as a new resume to keep ${resume.title} as it is.`}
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
      {busy && busy !== "save" && busy !== "copy" && (
        <BusyScreen title="Writing with AI" text="This can take a few seconds." />
      )}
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

      {tailoredFor && (
        <FormSection
          title="New resume"
          description={`Used when you choose "Save as new resume". ${resume.title} is not changed.`}
        >
          <TextField
            label="Name of the new resume"
            maxLength={LIMITS.title}
            value={newTitle}
            onChange={(event) => {
              setNewTitle(event.target.value);
            }}
          />
        </FormSection>
      )}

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
          <legend className="font-semibold text-ink">Sections</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {availableSections(resume).map((section) => (
              <label key={section} className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  className="size-5 accent-brand-600"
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

      <SaveBar>
        {tailoredFor && !isCopyForThisJob && copyButton(tailoredFor.analysisId, "accent")}
        <Button
          variant={tailoredFor && !isCopyForThisJob ? "secondary" : "accent"}
          busy={busy === "save"}
          disabled={busy !== undefined}
          onClick={() => void save()}
        >
          {busy === "save" ? "Saving…" : tailoredFor ? "Update this resume" : "Save to resume"}
        </Button>
        {tailoredFor && isCopyForThisJob && copyButton(tailoredFor.analysisId, "secondary")}
        {!tailoredFor && (
          <ButtonLink to={`/resumes/${id}/export`} variant="secondary">
            Export PDF
          </ButtonLink>
        )}
        <ButtonLink to={`/resumes/${id}/edit`} variant="secondary">
          Edit profile
        </ButtonLink>
      </SaveBar>
    </WithPreview>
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
    </div>
  );
}
