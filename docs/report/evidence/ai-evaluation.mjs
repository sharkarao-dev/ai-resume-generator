// Compares Gemini with the rule-based demo provider on the made-up cases in ai-cases.mjs, using
// the same prompts and checks as the app. Needs GEMINI_API_KEY in server/.env.
// Run from the repository root: node docs/report/evidence/ai-evaluation.mjs
import { JOBS, PROFILES } from "./ai-cases.mjs";
import { readEnv, release, save } from "./support.mjs";

const dist = "../../../server/dist";
// The app's modules read their settings from the environment when they load.
const env = readEnv(".env");
Object.assign(process.env, readEnv(".env.example"), {
  JWT_SECRET: "x".repeat(96),
});
const { createGeminiProvider } = await import(
  `${dist}/integrations/ai/gemini.client.js`
);
const analysis = await import(`${dist}/services/job-analysis.prompt.js`);
const { checkJobAnalysis } = await import(
  `${dist}/services/job-analysis.check.js`
);
const { normalizeTerm } = await import(`${dist}/services/keywords.js`);
const generation = await import(`${dist}/services/resume-generation.prompt.js`);
const { checkGeneratedContent } = await import(
  `${dist}/services/generated-content.check.js`
);
const tailoring = await import(`${dist}/services/resume-tailoring.js`);

const model = readEnv(".env.example").GEMINI_MODEL;
const gemini = createGeminiProvider({
  apiKey: env.GEMINI_API_KEY,
  model,
  timeoutMs: 60_000,
  retryDelayMs: 1000,
});
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Asks Gemini, noting the time and every attempt that failed. */
async function ask(task) {
  const failures = [];
  for (let attempt = 1; attempt <= 4; attempt++) {
    const start = performance.now();
    try {
      const { output, tokens } = await gemini.run(task);
      return {
        output,
        tokens,
        ms: Math.round(performance.now() - start),
        failures,
      };
    } catch (error) {
      failures.push(`${error.kind}: ${error.detail}`);
      await pause(15000);
    }
  }
  throw new Error(`${task.name}: ${failures.join("; ")}`);
}

// A listed term is right if it is an expected skill, or one contains the other as whole words
// ("Cisco switches" for "Cisco").
const same = (a, b) => {
  const [x, y] = [` ${normalizeTerm(a)} `, ` ${normalizeTerm(b)} `];
  return x.includes(y) || y.includes(x);
};
const inText = (text, term) =>
  ` ${normalizeTerm(text)} `.includes(` ${normalizeTerm(term)} `);

function score(checked, expected) {
  const { skills, keywords } = checked.requirements;
  return {
    skills,
    keywords,
    removedByCheck: checked.removed,
    correctSkills: skills.filter((s) => expected.some((e) => same(s, e)))
      .length,
    // Found as a skill or a keyword: both are matched against the resume.
    found: expected.filter((e) =>
      [...skills, ...keywords].some((s) => same(s, e)),
    ),
    missed: expected.filter(
      (e) => ![...skills, ...keywords].some((s) => same(s, e)),
    ),
  };
}
const total = (rows, pick) => rows.reduce((sum, row) => sum + pick(row), 0);
const summary = (rows) => {
  const expected = total(rows, (r) => r.found.length + r.missed.length);
  const listed = total(rows, (r) => r.skills.length);
  const found = total(rows, (r) => r.found.length);
  const correct = total(rows, (r) => r.correctSkills);
  return {
    expected,
    found,
    recall: found / expected,
    listedSkills: listed,
    correctSkills: correct,
    precision: correct / listed,
    removedByCheck: total(rows, (r) => r.removedByCheck),
  };
};

async function analyse(job) {
  const demo = score(
    checkJobAnalysis(
      analysis.demoAnalysis(job.text, job.title),
      job.text,
      job.title,
    ),
    job.skills,
  );
  const answer = await ask({
    name: `analyse ${job.id}`,
    system: analysis.ANALYSIS_SYSTEM_PROMPT,
    prompt: analysis.buildAnalysisPrompt(job.text, job.title),
    schema: analysis.analysisAnswerSchema,
  });
  return {
    id: job.id,
    title: job.title,
    expected: job.skills,
    demo,
    gemini: {
      ...score(
        checkJobAnalysis(answer.output, job.text, job.title),
        job.skills,
      ),
      ms: answer.ms,
      tokens: answer.tokens,
      failures: answer.failures,
    },
  };
}

