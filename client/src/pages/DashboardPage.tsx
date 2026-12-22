import { useEffect, useState } from "react";
import { errorMessage } from "../api/client";
import { resumeApi } from "../api/endpoints";
import type { ResumeSummary } from "../api/types";
import { useAuth } from "../auth/auth-context";
import { Button, ButtonLink } from "../components/Button";
import { Alert, PageLoading } from "../components/Feedback";

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });

function ResumeCard({
  resume,
  onDelete,
}: {
  resume: ResumeSummary;
  onDelete: (resume: ResumeSummary) => Promise<void>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const { isComplete, missing } = resume.completeness;
  return (
    <li className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-semibold text-slate-900">{resume.title}</h3>
          <p className="truncate text-sm text-slate-600">{resume.fullName ?? "No name yet"}</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${
            isComplete ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"
          }`}
        >
          {isComplete ? "Complete" : "Draft"}
        </span>
      </div>
      {!isComplete && (
        <p className="mt-2 text-xs text-slate-600">Still needed: {missing.join(", ")}</p>
      )}
      <p className="mt-3 text-xs text-slate-500">
        Updated {dateFormat.format(new Date(resume.updatedAt))}
      </p>
      <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
        <ButtonLink to={`/resumes/${resume.id}/edit`} variant="secondary">
          Edit
        </ButtonLink>
        <ButtonLink
          to={`/resumes/${resume.id}/ai`}
          variant="secondary"
          aria-disabled={!isComplete}
          title={isComplete ? undefined : "Complete the resume first"}
          className={isComplete ? "" : "pointer-events-none opacity-50"}
          tabIndex={isComplete ? undefined : -1}
        >
          Write with AI
        </ButtonLink>
        <ButtonLink
          to={`/resumes/${resume.id}/export`}
          variant="secondary"
          aria-disabled={!isComplete}
          title={isComplete ? undefined : "Complete the resume first"}
          className={isComplete ? "" : "pointer-events-none opacity-50"}
          tabIndex={isComplete ? undefined : -1}
        >
          Export PDF
        </ButtonLink>
        {confirming ? (
          <span className="flex items-center gap-2">
            <Button
              variant="danger"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await onDelete(resume);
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
            aria-label={`Delete ${resume.title}`}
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

export function DashboardPage() {
  const { user } = useAuth();
  const [resumes, setResumes] = useState<ResumeSummary[]>();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();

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
    setNotice(undefined);
    setError(undefined);
    try {
      await resumeApi.remove(resume.id);
      setResumes((current) => current?.filter((item) => item.id !== resume.id));
      setNotice(`"${resume.title}" was deleted.`);
    } catch (failure) {
      setError(errorMessage(failure));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Welcome{user ? `, ${user.name.split(" ")[0] ?? user.name}` : ""}
          </h1>
          <p className="mt-1 text-slate-600">Your resumes</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink to="/jobs/new" variant="secondary">
            Match a job
          </ButtonLink>
          <ButtonLink to="/resumes/new">New resume</ButtonLink>
        </div>
      </div>
      {error && <Alert tone="error" title={error} />}
      {notice && <Alert tone="success" title={notice} />}
      {!resumes && !error && <PageLoading />}
      {resumes?.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <h2 className="font-semibold text-slate-900">No resumes yet</h2>
          <p className="mt-1 text-sm text-slate-600">
            Start with your details, education and skills. You can save a draft at any time.
          </p>
          <ButtonLink to="/resumes/new" className="mt-5">
            Create your first resume
          </ButtonLink>
        </div>
      )}
      {resumes && resumes.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {resumes.map((resume) => (
            <ResumeCard key={resume.id} resume={resume} onDelete={remove} />
          ))}
        </ul>
      )}
    </div>
  );
}
