import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { errorMessage } from "../api/client";
import { pdfApi, resumeApi } from "../api/endpoints";
import type { PdfContent, Resume, ResumeLook } from "../api/types";
import { Button, ButtonLink, DownloadLink } from "../components/Button";
import { Alert, PageLoading, PanelLoading } from "../components/Feedback";
import { PageHeader } from "../components/Page";
import { FormSection } from "../resume/EntryList";
import { TemplatePicker } from "../resume/TemplatePicker";
import { closeSnack, showError } from "../snackbar";

/** A PDF, or that it could not be made, for one choice of content and look. */
type PdfResult = { content: PdfContent } & ResumeLook &
  ({ url: string; fileName: string } | { failed: true });

/** Shows the resume's PDF and offers it for download (FR009, UC006). */
export function ExportPage() {
  const { id = "" } = useParams();
  const [resume, setResume] = useState<Resume>();
  const [loadError, setLoadError] = useState<string>();
  const [content, setContent] = useState<PdfContent>("ai");
  const [result, setResult] = useState<PdfResult>();
  const [attempt, setAttempt] = useState(0);
  // The look being saved. The PDF is made from the saved one.
  const [savingLook, setSavingLook] = useState<ResumeLook>();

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
  const template = resume?.template;
  const color = resume?.color;

  // The PDF is made by the server, so the preview is exactly the file that is downloaded.
  useEffect(() => {
    if (!ready || !template || !color) return;
    const controller = new AbortController();
    let url: string | undefined;
    pdfApi
      .resume(id, content, controller.signal)
      .then(({ blob, fileName }) => {
        url = URL.createObjectURL(blob);
        setResult({ content, template, color, url, fileName });
      })
      .catch((failure: unknown) => {
        if (controller.signal.aborted) return;
        setResult({ content, template, color, failed: true });
        showError(failure);
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, content, template, color, ready, attempt]);

  if (loadError) return <Alert tone="error" title={loadError} />;
  if (!resume) return <PageLoading />;

  if (!ready) {
    return (
      <div className="space-y-4">
        <h1 className="text-3xl font-semibold sm:text-4xl">Export PDF</h1>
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
  // A result for another choice is old: the new one is still being made.
  const current =
    result?.content === content &&
    result.template === template &&
    result.color === color &&
    !savingLook
      ? result
      : undefined;
  const pdf = current && "url" in current ? current : undefined;
  const failed = current !== undefined && !pdf;

  const chooseLook = async (look: ResumeLook) => {
    // One at a time, so the last one chosen is the one saved.
    if (savingLook) return;
    setSavingLook(look);
    closeSnack();
    try {
      const { data } = await resumeApi.saveTemplate(id, look);
      setResume(data.resume);
    } catch (failure) {
      showError(failure);
    } finally {
      setSavingLook(undefined);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Export PDF"
        actions={
          <>
            <ButtonLink to={`/resumes/${id}/edit`} variant="secondary">
              Edit resume
            </ButtonLink>
            <ButtonLink to="/dashboard" variant="ghost">
              Back to dashboard
            </ButtonLink>
          </>
        }
      >
        <p>
          {resume.title}. Every template keeps your sections in one column of real text, which
          applicant tracking systems can read.
        </p>
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
        <div className="space-y-6">
          <FormSection title="Template" description="Saved with your resume.">
            <TemplatePicker
              value={savingLook ?? resume}
              onChange={(look) => void chooseLook(look)}
            />
          </FormSection>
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
                  <label
                    key={value}
                    className="flex cursor-pointer gap-3 rounded-2xl p-3 has-checked:bg-brand-50"
                  >
                    <input
                      type="radio"
                      name="content"
                      className="mt-0.5 size-5 shrink-0 accent-brand-600"
                      checked={content === value}
                      onChange={() => {
                        setContent(value);
                      }}
                    />
                    <span>
                      <span className="font-semibold text-ink">{label}</span>
                      <span className="block text-slate-600">{hint}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
            ) : (
              <p className="text-sm text-slate-600">
                Your profile as you wrote it. To use AI-written content, save some on the{" "}
                <Link to={`/resumes/${id}/ai`} className="font-semibold text-brand-700 underline">
                  Write with AI
                </Link>{" "}
                page first.
              </p>
            )}
          </FormSection>

          <div className="space-y-2">
            {pdf ? (
              <DownloadLink href={pdf.url} download={pdf.fileName} className="w-full">
                Download PDF
              </DownloadLink>
            ) : (
              <Button
                className="w-full"
                busy={!failed}
                onClick={() => {
                  closeSnack();
                  setResult(undefined);
                  setAttempt(attempt + 1);
                }}
              >
                {failed ? "Try again" : "Making your PDF…"}
              </Button>
            )}
            {pdf && <p className="text-sm text-slate-600">Saved as {pdf.fileName}</p>}
          </div>
        </div>

        <section aria-label="PDF preview" className="space-y-2">
          {!current && <PanelLoading className="h-[75vh]" />}
          {pdf && (
            <>
              <iframe
                title="PDF preview"
                src={pdf.url}
                className="h-[75vh] w-full rounded-3xl bg-white"
              />
              <p className="text-sm text-slate-600">
                Some phones cannot show a PDF here. Use Download PDF to open it.
              </p>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
