import type { JobAnalysis, ScoreBreakdown, ScoreFeedback } from "../api/types";
import { SCORE_PARTS, SCORE_WEIGHTS, scoreBand } from "./job-score";

const bandStyles = {
  good: "bg-emerald-100 text-emerald-800",
  fair: "bg-amber-100 text-amber-900",
  low: "bg-red-100 text-red-800",
};

/** A small score label for lists. */
export function ScoreBadge({ score }: { score: number | null }) {
  if (score === null) {
    return (
      <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
        Not matched
      </span>
    );
  }
  const band = scoreBand(score);
  return (
    <span
      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${bandStyles[band.tone]}`}
    >
      {score}/100 · {band.label}
    </span>
  );
}

function Breakdown({ breakdown }: { breakdown: ScoreBreakdown }) {
  return (
    <dl className="space-y-3">
      {SCORE_PARTS.map(({ key, name, explains }) => {
        const points = breakdown[key];
        const max = SCORE_WEIGHTS[key];
        return (
          <div key={key}>
            <div className="flex justify-between gap-2 text-sm">
              <dt className="font-medium text-slate-800">{name}</dt>
              <dd className="text-slate-700">
                {points}/{max}
              </dd>
            </div>
            <div
              className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100"
              role="meter"
              aria-label={name}
              aria-valuemin={0}
              aria-valuemax={max}
              aria-valuenow={points}
            >
              <div
                className="h-full rounded-full bg-indigo-500"
                style={{ width: `${String(Math.round((points / max) * 100))}%` }}
              />
            </div>
            <p className="mt-0.5 text-xs text-slate-500">{explains}</p>
          </div>
        );
      })}
    </dl>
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
    matched: "bg-emerald-50 text-emerald-800 ring-emerald-200",
    missing: "bg-amber-50 text-amber-900 ring-amber-200",
    neutral: "bg-slate-50 text-slate-800 ring-slate-200",
  }[tone];
  return (
    <div>
      <h3 className="text-sm font-medium text-slate-800">
        {title} ({keywords.length})
      </h3>
      {keywords.length === 0 ? (
        <p className="mt-1 text-sm text-slate-500">{empty}</p>
      ) : (
        <ul className="mt-2 flex flex-wrap gap-2" aria-label={title}>
          {keywords.map((keyword) => (
            <li key={keyword} className={`rounded-full px-3 py-1 text-sm ring-1 ${style}`}>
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
        <h3 className="text-sm font-medium text-slate-800">To improve</h3>
        {improve.length === 0 ? (
          <p className="mt-1 text-sm text-slate-500">Nothing to improve was found.</p>
        ) : (
          <ul
            className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700"
            aria-label="To improve"
          >
            {improve.map((item) => (
              <li key={item.message}>{item.message}</li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <h3 className="text-sm font-medium text-slate-800">Already good</h3>
        {good.length === 0 ? (
          <p className="mt-1 text-sm text-slate-500">Nothing yet.</p>
        ) : (
          <ul
            className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700"
            aria-label="Already good"
          >
            {good.map((item) => (
              <li key={item.message}>{item.message}</li>
            ))}
          </ul>
        )}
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
  const band = scoreBand(analysis.atsScore);
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-5">
        <div
          className={`flex size-24 shrink-0 flex-col items-center justify-center rounded-full ${bandStyles[band.tone]}`}
        >
          <span
            className="text-3xl font-semibold"
            aria-label={`Score ${String(analysis.atsScore)} out of 100`}
          >
            {analysis.atsScore}
          </span>
          <span className="text-xs" aria-hidden="true">
            out of 100
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-slate-900">{band.label}</p>
          <p className="text-sm text-slate-600">For {resumeTitle}</p>
          <p className="mt-1 text-xs text-slate-500">
            An estimate to help you improve, not the result of any company&apos;s real system.
          </p>
        </div>
      </div>
      <Breakdown breakdown={analysis.scoreBreakdown} />
      <div className="space-y-4">
        <KeywordList
          title="Matched keywords"
          keywords={analysis.matchedKeywords}
          tone="matched"
          empty="None of the job's keywords were found in this resume."
        />
        <KeywordList
          title="Missing keywords"
          keywords={analysis.missingKeywords}
          tone="missing"
          empty="Every keyword the job asks for is in this resume."
        />
      </div>
      <FeedbackList feedback={analysis.feedback} />
    </div>
  );
}
