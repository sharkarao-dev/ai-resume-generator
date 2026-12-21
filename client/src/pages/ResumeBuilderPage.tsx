import { useEffect, useRef, useState } from "react";
import { useBlocker, useLocation, useNavigate, useParams } from "react-router";
import { errorMessage } from "../api/client";
import { resumeApi } from "../api/endpoints";
import {
  PROFICIENCIES,
  type Certification,
  type Education,
  type Experience,
  type Language,
  type Link,
  type Project,
  type ResumeInput,
  type SavedAiContent,
} from "../api/types";
import { Button, ButtonLink } from "../components/Button";
import { Alert, ErrorAlert, PageLoading } from "../components/Feedback";
import { SelectField, TagInput, TextArea, TextField } from "../components/Fields";
import { EntryList, FormSection } from "../resume/EntryList";
import { checkCompleteness, emptyResume, LIMITS, toInput, toPayload } from "../resume/resume-form";
import { ResumePreview } from "../resume/ResumePreview";

const DESCRIPTION_HINT = "One point per line. Start lines with - to make a bulleted list.";

function Checklist({ form }: { form: ResumeInput }) {
  const { isComplete, missing } = checkCompleteness(form);
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm shadow-sm">
      <p className="font-medium text-slate-900">
        {isComplete ? "Ready for AI writing and PDF export" : "Needed before AI writing and export"}
      </p>
      {isComplete ? (
        <p className="mt-1 text-slate-600">Your resume has everything required.</p>
      ) : (
        <ul className="mt-2 space-y-1 text-slate-700">
          {missing.map((item) => (
            <li key={item} className="flex items-center gap-2">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-amber-500" />
              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PersonalInfoSection({
  form,
  setForm,
}: {
  form: ResumeInput;
  setForm: (form: ResumeInput) => void;
}) {
  const info = form.personalInfo;
  const set = (changes: Partial<ResumeInput["personalInfo"]>) => {
    setForm({ ...form, personalInfo: { ...info, ...changes } });
  };
  return (
    <FormSection
      title="Personal information"
      description="Your name and email are required. Contact details are never sent to the AI service."
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Full name"
          required
          maxLength={LIMITS.fullName}
          autoComplete="name"
          value={info.fullName ?? ""}
          onChange={(event) => {
            set({ fullName: event.target.value });
          }}
        />
        <TextField
          label="Headline"
          placeholder="Final-year BSIT student"
          maxLength={LIMITS.shortText}
          value={info.headline ?? ""}
          onChange={(event) => {
            set({ headline: event.target.value });
          }}
        />
        <TextField
          label="Email"
          type="email"
          required
          autoComplete="email"
          value={info.email ?? ""}
          onChange={(event) => {
            set({ email: event.target.value });
          }}
        />
        <TextField
          label="Phone"
          type="tel"
          autoComplete="tel"
          maxLength={LIMITS.phone}
          value={info.phone ?? ""}
          onChange={(event) => {
            set({ phone: event.target.value });
          }}
        />
        <TextField
          label="Location"
          placeholder="Bahawalpur, Pakistan"
          maxLength={LIMITS.shortText}
          className="sm:col-span-2"
          value={info.location ?? ""}
          onChange={(event) => {
            set({ location: event.target.value });
          }}
        />
        <TextArea
          label="Summary"
          hint="A few sentences about you. AI writing can improve it later."
          maxLength={LIMITS.summary}
          className="sm:col-span-2"
          value={info.summary ?? ""}
          onChange={(event) => {
            set({ summary: event.target.value });
          }}
        />
      </div>
      <EntryList<Link>
        title="Links"
        description="Such as LinkedIn, GitHub or a portfolio. Addresses must start with http:// or https://."
        noun="link"
        items={info.links ?? []}
        max={LIMITS.links}
        create={() => ({ label: "", url: "" })}
        onChange={(links) => {
          set({ links });
        }}
      >
        {(link, update) => (
          <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
            <TextField
              label="Label"
              placeholder="GitHub"
              maxLength={LIMITS.linkLabel}
              value={link.label}
              onChange={(event) => {
                update({ ...link, label: event.target.value });
              }}
            />
            <TextField
              label="Address"
              type="url"
              placeholder="https://github.com/your-name"
              maxLength={LIMITS.url}
              value={link.url}
              onChange={(event) => {
                update({ ...link, url: event.target.value });
              }}
            />
          </div>
        )}
      </EntryList>
    </FormSection>
  );
}

function EducationFields({ item, update }: { item: Education; update: (item: Education) => void }) {
  const set = (changes: Partial<Education>) => {
    update({ ...item, ...changes });
  };
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <TextField
        label="Institution"
        required
        maxLength={LIMITS.shortText}
        value={item.institution}
        onChange={(event) => {
          set({ institution: event.target.value });
        }}
      />
      <TextField
        label="Degree"
        required
        placeholder="BS"
        maxLength={LIMITS.shortText}
        value={item.degree}
        onChange={(event) => {
          set({ degree: event.target.value });
        }}
      />
      <TextField
        label="Field of study"
        placeholder="Information Technology"
        maxLength={LIMITS.shortText}
        value={item.fieldOfStudy ?? ""}
        onChange={(event) => {
          set({ fieldOfStudy: event.target.value });
        }}
      />
      <TextField
        label="Grade"
        placeholder="CGPA 3.6"
        maxLength={LIMITS.grade}
        value={item.grade ?? ""}
        onChange={(event) => {
          set({ grade: event.target.value });
        }}
      />
      <TextField
        label="Start"
        type="month"
        value={item.startDate ?? ""}
        onChange={(event) => {
          set({ startDate: event.target.value });
        }}
      />
      <TextField
        label="End (or expected)"
        type="month"
        value={item.endDate ?? ""}
        onChange={(event) => {
          set({ endDate: event.target.value });
        }}
      />
      <TextArea
        label="Details"
        hint={DESCRIPTION_HINT}
        maxLength={LIMITS.description}
        className="sm:col-span-2"
        value={item.description ?? ""}
        onChange={(event) => {
          set({ description: event.target.value });
        }}
      />
    </div>
  );
}

function ExperienceFields({
  item,
  update,
}: {
  item: Experience;
  update: (item: Experience) => void;
}) {
  const set = (changes: Partial<Experience>) => {
    update({ ...item, ...changes });
  };
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <TextField
        label="Job title"
        required
        maxLength={LIMITS.shortText}
        value={item.jobTitle}
        onChange={(event) => {
          set({ jobTitle: event.target.value });
        }}
      />
      <TextField
        label="Company"
        required
        maxLength={LIMITS.shortText}
        value={item.company}
        onChange={(event) => {
          set({ company: event.target.value });
        }}
      />
      <TextField
        label="Location"
        maxLength={LIMITS.shortText}
        className="sm:col-span-2"
        value={item.location ?? ""}
        onChange={(event) => {
          set({ location: event.target.value });
        }}
      />
      <TextField
        label="Start"
        type="month"
        value={item.startDate ?? ""}
        onChange={(event) => {
          set({ startDate: event.target.value });
        }}
      />
      <TextField
        label="End"
        type="month"
        disabled={item.current}
        value={item.current ? "" : (item.endDate ?? "")}
        onChange={(event) => {
          set({ endDate: event.target.value });
        }}
      />
      <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
        <input
          type="checkbox"
          className="size-4 rounded border-slate-300 text-indigo-600"
          checked={item.current ?? false}
          onChange={(event) => {
            set({ current: event.target.checked });
          }}
        />
        I currently work here
      </label>
      <TextArea
        label="What you did"
        hint={DESCRIPTION_HINT}
        maxLength={LIMITS.description}
        className="sm:col-span-2"
        value={item.description ?? ""}
        onChange={(event) => {
          set({ description: event.target.value });
        }}
      />
    </div>
  );
}

function ProjectFields({ item, update }: { item: Project; update: (item: Project) => void }) {
  const set = (changes: Partial<Project>) => {
    update({ ...item, ...changes });
  };
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <TextField
        label="Project name"
        required
        maxLength={LIMITS.shortText}
        value={item.name}
        onChange={(event) => {
          set({ name: event.target.value });
        }}
      />
      <TextField
        label="Your role"
        maxLength={LIMITS.shortText}
        value={item.role ?? ""}
        onChange={(event) => {
          set({ role: event.target.value });
        }}
      />
      <TextField
        label="Link"
        type="url"
        placeholder="https://"
        maxLength={LIMITS.url}
        className="sm:col-span-2"
        value={item.link ?? ""}
        onChange={(event) => {
          set({ link: event.target.value });
        }}
      />
      <div className="sm:col-span-2">
        <TagInput
          label="Technologies"
          values={item.technologies ?? []}
          maxItems={LIMITS.technologies}
          maxLength={LIMITS.technology}
          onChange={(technologies) => {
            set({ technologies });
          }}
        />
      </div>
      <TextArea
        label="What it does and what you built"
        hint={DESCRIPTION_HINT}
        maxLength={LIMITS.description}
        className="sm:col-span-2"
        value={item.description ?? ""}
        onChange={(event) => {
          set({ description: event.target.value });
        }}
      />
    </div>
  );
}

function CertificationFields({
  item,
  update,
}: {
  item: Certification;
  update: (item: Certification) => void;
}) {
  const set = (changes: Partial<Certification>) => {
    update({ ...item, ...changes });
  };
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <TextField
        label="Name"
        required
        maxLength={LIMITS.shortText}
        value={item.name}
        onChange={(event) => {
          set({ name: event.target.value });
        }}
      />
      <TextField
        label="Issuer"
        maxLength={LIMITS.shortText}
        value={item.issuer ?? ""}
        onChange={(event) => {
          set({ issuer: event.target.value });
        }}
      />
      <TextField
        label="Date"
        type="month"
        value={item.date ?? ""}
        onChange={(event) => {
          set({ date: event.target.value });
        }}
      />
      <TextField
        label="Link"
        type="url"
        placeholder="https://"
        maxLength={LIMITS.url}
        value={item.link ?? ""}
        onChange={(event) => {
          set({ link: event.target.value });
        }}
      />
    </div>
  );
}

function LanguageFields({ item, update }: { item: Language; update: (item: Language) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <TextField
        label="Language"
        required
        maxLength={LIMITS.language}
        value={item.name}
        onChange={(event) => {
          update({ ...item, name: event.target.value });
        }}
      />
      <SelectField
        label="Level"
        value={item.proficiency ?? ""}
        options={[
          { value: "", label: "Not stated" },
          ...PROFICIENCIES.map((level) => ({
            value: level,
            label: level.charAt(0).toUpperCase() + level.slice(1),
          })),
        ]}
        onChange={(event) => {
          const level = PROFICIENCIES.find((option) => option === event.target.value);
          update({ ...item, proficiency: level });
        }}
      />
    </div>
  );
}

/** Asks before leaving the page with unsaved changes. */
function LeaveGuard({ when }: { when: () => boolean }) {
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    return when() && currentLocation.pathname !== nextLocation.pathname;
  });
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (when()) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
    };
  }, [when]);
  if (blocker.state !== "blocked") return null;
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="leave-title"
      className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/40 p-4"
    >
      <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
        <h2 id="leave-title" className="font-semibold text-slate-900">
          Leave without saving?
        </h2>
        <p className="mt-2 text-sm text-slate-600">Your changes to this resume will be lost.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button
            variant="secondary"
            autoFocus
            onClick={() => {
              blocker.reset();
            }}
          >
            Stay
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              blocker.proceed();
            }}
          >
            Leave
          </Button>
        </div>
      </div>
    </div>
  );
}

