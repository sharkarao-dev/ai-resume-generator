import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { errorMessage } from "../api/client";
import { jobApi } from "../api/endpoints";
import type { JobAnalysisSummary } from "../api/types";
import { Button, ButtonLink } from "../components/Button";
import { Alert, ErrorAlert, PageLoading, Spinner } from "../components/Feedback";
import { TextArea, TextField } from "../components/Fields";
import { descriptionProblem, JOB_LIMITS } from "../jobs/job-score";
import { ScoreBadge } from "../jobs/ScoreReport";
import { FormSection } from "../resume/EntryList";

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });

function JobCard({
  job,
  onDelete,
}: {
  job: JobAnalysisSummary;
  onDelete: (job: JobAnalysisSummary) => Promise<void>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const title = job.jobTitle ?? "Untitled job";
  return (
    <li className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 font-semibold break-words text-slate-900">{title}</h3>
        <ScoreBadge score={job.atsScore} />
      </div>
      <p className="mt-1 text-sm text-slate-600">
        {job.keywordCount} {job.keywordCount === 1 ? "keyword" : "keywords"} found
      </p>
      <p className="mt-3 text-xs text-slate-500">
        Analyzed {dateFormat.format(new Date(job.createdAt))}
      </p>
      <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
        <ButtonLink to={`/jobs/${job.id}`} variant="secondary" aria-label={`Open ${title}`}>
          Open
        </ButtonLink>
        {confirming ? (
          <span className="flex items-center gap-2">
            <Button
              variant="danger"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await onDelete(job);
                setBusy(false);
                setConfirming(false);
              }}
            >
              {busy ? "Deleting…" : "Delete for good"}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setConfirming(false);
              }}
            >
              Cancel
            </Button>
          </span>
        ) : (
          <Button
            variant="ghost"
            className="ml-auto"
            aria-label={`Delete ${title}`}
            onClick={() => {
              setConfirming(true);
            }}
          >
            Delete
          </Button>
        )}
      </div>
    </li>
  );
}

/** The user's analysed job descriptions, newest first. */
export function JobsPage() {
  const [jobs, setJobs] = useState<JobAnalysisSummary[]>();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();

  useEffect(() => {
    const controller = new AbortController();
    jobApi
      .list(controller.signal)
      .then(({ data }) => {
        setJobs(data.analyses);
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setError(errorMessage(failure));
      });
    return () => {
      controller.abort();
    };
  }, []);

  const remove = async (job: JobAnalysisSummary) => {
    setNotice(undefined);
    setError(undefined);
    try {
      await jobApi.remove(job.id);
      setJobs((current) => current?.filter((item) => item.id !== job.id));
      setNotice(`"${job.jobTitle ?? "Untitled job"}" was deleted.`);
    } catch (failure) {
      setError(errorMessage(failure));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Job matches</h1>
          <p className="mt-1 text-slate-600">
            Paste a job description to see what it asks for and how well a resume matches it.
          </p>
        </div>
        <ButtonLink to="/jobs/new">New job match</ButtonLink>
      </div>
      {error && <Alert tone="error" title={error} />}
      {notice && <Alert tone="success" title={notice} />}
      {!jobs && !error && <PageLoading />}
      {jobs?.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <h2 className="font-semibold text-slate-900">No job matches yet</h2>
          <p className="mt-1 text-sm text-slate-600">
            Copy a job advert you are interested in and paste it here.
          </p>
          <ButtonLink to="/jobs/new" className="mt-5">
            Match your first job
          </ButtonLink>
        </div>
      )}
      {jobs && jobs.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {jobs.map((job) => (
            <JobCard key={job.id} job={job} onDelete={remove} />
          ))}
        </ul>
      )}
    </div>
  );
}

/** Paste a job description to analyse it (FR006, UC004). */
export function NewJobPage() {
  const navigate = useNavigate();
  const [jobTitle, setJobTitle] = useState("");
  const [description, setDescription] = useState("");
  const [problem, setProblem] = useState<string>();
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);

  const submit = async (event: { preventDefault: () => void }) => {
    event.preventDefault();
    setError(undefined);
    const found = descriptionProblem(description);
    setProblem(found);
    if (found) return;
    setBusy(true);
    try {
      const { data } = await jobApi.analyze({
        jobDescription: description.trim(),
        jobTitle: jobTitle.trim() || undefined,
      });
      await navigate(`/jobs/${data.analysis.id}`, { state: { warnings: data.warnings } });
    } catch (failure) {
      setError(failure);
      setBusy(false);
    }
  };

  return (
    <form
      className="mx-auto max-w-3xl space-y-6"
      noValidate
      onSubmit={(event) => void submit(event)}
    >
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">New job match</h1>
        <p className="mt-1 text-sm text-slate-600">
          The AI reads the description and lists the skills, keywords, duties and qualifications it
          asks for. Email addresses, phone numbers and links in it are removed before it is sent to
          Google Gemini.
        </p>
      </div>
      {error !== undefined && <ErrorAlert error={error} />}
      <FormSection title="Job description">
        <TextField
          label="Job title (optional)"
          placeholder="Junior Frontend Developer"
          maxLength={JOB_LIMITS.jobTitle}
          value={jobTitle}
          onChange={(event) => {
            setJobTitle(event.target.value);
          }}
        />
        <TextArea
          label="Job description"
          required
          rows={14}
          hint="Paste the whole advert: at least 100 characters and 20 words."
          maxLength={JOB_LIMITS.descriptionMax}
          aria-invalid={problem ? true : undefined}
          value={description}
          onChange={(event) => {
            setDescription(event.target.value);
            if (problem) setProblem(descriptionProblem(event.target.value));
          }}
        />
        {problem && <Alert tone="error" title={problem} />}
      </FormSection>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={busy}>
          Analyze job
        </Button>
        {busy && <Spinner label="Reading the job description… this can take a few seconds" />}
        <ButtonLink to="/jobs" variant="ghost" className="ml-auto">
          Cancel
        </ButtonLink>
      </div>
    </form>
  );
}
