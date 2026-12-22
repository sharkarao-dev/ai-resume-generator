import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { errorMessage } from "../api/client";
import { jobApi, resumeApi } from "../api/endpoints";
import type { JobAnalysis, ResumeSummary } from "../api/types";
import { Button, ButtonLink } from "../components/Button";
import { Alert, BusyScreen, PageLoading } from "../components/Feedback";
import { SelectField } from "../components/Fields";
import { PageHeader } from "../components/Page";
import { KeywordList, ScoreReport } from "../jobs/ScoreReport";
import { FormSection } from "../resume/EntryList";
import { closeSnack, showError } from "../snackbar";

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });

function TextList({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="font-semibold text-ink">{title}</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5" aria-label={title}>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function Requirements({ analysis }: { analysis: JobAnalysis }) {
  const { skills, keywords, responsibilities, qualifications } = analysis.requirements;
  return (
    <FormSection title="What the job asks for">
      <KeywordList title="Skills" keywords={skills} tone="neutral" empty="No skills listed." />
      <KeywordList title="Keywords" keywords={keywords} tone="neutral" empty="No other keywords." />
      <TextList title="Responsibilities" items={responsibilities} />
      <TextList title="Qualifications" items={qualifications} />
      <details>
        <summary className="cursor-pointer font-semibold text-ink">
          The job description you pasted
        </summary>
        <p className="mt-2 max-h-80 overflow-auto rounded-2xl bg-ground p-4 whitespace-pre-wrap text-slate-700">
          {analysis.jobDescription}
        </p>
      </details>
    </FormSection>
  );
}

/** One analysed job: its requirements, the match with a resume (FR007) and tailoring (FR008). */
export function JobPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [warnings] = useState<string[]>(
    (location.state as { warnings?: string[] } | null)?.warnings ?? [],
  );
  const [analysis, setAnalysis] = useState<JobAnalysis>();
  const [resumes, setResumes] = useState<ResumeSummary[]>();
  const [resumeId, setResumeId] = useState("");
  const [loadError, setLoadError] = useState<string>();
  const [busy, setBusy] = useState<"match" | "tailor">();

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([jobApi.get(id, controller.signal), resumeApi.list(controller.signal)])
      .then(([job, list]) => {
        setAnalysis(job.data.analysis);
        setResumes(list.data.resumes);
        const matched = list.data.resumes.find((r) => r.id === job.data.analysis.resumeId);
        setResumeId(matched?.id ?? list.data.resumes[0]?.id ?? "");
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setLoadError(errorMessage(failure));
      });
    return () => {
      controller.abort();
    };
  }, [id]);

  if (loadError) {
    return (
      <div className="space-y-4">
        <Alert tone="error" title={loadError} />
        <ButtonLink to="/jobs" variant="secondary">
          Back to job matches
        </ButtonLink>
      </div>
    );
  }
  if (!analysis || !resumes) return <PageLoading />;

  const match = async () => {
    setBusy("match");
    closeSnack();
    try {
      const { data } = await jobApi.match({ analysisId: id, resumeId });
      setAnalysis(data.analysis);
    } catch (failure) {
      showError(failure);
    } finally {
      setBusy(undefined);
    }
  };

  const tailor = async () => {
    setBusy("tailor");
    closeSnack();
    try {
      const { data } = await jobApi.tailor(id);
      await navigate(`/resumes/${data.resumeId}/ai?analysis=${id}`);
    } catch (failure) {
      showError(failure);
      setBusy(undefined);
    }
  };

  const title = analysis.jobTitle ?? "Untitled job";
  const matchedResume = resumes.find((resume) => resume.id === analysis.resumeId);
  const scored =
    analysis.atsScore !== null && analysis.scoreBreakdown !== null
      ? { ...analysis, atsScore: analysis.atsScore, scoreBreakdown: analysis.scoreBreakdown }
      : undefined;
  // Tailored content belongs to the resume it was written for; matching another one hides it.
  const tailored =
    analysis.tailoredContent?.resumeId === analysis.resumeId ? analysis.tailoredContent : undefined;

  // A copy already made for this job: opened as it was saved, not with the first AI draft.
  const isCopy = matchedResume?.tailoredFor?.analysisId === id;

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        actions={
          <ButtonLink to="/jobs" variant="secondary">
            All job matches
          </ButtonLink>
        }
      >
        <p>
          Analyzed {dateFormat.format(new Date(analysis.createdAt))} ·{" "}
          {analysis.extractedKeywords.length} keywords found
        </p>
      </PageHeader>
      {analysis.analysisProvider === "demo" && (
        <Alert
          tone="info"
          title="Demo mode: this job description was read by simple rules, not by AI."
        />
      )}
      {warnings.length > 0 && (
        <Alert tone="warning" title="Checked the AI's answer" items={warnings} />
      )}
      {busy === "match" && <BusyScreen title="Scoring your resume" text="Almost there." />}
      {busy === "tailor" && (
        <BusyScreen title="Tailoring your resume" text="This can take a few seconds." />
      )}

      <FormSection
        title="Match a resume"
        description="Scores the resume against this job. Matching again replaces the result."
      >
        {resumes.length === 0 ? (
          <div className="space-y-3">
            <p className="text-slate-600">You need a resume to match.</p>
            <ButtonLink to="/resumes/new">Create a resume</ButtonLink>
          </div>
        ) : (
          <div className="flex flex-wrap items-end gap-3">
            <SelectField
              label="Resume"
              className="min-w-0 flex-1 max-sm:basis-full"
              options={resumes.map((resume) => ({
                value: resume.id,
                label: resume.completeness.isComplete ? resume.title : `${resume.title} (draft)`,
              }))}
              value={resumeId}
              onChange={(event) => {
                setResumeId(event.target.value);
              }}
            />
            <Button
              className="max-sm:w-full"
              busy={busy === "match"}
              disabled={busy !== undefined || !resumeId}
              onClick={() => void match()}
            >
              {analysis.resumeId === resumeId ? "Match again" : "Match"}
            </Button>
          </div>
        )}
      </FormSection>

      {scored && (
        <ScoreReport
          analysis={scored}
          resumeTitle={matchedResume?.title ?? "a resume that was deleted"}
        />
      )}

      {scored && matchedResume && (
        <FormSection
          title="Tailor with AI"
          description={`Rewrites the summary, skill order and bullet points of ${matchedResume.title} for this job, using only what your resume already says. You review and edit everything before saving.`}
        >
          {tailored && tailored.suggestions.length > 0 && (
            <TextList title="Suggestions" items={tailored.suggestions} />
          )}
          <div className="flex flex-wrap items-center gap-3 max-sm:*:w-full">
            <Button
              busy={busy === "tailor"}
              disabled={busy !== undefined}
              onClick={() => void tailor()}
            >
              {tailored || isCopy ? "Tailor again" : "Tailor resume with AI"}
            </Button>
            {tailored && (
              <ButtonLink to={`/resumes/${matchedResume.id}/ai?analysis=${id}`} variant="secondary">
                Review tailored content
              </ButtonLink>
            )}
            {isCopy && (
              <>
                <ButtonLink to={`/resumes/${matchedResume.id}/ai`} variant="secondary">
                  Open tailored resume
                </ButtonLink>
                <ButtonLink to={`/resumes/${matchedResume.id}/export`} variant="secondary">
                  Export PDF
                </ButtonLink>
              </>
            )}
          </div>
        </FormSection>
      )}

      <Requirements analysis={analysis} />
    </div>
  );
}
