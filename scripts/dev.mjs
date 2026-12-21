// Starts the API and the web app together for development, each line labelled with the
// server that printed it. Ctrl+C stops both; if one stops on its own, the other is stopped too.
// Run from the repo root: npm run dev
import { spawn, spawnSync } from "node:child_process";
import { createInterface } from "node:readline";

const servers = [
  { label: "api", color: 36, workspace: "server" }, // cyan
  { label: "web", color: 35, workspace: "client" }, // magenta
];
const windows = process.platform === "win32";
const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
const width = Math.max(...servers.map((server) => server.label.length));

const children = servers.map(({ label, color, workspace }) => {
  const prefix = `[${label.padEnd(width)}]`;
  const tag = useColor ? `\x1b[${color}m${prefix}\x1b[0m ` : `${prefix} `;
  // Each server gets its own process group, so stopping it also stops what npm started.
  const child = spawn("npm", ["run", "dev", "-w", workspace], {
    detached: !windows,
    shell: windows,
    env: { ...process.env, FORCE_COLOR: useColor ? "1" : "0" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  for (const [stream, out] of [
    [child.stdout, process.stdout],
    [child.stderr, process.stderr],
  ]) {
    // Once stopping, npm reports the stopped server as a failed script: hide that noise.
    createInterface({ input: stream }).on("line", (line) => {
      if (!stopping) out.write(tag + line + "\n");
    });
  }
  child.on("exit", (code, signal) => {
    child.exited = true;
    if (!stopping) {
      console.error(`${tag}stopped (${signal ?? `exit code ${code}`}), stopping the other server`);
      stopAll(code || 1);
    } else if (children.every((other) => other.exited)) {
      process.exit(exitCode);
    }
  });
  return child;
});

let stopping = false;
let exitCode = 0;

function stopAll(code) {
  if (stopping) return;
  stopping = true;
  exitCode = code;
  console.log("\nStopping the API and the web app...");
  for (const child of children) {
    if (child.exited) continue;
    try {
      if (windows) spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"]);
      else process.kill(-child.pid, "SIGTERM");
    } catch {
      // Already gone.
    }
  }
  if (children.every((child) => child.exited)) process.exit(exitCode);
}

process.on("SIGINT", () => stopAll(0));
process.on("SIGTERM", () => stopAll(0));
