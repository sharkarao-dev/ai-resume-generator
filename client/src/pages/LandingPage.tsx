import { ButtonLink } from "../components/Button";
import { useAuth } from "../auth/auth-context";

const features = [
  {
    title: "Build a structured resume",
    text: "Enter your education, experience, projects and skills once, in simple forms.",
  },
  {
    title: "Write it with AI",
    text: "Get a professional summary and bullet points based only on what you entered, then edit them.",
  },
  {
    title: "Match it to a job",
    text: "Paste a job description to see your ATS-style score, missing keywords and tailoring tips.",
  },
  {
    title: "Download an ATS-friendly PDF",
    text: "A clean, single-column layout that applicant tracking systems can read.",
  },
];

export function LandingPage() {
  const { status } = useAuth();
  return (
    <div className="space-y-16 py-6">
      <section className="mx-auto max-w-3xl text-center">
        <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
          Professional resumes for students and fresh graduates
        </h1>
        <p className="mt-5 text-lg text-slate-600">
          Create your resume with AI-assisted writing, check how well it matches a job description,
          and download it as an ATS-friendly PDF.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {status === "user" ? (
            <ButtonLink to="/dashboard">Go to your dashboard</ButtonLink>
          ) : (
            <>
              <ButtonLink to="/register">Create a free account</ButtonLink>
              <ButtonLink to="/login" variant="secondary">
                Log in
              </ButtonLink>
            </>
          )}
        </div>
      </section>
      <section aria-labelledby="features" className="mx-auto max-w-5xl">
        <h2 id="features" className="sr-only">
          Features
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature, index) => (
            <li key={feature.title} className="rounded-xl border border-slate-200 bg-white p-5">
              <span className="flex size-8 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-800">
                {index + 1}
              </span>
              <h3 className="mt-3 font-semibold text-slate-900">{feature.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{feature.text}</p>
            </li>
          ))}
        </ul>
      </section>
      <p className="mx-auto max-w-2xl text-center text-xs text-slate-500">
        Your phone number and email address are never sent to the AI service. The ATS score is an
        estimate to help you improve, not the result of any company&apos;s real system.
      </p>
    </div>
  );
}
