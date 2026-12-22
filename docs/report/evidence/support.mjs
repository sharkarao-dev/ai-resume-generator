// Shared by the evidence scripts: runs the compiled server on a chosen database.
// Build first with "npm run build". All people, companies and jobs here are made up.
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseEnv } from "node:util";

export const root = path.resolve(import.meta.dirname, "../../..");
export const readEnv = (file) =>
  parseEnv(readFileSync(path.join(root, "server", file), "utf8"));

/** What was measured and where, stored with every result. */
export function release() {
  return {
    commit: execFileSync("git", ["rev-parse", "HEAD"], { cwd: root })
      .toString()
      .trim(),
    utc: new Date().toISOString(),
    node: process.version,
    os: `${os.type()} ${os.release()}`,
    cpu: os.cpus()[0]?.model,
    memoryGB: Math.round(os.totalmem() / 2 ** 30),
  };
}

export async function startServer(port, mongoUri, changes = {}) {
  const child = spawn(
    process.execPath,
    [path.join(root, "server/dist/server.js")],
    {
      env: {
        ...readEnv(".env.example"),
        PORT: String(port),
        MONGODB_URI: mongoUri,
        JWT_SECRET: randomBytes(48).toString("hex"),
        AI_PROVIDER: "demo",
        // Raised so the measurements themselves are not refused as abuse.
        REGISTER_RATE_LIMIT_MAX: "1000",
        LOGIN_RATE_LIMIT_MAX: "1000",
        PDF_RATE_LIMIT_MAX: "1000",
        AI_RATE_LIMIT_MAX: "1000",
        ...changes,
      },
      stdio: "ignore",
    },
  );
  const exited = new Promise((resolve) => child.once("exit", resolve));
  const url = `http://127.0.0.1:${port}/api`;
  for (let i = 0; ; i++) {
    if ((await fetch(`${url}/health`).catch(() => null))?.ok) break;
    if (i > 100 || child.exitCode !== null)
      throw new Error("The server did not start");
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  /** Sends a request and returns its status, JSON data (if any) and size. */
  const call = async (method, route, { token, body } = {}) => {
    const answer = await fetch(url + route, {
      method,
      headers: {
        ...(body && { "content-type": "application/json" }),
        ...(token && { authorization: `Bearer ${token}` }),
      },
      body: body && JSON.stringify(body),
    });
    const bytes = Buffer.from(await answer.arrayBuffer());
    const json = answer.headers.get("content-type")?.includes("json");
    return {
      status: answer.status,
      bytes: bytes.length,
      data: json ? JSON.parse(bytes).data : undefined,
    };
  };
  return {
    call,
    stop: () => {
      child.kill("SIGTERM");
      return exited;
    },
  };
}

export const save = (name, value) =>
  writeFileSync(
    path.join(import.meta.dirname, name),
    `${JSON.stringify(value, null, 2)}\n`,
  );

export const PASSWORD = "Quiet-River-2291";

/** A complete, made-up resume. */
export const RESUME = {
  title: "Frontend resume",
  personalInfo: {
    fullName: "Bilal Ahmed",
    headline: "Final-year BSIT student",
    email: "bilal@example.com",
    phone: "0300 5550123",
    location: "Bahawalpur, Pakistan",
    summary:
      "Final-year BSIT student who builds web applications with React and Node.js.",
  },
  education: [
    {
      institution: "The Islamia University of Bahawalpur",
      degree: "BS",
      fieldOfStudy: "Information Technology",
      startDate: "2023-02",
      endDate: "2026-12",
    },
  ],
  experience: [
    {
      jobTitle: "Web Development Intern",
      company: "Example Tech Solutions",
      startDate: "2026-06",
      endDate: "2026-08",
      description:
        "Built 6 responsive pages with React and Tailwind CSS\nConnected the pages to REST APIs\nFixed about 20 mobile layout bugs",
    },
  ],
  projects: [
    {
      name: "Library Management System",
      role: "Full-stack developer",
      technologies: ["React", "Node.js", "MongoDB"],
      description:
        "Built search, booking and return pages for students\nWrote a REST API with login and user roles",
    },
  ],
  skills: [
    "Git",
    "HTML",
    "CSS",
    "JavaScript",
    "React",
    "Node.js",
    "MongoDB",
    "REST APIs",
  ],
};

export const JOB = {
  jobTitle: "Junior Frontend Developer",
  jobDescription: `We are looking for a Junior Frontend Developer to join our web team in Lahore.

Responsibilities:
- Build responsive user interfaces with React and TypeScript
- Connect pages to REST APIs
- Write unit tests and review code with the team

Requirements:
- Bachelor's degree in Computer Science or Information Technology
- Good knowledge of HTML, CSS, JavaScript and React
- Experience with Git
- Knowledge of TypeScript and Docker is a plus`,
};
