import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { errorMessage } from "../api/client";
import { jobApi } from "../api/endpoints";
import type { JobAnalysisSummary } from "../api/types";
import { Button, ButtonLink } from "../components/Button";
import { DeleteButton } from "../components/DeleteButton";
import { Alert, ErrorAlert, PageLoading, Spinner } from "../components/Feedback";
import { TextArea, TextField } from "../components/Fields";
import { EmptyState, PageHeader } from "../components/Page";
import { descriptionProblem, JOB_LIMITS } from "../jobs/job-score";
import { ScoreBadge } from "../jobs/ScoreReport";
import { FormSection } from "../resume/EntryList";

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });

function JobRow({
  job,
  onDelete,
}: {
  job: JobAnalysisSummary;
  onDelete: (job: JobAnalysisSummary) => Promise<void>;
}) {
  const title = job.jobTitle ?? "Untitled job";
  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-4 rounded-3xl bg-white p-5 sm:p-6">
      <ScoreBadge score={job.atsScore} />
      <div className="min-w-0 flex-1 basis-52">
        <h3 className="text-xl font-semibold wrap-break-word text-ink">{title}</h3>
        <p className="mt-1 text-slate-600">
          {job.keywordCount} {job.keywordCount === 1 ? "keyword" : "keywords"} found · Analyzed{" "}
          {dateFormat.format(new Date(job.createdAt))}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <ButtonLink
          to={`/jobs/${job.id}`}
          size="sm"
          variant="secondary"
          aria-label={`Open ${title}`}
        >
          Open
        </ButtonLink>
        <DeleteButton name={title} onDelete={() => onDelete(job)} />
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
      <PageHeader
        title="Job matches"
        actions={<ButtonLink to="/jobs/new">New job match</ButtonLink>}
      >
        <p>Paste a job description to see what it asks for and how well a resume matches it.</p>
      </PageHeader>
      {error && <Alert tone="error" title={error} />}
      {notice && <Alert tone="success" title={notice} />}
      {!jobs && !error && <PageLoading />}
      {jobs?.length === 0 && (
        <EmptyState
          title="No job matches yet"
          text="Copy a job advert you are interested in and paste it here."
        >
          <ButtonLink to="/jobs/new">Match your first job</ButtonLink>
        </EmptyState>
      )}
      {jobs && jobs.length > 0 && (
        <ul className="space-y-3">
          {jobs.map((job) => (
            <JobRow key={job.id} job={job} onDelete={remove} />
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
    <form className="max-w-3xl space-y-6" noValidate onSubmit={(event) => void submit(event)}>
      <PageHeader title="New job match">
        <p>
          The AI reads the description and lists the skills, keywords, duties and qualifications it
          asks for. Email addresses, phone numbers and links in it are removed before it is sent to
          Google Gemini.
        </p>
      </PageHeader>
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
