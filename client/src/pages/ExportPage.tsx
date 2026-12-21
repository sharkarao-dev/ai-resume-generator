import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { errorMessage } from "../api/client";
import { pdfApi, resumeApi } from "../api/endpoints";
import type { PdfContent, Resume } from "../api/types";
import { ButtonLink } from "../components/Button";
import { Alert, ErrorAlert, PageLoading, Spinner } from "../components/Feedback";
import { FormSection } from "../resume/EntryList";

/** A PDF, or the error making it, for one content choice. */
type PdfResult =
  { content: PdfContent; url: string; fileName: string } | { content: PdfContent; error: unknown };

/** Shows the resume's PDF and offers it for download (FR009, UC006). */
export function ExportPage() {
  const { id = "" } = useParams();
  const [resume, setResume] = useState<Resume>();
  const [loadError, setLoadError] = useState<string>();
  const [content, setContent] = useState<PdfContent>("ai");
  const [result, setResult] = useState<PdfResult>();

  useEffect(() => {
    const controller = new AbortController();
    resumeApi
      .get(id, controller.signal)
      .then(({ data }) => {
        setResume(data.resume);
        setContent(data.resume.aiGeneratedContent ? "ai" : "profile");
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setLoadError(errorMessage(failure));
      });
    return () => {
      controller.abort();
    };
  }, [id]);

  const ready = resume?.completeness.isComplete === true;

  // The PDF is made by the server, so the preview is exactly the file that is downloaded.
  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    let url: string | undefined;
    pdfApi
      .resume(id, content, controller.signal)
      .then(({ blob, fileName }) => {
        url = URL.createObjectURL(blob);
        setResult({ content, url, fileName });
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setResult({ content, error: failure });
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, content, ready]);

  if (loadError) return <Alert tone="error" title={loadError} />;
  if (!resume) return <PageLoading />;

  if (!ready) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">Export PDF</h1>
        <Alert
          tone="warning"
          title="Complete your resume before exporting it"
          items={resume.completeness.missing.map((item) => `Missing: ${item}`)}
        />
        <ButtonLink to={`/resumes/${id}/edit`}>Edit resume</ButtonLink>
      </div>
    );
  }

  const hasAi = resume.aiGeneratedContent !== null;
  // A result for the other content choice is old: the new one is still being made.
  const current = result?.content === content ? result : undefined;
  const pdf = current && "url" in current ? current : undefined;
  const pdfError = current && "error" in current ? current.error : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Export PDF</h1>
          <p className="mt-1 text-sm text-slate-600">
            {resume.title}. A plain one-column layout that applicant tracking systems can read.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink to={`/resumes/${id}/edit`} variant="secondary">
            Edit resume
          </ButtonLink>
          <ButtonLink to="/dashboard" variant="ghost">
            Back to dashboard
          </ButtonLink>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
        <div className="space-y-6">
          <FormSection title="Content">
            {hasAi ? (
              <fieldset className="space-y-2">
                <legend className="sr-only">Content</legend>
                {(
                  [
                    [
                      "ai",
                      "With my saved AI content",
                      "AI-written summary, skills and bullet points where you saved them; your profile for the rest.",
                    ],
                    ["profile", "Profile only", "Exactly what you wrote in the resume builder."],
                  ] as const
                ).map(([value, label, hint]) => (
                  <label key={value} className="flex gap-2 text-sm">
                    <input
                      type="radio"
                      name="content"
                      className="mt-0.5 size-4 text-indigo-600"
                      checked={content === value}
                      onChange={() => {
                        setContent(value);
                      }}
                    />
                    <span>
                      <span className="font-medium text-slate-800">{label}</span>
                      <span className="block text-slate-600">{hint}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
            ) : (
              <p className="text-sm text-slate-600">
                Your profile as you wrote it. To use AI-written content, save some on the{" "}
                <Link to={`/resumes/${id}/ai`} className="font-medium text-indigo-700 underline">
                  Write with AI
                </Link>{" "}
                page first.
              </p>
            )}
          </FormSection>

          <div className="space-y-2">
            {pdf ? (
              <a
                href={pdf.url}
                download={pdf.fileName}
                className="inline-flex w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                Download PDF
              </a>
            ) : (
              !pdfError && <Spinner label="Making your PDF…" />
            )}
            {pdf && <p className="text-xs text-slate-500">Saved as {pdf.fileName}</p>}
          </div>
          {pdfError !== undefined && <ErrorAlert error={pdfError} />}
        </div>

        <section aria-label="PDF preview" className="space-y-2">
          {pdf && (
            <>
              <iframe
                title="PDF preview"
                src={pdf.url}
                className="h-[75vh] w-full rounded-xl border border-slate-200 bg-white shadow-sm"
              />
              <p className="text-xs text-slate-500">
                Some phones cannot show a PDF here. Use Download PDF to open it.
              </p>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
