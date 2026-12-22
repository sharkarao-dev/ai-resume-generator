import { useAuth } from "../auth/auth-context";
import { ButtonLink } from "../components/Button";
import { SampleResume } from "../components/SampleResume";
import { SCORE_PARTS, SCORE_WEIGHTS } from "../jobs/job-score";
import { Route } from "../landing/Route";

export function LandingPage() {
  const { status } = useAuth();
  const loggedIn = status === "user";
  return (
    <>
      <section className="overflow-x-clip bg-scene px-4 pt-6 pb-10 text-center sm:pt-14 sideways:pb-20">
        <h1 className="mx-auto max-w-5xl text-[clamp(2.5rem,6.2vw,5.6rem)] leading-[1.02] font-bold text-brand-600">
          Professional resumes for students and fresh graduates
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-ink lg:text-xl">
          Create your resume with AI-assisted writing, check how well it matches a job description,
          and download it as an ATS-friendly PDF.
        </p>
        <ButtonLink
          to={loggedIn ? "/dashboard" : "/register"}
          className="mt-8 min-h-14 px-8 text-lg"
        >
          {loggedIn ? "Go to your dashboard" : "Create a free account"}
        </ButtonLink>
        {/* On phones the scene below, with its own resume, comes straight after the words. */}
        <div className="relative mx-auto mt-12 hidden max-w-6xl sideways:block">
          <svg
            aria-hidden="true"
            viewBox="0 0 1000 300"
            preserveAspectRatio="none"
            className="absolute inset-x-0 top-0 h-80 w-full overflow-visible"
            fill="none"
            strokeLinecap="round"
          >
            <path
              d="M-200 40C100 40 160 230 420 230S800 60 1200 90"
              stroke="var(--color-road)"
              strokeWidth="46"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d="M-200 40C100 40 160 230 420 230"
              stroke="var(--color-route)"
              strokeWidth="14"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <SampleResume
            size="text-[15px]"
            className="mx-auto w-[25rem] -rotate-3 rounded-3xl shadow-[0_18px_40px_#0c241930]"
          />
        </div>
      </section>
      <Route />
      <section aria-labelledby="score" className="px-4 py-20 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <h2
            id="score"
            className="max-w-2xl text-3xl leading-tight font-bold text-brand-600 lg:text-5xl"
          >
            See where every point of your score comes from
          </h2>
          <ul className="mt-12 grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:flex lg:items-end lg:justify-between">
            {SCORE_PARTS.map(({ key, name, explains }) => (
              <li key={key} className="flex items-center gap-5 lg:block lg:w-60">
                <span className="flex w-28 shrink-0 justify-center lg:w-auto lg:justify-start">
                  <span
                    className="grid place-content-center rounded-full bg-accent font-bold text-on-accent [--s:2.7px] lg:[--s:5.4px]"
                    style={{
                      width: `calc(var(--s) * ${String(SCORE_WEIGHTS[key])} + 1.2rem)`,
                      height: `calc(var(--s) * ${String(SCORE_WEIGHTS[key])} + 1.2rem)`,
                      fontSize: `calc(var(--s) * ${String(SCORE_WEIGHTS[key] * 0.32)} + .5rem)`,
                    }}
                  >
                    {SCORE_WEIGHTS[key]}
                  </span>
                </span>
                <span className="lg:mt-5 lg:block">
                  <b className="block text-xl">{name}</b>
                  <span className="text-slate-700">{explains}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-10 max-w-2xl text-slate-700">
            The score is an estimate to help you improve, not the result of any company&apos;s real
            system. The resume shown here is an example.
          </p>
        </div>
      </section>
      <section className="on-brand mx-4 rounded-[2.5rem] bg-panel px-6 py-16 text-center text-on-panel lg:mx-6 lg:py-24">
        <h2 className="mx-auto max-w-3xl text-4xl leading-[1.05] font-bold lg:text-6xl">
          Start with your education and skills. Save a draft at any time.
        </h2>
        <ButtonLink
          to={loggedIn ? "/resumes/new" : "/register"}
          variant="accent"
          className="mt-9 min-h-14 px-8 text-lg"
        >
          Create your resume
        </ButtonLink>
      </section>
    </>
  );
}
