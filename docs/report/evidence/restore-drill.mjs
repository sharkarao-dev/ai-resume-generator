// Backup and restore drill with the MongoDB tools, in its own throwaway Docker container.
// Needs Docker. Run from the repository root: node docs/report/evidence/restore-drill.mjs
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  JOB,
  PASSWORD,
  release,
  RESUME,
  save,
  startServer,
} from "./support.mjs";

const NAME = "resuway-restore-drill";
const docker = (...args) =>
  execFileSync("docker", args, {
    maxBuffer: 2 ** 28,
    stdio: ["ignore", "pipe", "pipe"],
  });
const uri = (db) => `mongodb://127.0.0.1:27099/${db}`;
const seconds = async (work) => {
  const start = performance.now();
  await work();
  return Number(((performance.now() - start) / 1000).toFixed(2));
};
const user = {
  name: "Recovery Demo",
  email: "recovery@example.com",
  password: PASSWORD,
};

/** What the app shows for the demo user on a database. */
async function look(db, change) {
  const app = await startServer(4191, uri(db));
  try {
    const login = await app.call("POST", "/auth/login", { body: user });
    if (login.status !== 200) return { loginStatus: login.status };
    const token = login.data.token;
    if (change) await change(app.call, token);
    const { resumes } = (await app.call("GET", "/resumes", { token })).data;
    const { analyses } = (await app.call("GET", "/jobs", { token })).data;
    const pdf =
      resumes[0] &&
      (await app.call("GET", `/pdf/resume/${resumes[0].id}`, { token }));
    return {
      loginStatus: login.status,
      resumes: resumes.map((r) => r.title),
      jobScores: analyses.map((a) => a.atsScore),
      pdfStatus: pdf?.status ?? null,
    };
  } finally {
    await app.stop();
  }
}

docker(
  "run",
  "--rm",
  "-d",
  "--name",
  NAME,
  "-p",
  "127.0.0.1:27099:27017",
  "mongo:8",
);
try {
  const first = await startServer(4191, uri("working"));
  const { token } = (await first.call("POST", "/auth/register", { body: user }))
    .data;
  const { resume } = (
    await first.call("POST", "/resumes", { token, body: RESUME })
  ).data;
  const { analysis } = (
    await first.call("POST", "/jobs/analyze", { token, body: JOB })
  ).data;
  await first.call("POST", "/jobs/match", {
    token,
    body: { analysisId: analysis.id, resumeId: resume.id },
  });
  await first.stop();
  const saved = await look("working");

  const backupSeconds = await seconds(() =>
    docker(
      "exec",
      NAME,
      "mongodump",
      "--db=working",
      "--gzip",
      "--archive=/tmp/backup.gz",
    ),
  );
  const archive = docker("exec", NAME, "cat", "/tmp/backup.gz");

  // A deliberate change after the backup, so the two copies can be told apart.
  const working = await look("working", async (call, login) => {
    await call("DELETE", `/resumes/${resume.id}`, { token: login });
    await call("DELETE", `/jobs/${analysis.id}`, { token: login });
  });

  // Restored beside the working copy, which is left as it is.
  const restoreSeconds = await seconds(() =>
    docker(
      "exec",
      NAME,
      "mongorestore",
      "--gzip",
      "--archive=/tmp/backup.gz",
      "--nsFrom=working.*",
      "--nsTo=restored.*",
    ),
  );
  const restored = await look("restored");
  const workingAfterRestore = await look("working");

  const result = {
    release: release(),
    mongodb: docker("exec", NAME, "mongod", "--version")
      .toString()
      .split("\n")[0],
    backup: {
      bytes: archive.length,
      sha256: createHash("sha256").update(archive).digest("hex"),
      backupSeconds,
      restoreSeconds,
    },
    saved,
    workingAfterDeletion: working,
    restored,
    workingAfterRestore,
    passed:
      JSON.stringify(restored) === JSON.stringify(saved) &&
      saved.resumes.length === 1 &&
      working.resumes.length === 0 &&
      JSON.stringify(workingAfterRestore) === JSON.stringify(working),
  };
  save("restore-drill.json", result);
  console.log(JSON.stringify(result, null, 1));
} finally {
  docker("rm", "-f", NAME);
}