export function ResumeBuilderPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState<ResumeInput | undefined>(id ? undefined : emptyResume());
  const [loadError, setLoadError] = useState<string>();
  const [saveError, setSaveError] = useState<unknown>();
  const location = useLocation();
  const [notice, setNotice] = useState<string | undefined>(
    (location.state as { notice?: string } | null)?.notice,
  );
  const [saving, setSaving] = useState(false);
  // Saved AI content, shown in the preview as the PDF will show it.
  const [ai, setAi] = useState<SavedAiContent | null>(null);
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  // What was last saved, to tell whether there are changes to lose.
  const saved = useRef(id ? "" : JSON.stringify(emptyResume()));
  const current = useRef(form);
  useEffect(() => {
    current.current = form;
  });
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    resumeApi
      .get(id, controller.signal)
      .then(({ data }) => {
        const input = toInput(data.resume);
        saved.current = JSON.stringify(input);
        setForm(input);
        setAi(data.resume.aiGeneratedContent);
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setLoadError(errorMessage(failure));
      });
    return () => {
      controller.abort();
    };
  }, [id]);

  const [hasChanges] = useState(() => () => JSON.stringify(current.current) !== saved.current);

  if (loadError) {
    return (
      <div className="space-y-4">
        <Alert tone="error" title={loadError} />
        <ButtonLink to="/dashboard" variant="secondary">
          Back to the dashboard
        </ButtonLink>
      </div>
    );
  }
  if (!form) return <PageLoading />;

  const save = async () => {
    setSaving(true);
    setSaveError(undefined);
    setNotice(undefined);
    try {
      const payload = toPayload(form);
      const { data } = id ? await resumeApi.update(id, payload) : await resumeApi.create(payload);
      const input = toInput(data.resume);
      saved.current = JSON.stringify(input);
      current.current = input;
      setForm(input);
      setAi(data.resume.aiGeneratedContent);
      setNotice("Resume saved.");
      if (!id) {
        void navigate(`/resumes/${data.resume.id}/edit`, {
          replace: true,
          state: { notice: "Resume saved." },
        });
      }
    } catch (failure) {
      setSaveError(failure);
      top.current?.scrollIntoView({ behavior: "smooth" });
    } finally {
      setSaving(false);
    }
  };

  const completeness = checkCompleteness(form);

  return (
    <div className="space-y-6" ref={top}>
      <LeaveGuard when={hasChanges} />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            {id ? "Edit resume" : "New resume"}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Fields marked * are required. You can save a draft at any time.
          </p>
        </div>
        <div className="flex gap-2 lg:hidden" role="tablist" aria-label="View">
          {(["edit", "preview"] as const).map((view) => (
            <button
              key={view}
              type="button"
              role="tab"
              aria-selected={tab === view}
              onClick={() => {
                setTab(view);
              }}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                tab === view
                  ? "bg-indigo-600 text-white"
                  : "bg-white text-slate-700 ring-1 ring-slate-300"
              }`}
            >
              {view === "edit" ? "Edit" : "Preview"}
            </button>
          ))}
        </div>
      </div>

      {saveError !== undefined && <ErrorAlert error={saveError} />}
      {notice && <Alert tone="success" title={notice} />}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
        <form
          className={`space-y-6 ${tab === "edit" ? "" : "hidden lg:block"}`}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <FormSection title="Resume name" description="Only you see this, to tell resumes apart.">
            <TextField
              label="Name"
              required
              maxLength={LIMITS.title}
              value={form.title}
              onChange={(event) => {
                setForm({ ...form, title: event.target.value });
              }}
            />
          </FormSection>
          <PersonalInfoSection form={form} setForm={setForm} />
          <EntryList<Education>
            title="Education"
            description="At least one entry is required."
            noun="education entry"
            items={form.education}
            max={LIMITS.entries}
            create={() => ({ institution: "", degree: "" })}
            onChange={(education) => {
              setForm({ ...form, education });
            }}
          >
            {(item, update) => <EducationFields item={item} update={update} />}
          </EntryList>
          <EntryList<Experience>
            title="Experience"
            description="Jobs, internships and volunteer work."
            noun="job"
            items={form.experience}
            max={LIMITS.entries}
            create={() => ({ jobTitle: "", company: "", current: false })}
            onChange={(experience) => {
              setForm({ ...form, experience });
            }}
          >
            {(item, update) => <ExperienceFields item={item} update={update} />}
          </EntryList>
          <EntryList<Project>
            title="Projects"
            description="University, personal or open-source projects."
            noun="project"
            items={form.projects}
            max={LIMITS.entries}
            create={() => ({ name: "", technologies: [] })}
            onChange={(projects) => {
              setForm({ ...form, projects });
            }}
          >
            {(item, update) => <ProjectFields item={item} update={update} />}
          </EntryList>
          <FormSection
            title="Skills"
            description="At least one is required. AI writing only uses skills listed here."
          >
            <TagInput
              label="Skills"
              hint={`Up to ${String(LIMITS.skills)}. Separate several with commas.`}
              values={form.skills}
              maxItems={LIMITS.skills}
              maxLength={LIMITS.skill}
              onChange={(skills) => {
                setForm({ ...form, skills });
              }}
            />
          </FormSection>
          <EntryList<Certification>
            title="Certifications"
            noun="certification"
            items={form.certifications}
            max={LIMITS.entries}
            create={() => ({ name: "" })}
            onChange={(certifications) => {
              setForm({ ...form, certifications });
            }}
          >
            {(item, update) => <CertificationFields item={item} update={update} />}
          </EntryList>
          <EntryList<Language>
            title="Languages"
            noun="language"
            items={form.languages}
            max={LIMITS.entries}
            create={() => ({ name: "" })}
            onChange={(languages) => {
              setForm({ ...form, languages });
            }}
          >
            {(item, update) => <LanguageFields item={item} update={update} />}
          </EntryList>

          <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save resume"}
            </Button>
            {id && completeness.isComplete && (
              <ButtonLink to={`/resumes/${id}/ai`} variant="secondary">
                Write with AI
              </ButtonLink>
            )}
            <ButtonLink to="/dashboard" variant="ghost" className="ml-auto hidden sm:inline-flex">
              Back to dashboard
            </ButtonLink>
          </div>
        </form>

        <aside className={`space-y-4 ${tab === "preview" ? "" : "hidden lg:block"}`}>
          <div className="space-y-4 lg:sticky lg:top-6">
            <Checklist form={form} />
            <ResumePreview resume={form} ai={ai} />
            {ai && (
              <p className="text-xs text-slate-500">
                The preview uses the AI content you saved, as the PDF will. Change it on the Write
                with AI page.
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
