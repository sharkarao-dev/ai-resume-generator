import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseEnv } from "node:util";
import { preview } from "vite";
import { API_PORT, WEB_URL } from "./addresses";
import { startDatabase } from "./database";

const root = path.resolve(import.meta.dirname, "../..");
const serverEntry = path.join(root, "server/dist/server.js");
const clientDir = path.join(root, "client");

const readEnv = (file: string) => parseEnv(readFileSync(path.join(root, "server", file), "utf8"));

/**
 * The settings a new user gets from .env.example, with a random secret and room for many tests
 * in the rate limits. Your own .env is not used, except for the Gemini key in a live run.
 */
export function testSettings(changes: Record<string, string | undefined> = {}) {
  const live = process.env.E2E_AI_PROVIDER === "gemini" ? readEnv(".env") : undefined;
  return {
    ...readEnv(".env.example"),
    PORT: String(API_PORT),
    CLIENT_ORIGIN: WEB_URL,
    JWT_SECRET: randomBytes(48).toString("hex"),
    REGISTER_RATE_LIMIT_MAX: "1000",
    LOGIN_RATE_LIMIT_MAX: "1000",
    AI_PROVIDER: live ? "gemini" : "demo",
    GEMINI_API_KEY: live?.GEMINI_API_KEY ?? "",
    ...changes,
  };
}

/** Starts the compiled server as its own process, as it runs in production. */
export function startServer(settings: Record<string, string | undefined>) {
  if (!existsSync(serverEntry)) throw new Error('Build the app first: "npm run build".');
  const child = spawn(process.execPath, [serverEntry], {
    // Only these settings, so nothing from this computer's own environment changes a test.
    env: { ...settings },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  for (const stream of [child.stdout, child.stderr]) {
    stream.on("data", (chunk: Buffer) => (output += chunk.toString()));
  }
  const exited = new Promise<number | null>((resolve) => child.once("exit", resolve));

  return {
    output: () => output,
    exited,
    /** Waits until the server answers, or fails with what it printed. */
    ready: async (port: number) => {
      const url = `http://127.0.0.1:${port}`;
      for (let attempt = 0; attempt < 100 && child.exitCode === null; attempt++) {
        const answer = await fetch(`${url}/api/health`).catch(() => undefined);
        if (answer?.ok) return url;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      child.kill("SIGKILL");
      throw new Error(`The server did not start:\n${output}`);
    },
    stop: () => {
      child.kill("SIGTERM");
      return exited;
    },
  };
}

/** The whole app as built: a temporary database, the compiled server and the web page. */
export async function startApp() {
  const mongo = await startDatabase();
  const server = startServer(testSettings({ MONGODB_URI: mongo.getUri("resuway-e2e") }));
  const api = await server.ready(API_PORT);
  const { hostname, port } = new URL(WEB_URL);
  const web = await preview({
    root: clientDir,
    configFile: false,
    logLevel: "error",
    preview: { host: hostname, port: Number(port), strictPort: true, proxy: { "/api": api } },
  });
  return async () => {
    await web.close();
    await server.stop();
    // What the server logged, such as why the AI service refused a request.
    await mkdir(path.join(root, "e2e/test-results"), { recursive: true });
    await writeFile(path.join(root, "e2e/test-results/server.log"), server.output());
    await mongo.stop();
  };
}
