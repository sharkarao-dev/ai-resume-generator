// Response times, repeated trials, access checks and score behaviour, in demo mode on a
// temporary database. Run from the repository root: node docs/report/evidence/measure.mjs
import { createRequire } from "node:module";
import {
  JOB,
  PASSWORD,
  release,
  RESUME,
  save,
  startServer,
} from "./support.mjs";

const { MongoMemoryServer } = createRequire(import.meta.url)(
  "mongodb-memory-server",
);
const mongo = await MongoMemoryServer.create();
const app = await startServer(4192, mongo.getUri("resuway-measure"));
const { call } = app;

const signUp = async (email) =>
  (
    await call("POST", "/auth/register", {
      body: { name: "Sample User", email, password: PASSWORD },
    })
  ).data.token;
const expect = (answer, status) => {
  if (answer.status !== status)
    throw new Error(`Expected ${status}, got ${answer.status}`);
  return answer;
};

try {
  const token = await signUp("first@example.com");
  const resume = expect(
    await call("POST", "/resumes", { token, body: RESUME }),
    201,
  ).data.resume;
  const analysis = expect(
    await call("POST", "/jobs/analyze", { token, body: JOB }),
    201,
  ).data.analysis;
  const pair = { analysisId: analysis.id, resumeId: resume.id };
  // A full account: the most resumes one user can keep.
  for (let i = 0; i < 19; i++)
    await call("POST", "/resumes", { token, body: RESUME });

  // 1. Response times: 30 requests in sequence, timed from sending to the full answer.
  const timed = async (name, target, request, status = 200) => {
    expect(await request(), status); // one unrecorded request first
    const ms = [];
    for (let i = 0; i < 30; i++) {
      const start = performance.now();
      expect(await request(), status);
      ms.push(Number((performance.now() - start).toFixed(2)));
    }
    const sorted = [...ms].sort((a, b) => a - b);
    return {
      name,
      targetMs: target,
      medianMs: Number(((sorted[14] + sorted[15]) / 2).toFixed(2)),
      p95Ms: sorted[28], // nearest rank: ceil(0.95 * 30) = 29th smallest
      maxMs: sorted[29],
      passed: sorted[28] < target,
      ms,
    };
  };
  const responseTimes = [
    await timed("Log in", 3000, () =>
      call("POST", "/auth/login", {
        body: { email: "first@example.com", password: PASSWORD },
      }),
    ),
    await timed("List 20 resumes", 3000, () =>
      call("GET", "/resumes", { token }),
    ),
    await timed("Save a resume", 3000, () =>
      call("PUT", `/resumes/${resume.id}`, { token, body: RESUME }),
    ),
    await timed("Score a match", 3000, () =>
      call("POST", "/jobs/match", { token, body: pair }),
    ),
    await timed("Create the PDF", 3000, () =>
      call("GET", `/pdf/resume/${resume.id}`, { token }),
    ),
  ];

  // 2. Two sign-ups with one email at the same moment, 25 rounds.
  const signUps = [];
  for (let round = 1; round <= 25; round++) {
    const body = { email: `pair${round}@example.com`, password: PASSWORD };
    const [a, b] = await Promise.all([
      call("POST", "/auth/register", { body: { ...body, name: "Client A" } }),
      call("POST", "/auth/register", { body: { ...body, name: "Client B" } }),
    ]);
    const stored = (await call("POST", "/auth/login", { body })).data.user.name;
    const winner = a.status === 201 ? "Client A" : "Client B";
    signUps.push({
      round,
      statuses: [a.status, b.status],
      stored,
      passed:
        [a.status, b.status].sort().join() === "201,409" && stored === winner,
    });
  }

  // 3. The same resume and job, scored 25 times.
  const repeatedScores = [];
  for (let i = 0; i < 25; i++) {
    repeatedScores.push(
      (await call("POST", "/jobs/match", { token, body: pair })).data.analysis
        .atsScore,
    );
  }

  // 4. A second user tries every route that takes the first user's record IDs.
  const other = await signUp("second@example.com");
  const attempts = [
    ["GET", `/resumes/${resume.id}`],
    ["PUT", `/resumes/${resume.id}`, RESUME],
    [
      "PUT",
      `/resumes/${resume.id}/template`,
      { template: "modern", color: "navy" },
    ],
    [
      "PUT",
      `/resumes/${resume.id}/ai-content`,
      { summary: "Changed by someone else." },
    ],
    ["DELETE", `/resumes/${resume.id}`],
    ["POST", "/ai/generate-resume", { resumeId: resume.id }],
    ["GET", `/pdf/resume/${resume.id}`],
    ["GET", `/jobs/${analysis.id}`],
    ["DELETE", `/jobs/${analysis.id}`],
    ["POST", "/jobs/match", pair],
    ["POST", "/jobs/tailor", { analysisId: analysis.id }],
    [
      "POST",
      "/jobs/tailored-resume",
      { ...pair, title: "Copy", content: { summary: "Copy." } },
    ],
  ];
  const before = JSON.stringify(
    (await call("GET", `/resumes/${resume.id}`, { token })).data,
  );
  const access = [];
  for (const [method, route, body] of attempts) {
    access.push({
      request: `${method} ${route.replace(/[0-9a-f]{24}/, ":id")}`,
      otherUser: (await call(method, route, { token: other, body })).status,
      noLogin: (await call(method, route, { body })).status,
    });
  }
  const ownerRecordUnchanged =
    before ===
    JSON.stringify(
      (await call("GET", `/resumes/${resume.id}`, { token })).data,
    );

  // 5. How the score reacts: one job, five versions of a resume.
  const { personalInfo, education, experience, projects, skills } = RESUME;
  const versions = [
    [
      "Name, email and education only",
      {
        personalInfo: {
          fullName: personalInfo.fullName,
          email: personalInfo.email,
        },
        education,
      },
    ],
    [
      "Complete resume for another field",
      {
        personalInfo: {
          ...personalInfo,
          headline: "Accounts Assistant",
          summary:
            "Accounts assistant who keeps ledgers, prepares monthly statements and checks supplier invoices for a small retail business in the city.",
        },
        education: [
          { ...education[0], degree: "BCom", fieldOfStudy: "Commerce" },
        ],
        experience: [
          {
            ...experience[0],
            jobTitle: "Accounts Intern",
            company: "Example Traders",
            description:
              "Recorded daily sales in ledgers\nChecked supplier invoices",
          },
        ],
        projects: [],
        skills: ["Bookkeeping", "Microsoft Excel", "Payroll"],
      },
    ],
    [
      "Sample resume without projects or experience",
      {
        personalInfo,
        education,
        skills,
      },
    ],
    [
      "Sample resume",
      { personalInfo, education, experience, projects, skills },
    ],
    [
      "Sample resume of someone who has the missing skills",
      {
        personalInfo: {
          ...personalInfo,
          headline: "Junior Frontend Developer",
          summary:
            "Junior frontend developer who builds responsive user interfaces with React and TypeScript, writes unit tests and reviews code with the team.",
        },
        education,
        experience,
        projects,
        skills: [...skills, "TypeScript", "Docker"],
      },
    ],
  ];
  const scorer = await signUp("scores@example.com");
  const job = (
    await call("POST", "/jobs/analyze", { token: scorer, body: JOB })
  ).data.analysis;
  const scores = [];
  for (const [version, body] of versions) {
    const saved = expect(
      await call("POST", "/resumes", {
        token: scorer,
        body: { ...body, title: "Version" },
      }),
      201,
    );
    const { data } = expect(
      await call("POST", "/jobs/match", {
        token: scorer,
        body: { analysisId: job.id, resumeId: saved.data.resume.id },
      }),
      200,
    );
    const { atsScore, scoreBreakdown, missingKeywords } = data.analysis;
    scores.push({ version, atsScore, scoreBreakdown, missingKeywords });
  }

  save("measurements.json", {
    release: release(),
    responseTimes,
    signUps: {
      rounds: 25,
      passed: signUps.filter((r) => r.passed).length,
      results: signUps,
    },
    repeatedScores: {
      runs: 25,
      different: new Set(repeatedScores).size,
      scores: repeatedScores,
    },
    access: {
      ownerRecordUnchanged,
      passed:
        ownerRecordUnchanged &&
        access.every((a) => a.otherUser === 404 && a.noLogin === 401),
      results: access,
    },
    scores,
  });
  for (const t of responseTimes)
    console.log(t.name, t.medianMs, t.p95Ms, t.maxMs, t.passed);
  console.log(
    "sign-ups",
    signUps.filter((r) => r.passed).length,
    "scores",
    new Set(repeatedScores),
  );
  console.table(access);
  console.log("unchanged", ownerRecordUnchanged);
  console.log(JSON.stringify(scores, null, 1));
} finally {
  await app.stop();
  await mongo.stop();
}
