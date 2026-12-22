import { useEffect, useState } from "react";
import { errorMessage } from "../api/client";
import { resumeApi } from "../api/endpoints";
import type { ResumeSummary } from "../api/types";
import { useAuth } from "../auth/auth-context";
import { ButtonLink } from "../components/Button";
import { DeleteButton } from "../components/DeleteButton";
import { Alert, PageLoading } from "../components/Feedback";
import { EmptyState, PageHeader } from "../components/Page";
import { showError, showSuccess } from "../snackbar";

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });

const Status = ({ resume }: { resume: ResumeSummary }) =>
  resume.completeness.isComplete ? (
    <b className="font-semibold text-emerald-800">Complete</b>
  ) : (
    <>
      <b className="font-semibold text-amber-900">Draft</b> · Still needed:{" "}
      {resume.completeness.missing.join(", ")}
    </>
  );

function Actions({
  resume,
  onDelete,
}: {
  resume: ResumeSummary;
  onDelete: (resume: ResumeSummary) => Promise<void>;
}) {
  const done = resume.completeness.isComplete;
  const gate = {
    "aria-disabled": !done,
    title: done ? undefined : "Complete the resume first",
    className: done ? "" : "pointer-events-none opacity-60",
    tabIndex: done ? undefined : -1,
  };
  return (
    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
      <ButtonLink
        to={`/resumes/${resume.id}/edit`}
        size="sm"
        variant={done ? "secondary" : "primary"}
      >
        Edit
      </ButtonLink>
      <ButtonLink to={`/resumes/${resume.id}/ai`} size="sm" variant="secondary" {...gate}>
        Write with AI
      </ButtonLink>
      <ButtonLink to={`/resumes/${resume.id}/export`} size="sm" variant="secondary" {...gate}>
        Export PDF
      </ButtonLink>
      <DeleteButton name={resume.title} onDelete={() => onDelete(resume)} />
    </div>
  );
}
const updated = (resume: ResumeSummary) =>
  `Updated ${dateFormat.format(new Date(resume.updatedAt))}`;
const JOB_TITLE = "Found a job you like?";
const JOB_TEXT =
  "Paste its description to see how well a resume matches it and which keywords are missing.";
/** A stand-in for the resume's page: the user's name, with bars where the text goes. */
function PageSketch({ resume }: { resume: ResumeSummary }) {
  const sections = resume.completeness.isComplete ? 3 : 1;
  return (
    <div aria-hidden="true" className="paper h-full rounded-t-2xl p-6">
      <p className="truncate text-xl leading-none font-bold text-ink">
        {resume.fullName ?? "Your name"}
      </p>
      <div className="mt-2.5 h-1.5 w-1/2 rounded-full bg-slate-300" />
      {Array.from({ length: sections }, (_, index) => (
        <div key={index} className="mt-5 space-y-2">
          <div className="h-2 w-1/3 rounded-full bg-slate-600" />
          <div className="h-1.5 rounded-full bg-slate-300" />
          <div className="h-1.5 w-4/5 rounded-full bg-slate-300" />
        </div>
      ))}
    </div>
  );
}

interface ListProps {
  resumes: ResumeSummary[];
  onDelete: (resume: ResumeSummary) => Promise<void>;
}

function ResumeCards({ resumes, onDelete }: ListProps) {
  return (
    <>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
        {resumes.map((r, i) => (
          <li key={r.id} className="flex min-w-0 flex-col rounded-4xl bg-white p-3">
            <div
              className="h-44 overflow-hidden rounded-3xl px-8 pt-7 sm:h-60"
              style={{ background: `var(--color-tray-${String((i % 3) + 1)})` }}
            >
              <PageSketch resume={r} />
            </div>
            <div className="flex flex-1 flex-col px-3 pt-4 pb-2">
              <h2 className="text-2xl font-bold wrap-break-word">{r.title}</h2>
              <p className="mt-1 mb-4 text-slate-700">
                {r.tailoredFor && (
                  <span className="block font-medium wrap-break-word">
                    Tailored for {r.tailoredFor.jobTitle ?? "a job"}
                  </span>
                )}
                <Status resume={r} />
                <span className="block">{updated(r)}</span>
              </p>
              <div className="mt-auto">
                <Actions resume={r} onDelete={onDelete} />
              </div>
            </div>
          </li>
        ))}
      </ul>
      <section className="on-brand flex flex-wrap items-center justify-between gap-6 rounded-4xl bg-panel p-6 text-on-panel lg:p-10">
        <div>
          <h2 className="text-3xl font-bold">{JOB_TITLE}</h2>
          <p className="mt-2 max-w-lg">{JOB_TEXT}</p>
        </div>
        <ButtonLink to="/jobs/new" variant="accent" className="max-sm:w-full">
          Match a job
        </ButtonLink>
      </section>
    </>
  );
}
export function DashboardPage() {
  const { user } = useAuth();
  const [resumes, setResumes] = useState<ResumeSummary[]>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    const controller = new AbortController();
    resumeApi
      .list(controller.signal)
      .then(({ data }) => {
        setResumes(data.resumes);
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setError(errorMessage(failure));
      });
    return () => {
      controller.abort();
    };
  }, []);

  const remove = async (resume: ResumeSummary) => {
    try {
      await resumeApi.remove(resume.id);
      setResumes((current) => current?.filter((item) => item.id !== resume.id));
      showSuccess(`"${resume.title}" was deleted.`);
    } catch (failure) {
      showError(failure);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Welcome${user ? `, ${user.name.split(" ")[0] ?? user.name}` : ""}`}
        actions={<ButtonLink to="/resumes/new">New resume</ButtonLink>}
      />
      {error && <Alert tone="error" title={error} />}
      {!resumes && !error && <PageLoading />}
      {resumes?.length === 0 && (
        <EmptyState
          title="No resumes yet"
          text="Start with your details, education and skills. You can save a draft at any time."
        >
          <ButtonLink to="/resumes/new">Create your first resume</ButtonLink>
        </EmptyState>
      )}
      {resumes && resumes.length > 0 && <ResumeCards resumes={resumes} onDelete={remove} />}
    </div>
  );
}