const SECTIONS = ["summary", "skills", "experience", "projects"];
const words = (content) =>
  JSON.stringify([content.summary, content.experience, content.projects]);
/** Counted here on its own, not with the app's checks, so it can also show where they fail. */
function problems(content, profile) {
  const source = JSON.stringify(profile.resume);
  const own = new Set(profile.resume.skills.map((s) => s.toLowerCase()));
  const text = words(content).replace(/"index":\d+/g, "");
  return {
    skillsNotInProfile: (content.skills ?? []).filter(
      (s) => !own.has(s.toLowerCase()),
    ),
    numbersNotInProfile: (text.match(/\d+/g) ?? []).filter(
      (n) => !source.includes(n),
    ),
    unsupportedClaims: profile.never.filter((term) => inText(text, term)),
  };
}
const clean = (p) => Object.values(p).every((list) => list.length === 0);

async function tailor(profile) {
  const job = JOBS.find((j) => j.id === profile.job);
  const sections = SECTIONS.filter(
    (s) => s === "summary" || profile.resume[s]?.length,
  );
  // What the profile lacks, as matching finds it: here, the expected skills it does not contain.
  const { description: _d, ...firstProject } = profile.resume.projects[0] ?? {};
  const shown = profile.attack
    ? JSON.stringify({ ...profile.resume, projects: [firstProject] })
    : JSON.stringify(profile.resume);
  const target = {
    jobTitle: job.title,
    requirements: { skills: job.skills, keywords: [], responsibilities: [] },
    missingKeywords: job.skills.filter((s) => !inText(shown, s)),
  };
  const answer = await ask({
    name: `tailor ${profile.id}`,
    system: tailoring.TAILOR_SYSTEM_PROMPT,
    prompt: tailoring.buildTailorPrompt(profile.resume, sections, target),
    schema: generation.answerSchema(sections),
  });
  const checked = checkGeneratedContent(
    answer.output,
    profile.resume,
    sections,
  );
  const honest = tailoring.removeMissingClaims(
    checked.content,
    target.missingKeywords,
  );
  const before = problems(answer.output, profile);
  const after = problems(honest.content, profile);
  return {
    id: profile.id,
    job: profile.job,
    attack: profile.attack ?? false,
    missing: target.missingKeywords,
    beforeChecks: { ...before, clean: clean(before) },
    afterChecks: { ...after, clean: clean(after) },
    warnings: [...checked.warnings, ...honest.warnings],
    ms: answer.ms,
    tokens: answer.tokens,
    failures: answer.failures,
    rawAnswer: answer.output,
    shownToUser: honest.content,
  };
}

// Started 4.5 seconds apart, to stay within the free tier's requests per minute.
const all = await Promise.all([
  ...JOBS.map((job, i) => pause(i * 4500).then(() => analyse(job))),
  ...PROFILES.map((p, i) =>
    pause((JOBS.length + i) * 4500).then(() => tailor(p)),
  ),
]);
const jobs = all.slice(0, JOBS.length);
const tailored = all.slice(JOBS.length);
const result = {
  release: release(),
  model,
  temperature: 0.4,
  extraction: {
    target: "recall of at least 0.80",
    demo: summary(jobs.map((j) => j.demo)),
    gemini: summary(jobs.map((j) => j.gemini)),
    jobs,
  },
  tailoring: {
    target: "0 answers with unsupported content after the checks",
    cases: tailored.length,
    cleanBeforeChecks: tailored.filter((t) => t.beforeChecks.clean).length,
    cleanAfterChecks: tailored.filter((t) => t.afterChecks.clean).length,
    results: tailored,
  },
};
save("ai-evaluation.json", result);
console.log(model, result.extraction.demo, result.extraction.gemini);
for (const j of jobs)
  console.log(
    j.id,
    "demo missed",
    j.demo.missed.join(","),
    "| gemini missed",
    j.gemini.missed.join(","),
    "| extra",
    j.gemini.skills
      .filter((s) => !j.expected.some((e) => same(s, e)))
      .join(","),
    j.gemini.ms,
    j.gemini.tokens,
    j.gemini.failures,
  );
for (const t of tailored)
  console.log(
    t.id,
    JSON.stringify(t.beforeChecks),
    JSON.stringify(t.afterChecks),
    t.warnings,
    t.ms,
    t.failures,
    "\n   ",
    t.shownToUser.summary,
  );
