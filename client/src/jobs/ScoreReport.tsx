import type { JobAnalysis, ScoreBreakdown, ScoreFeedback } from "../api/types";
import { SCORE_PARTS, SCORE_WEIGHTS, scoreBand } from "./job-score";

/** The score in a list, with what it means in words. */
export function ScoreBadge({ score }: { score: number | null }) {
  if (score === null) {
    return (
      <span className="flex h-16 w-32 shrink-0 items-center justify-center rounded-2xl bg-ground px-2 text-center text-sm font-semibold text-slate-600">
        Not matched
      </span>
    );
  }
  return (
    <span className="flex h-16 w-32 shrink-0 flex-col whitespace-nowrap justify-center rounded-2xl bg-accent px-3 text-on-accent">
      <span className="text-2xl leading-none font-bold">
        {score}
        <span className="text-sm font-semibold">/100</span>
      </span>
      <span className="sr-only"> · </span>
      <span className="mt-1 text-sm font-semibold">{scoreBand(score).label}</span>
    </span>
  );
}

export function KeywordList({
  title,
  keywords,
  tone,
  empty,
}: {
  title: string;
  keywords: string[];
  tone: "matched" | "missing" | "neutral";
  empty: string;
}) {
  const style = {
    matched: "bg-brand-100 text-brand-800",
    missing: "bg-missing-soft text-missing",
    neutral: "bg-ground text-ink",
  }[tone];
  return (
    <div>
      <h3 className="font-semibold text-ink">
        {title} ({keywords.length})
      </h3>
      {keywords.length === 0 ? (
        <p className="mt-1 text-slate-600">{empty}</p>
      ) : (
        <ul className="mt-2 flex flex-wrap gap-2" aria-label={title}>
          {keywords.map((keyword) => (
            <li key={keyword} className={`rounded-full px-3.5 py-1 font-medium ${style}`}>
              {keyword}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function FeedbackList({ feedback }: { feedback: ScoreFeedback[] }) {
  const improve = feedback.filter((item) => item.status === "improve");
  const good = feedback.filter((item) => item.status === "good");
  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-semibold text-ink">To improve</h3>
        {improve.length === 0 ? (
          <p className="mt-1 text-slate-600">Nothing to improve was found.</p>
        ) : (
          <ul className="mt-2 list-disc space-y-1.5 pl-5" aria-label="To improve">
            {improve.map((item) => (
              <li key={item.message}>{item.message}</li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <h3 className="font-semibold text-ink">Already good</h3>
        {good.length === 0 ? (
          <p className="mt-1 text-slate-600">Nothing yet.</p>
        ) : (
          <ul className="mt-2 list-disc space-y-1.5 pl-5" aria-label="Already good">
            {good.map((item) => (
              <li key={item.message}>{item.message}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

const panel = "rounded-3xl bg-white p-5 sm:p-7";

/** The score, and each SDD 7.2 factor as a stop on the route. */
function ScoreHero({
  score,
  breakdown,
  resumeTitle,
}: {
  score: number;
  breakdown: ScoreBreakdown;
  resumeTitle: string;
}) {
  const band = scoreBand(score).label;
  const label = `Score ${String(score)} out of 100`;
  const note =
    "Out of 100. An estimate to help you improve, not the result of any company's real system.";
  return (
    <div className="rounded-4xl bg-result p-5 sm:p-8 lg:p-10">
      <div className="flex flex-wrap items-center gap-6">
        <p
          role="img"
          aria-label={label}
          className="grid size-36 shrink-0 place-content-center rounded-full bg-route text-7xl font-bold text-on-accent lg:size-44 lg:text-8xl"
        >
          {score}
        </p>
        <div className="min-w-0 flex-1 basis-60">
          <p className="text-3xl font-bold text-brand-600 lg:text-4xl">{band}</p>
          <p className="mt-1 text-lg">For {resumeTitle}</p>
          <p className="mt-1 max-w-md">{note}</p>
        </div>
      </div>
      <div className="relative mt-8 grid gap-5 lg:grid-cols-4 lg:gap-4">
        <div
          aria-hidden="true"
          className="absolute top-3 bottom-8 left-[1.55rem] w-3 rounded-full bg-road lg:inset-x-4 lg:top-[1.55rem] lg:bottom-auto lg:h-3 lg:w-auto"
        />
        {SCORE_PARTS.map(({ key, name, explains }) => {
          const share = (breakdown[key] / SCORE_WEIGHTS[key]) * 100;
          return (
            <div key={key} className="relative flex items-center gap-4 lg:block">
              <div
                role="meter"
                aria-label={name}
                aria-valuenow={breakdown[key]}
                aria-valuemin={0}
                aria-valuemax={SCORE_WEIGHTS[key]}
                className="grid size-16 shrink-0 place-content-center rounded-full"
                style={{
                  background: `conic-gradient(var(--color-stop) ${String(share)}%, var(--color-ring) 0)`,
                }}
              >
                <span className="size-9 rounded-full bg-result" />
              </div>
              <div className="lg:mt-3">
                <p className="font-bold">{name}</p>
                <p>
                  <b className="text-2xl text-brand-600">{breakdown[key]}</b> of{" "}
                  {SCORE_WEIGHTS[key]}
                  <span className="block text-sm">{explains}</span>
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** The match result (FR007): score, breakdown, keywords and section feedback. */
export function ScoreReport({
  analysis,
  resumeTitle,
}: {
  analysis: JobAnalysis & { atsScore: number; scoreBreakdown: ScoreBreakdown };
  resumeTitle: string;
}) {
  return (
    <section aria-label="Match result" className="space-y-4">
      <ScoreHero
        score={analysis.atsScore}
        breakdown={analysis.scoreBreakdown}
        resumeTitle={resumeTitle}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className={`${panel} space-y-6`}>
          <KeywordList
            title="Missing keywords"
            keywords={analysis.missingKeywords}
            tone="missing"
            empty="Every keyword the job asks for is in this resume."
          />
          <KeywordList
            title="Matched keywords"
            keywords={analysis.matchedKeywords}
            tone="matched"
            empty="None of the job's keywords were found in this resume."
          />
        </div>
        <div className={panel}>
          <FeedbackList feedback={analysis.feedback} />
        </div>
      </div>
    </section>
  );
}
