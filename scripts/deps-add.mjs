// Adds packages using only versions published at least MIN_AGE_DAYS ago, including the
// dependencies they pull in. Hijacked releases are usually caught within days.
// Run from the repo root. -w names the workspace that gets the package.
// Usage: npm run deps:add -- -w <server|client|e2e> <package> [more packages] [-D]
import { spawnSync } from "node:child_process";

const MIN_AGE_DAYS = 14;

const args = process.argv.slice(2);
// Positional arguments, minus the value that follows a separate -w or --workspace flag.
const workspaceFlag = /^(-w|--workspace)$/;
const packages = args.filter(
  (arg, i) => !arg.startsWith("-") && !workspaceFlag.test(args[i - 1] ?? ""),
);
const hasWorkspace = args.some((arg) => /^(-w|--workspace)(=.+)?$/.test(arg));
// Without -w, npm would add the package to the root, which holds no app code.
if (!hasWorkspace || packages.length === 0) {
  console.error("Usage: npm run deps:add -- -w <server|client|e2e> <package> [more packages] [-D]");
  process.exit(1);
}

const before = new Date(Date.now() - MIN_AGE_DAYS * 24 * 60 * 60 * 1000).toISOString();
console.log(
  `Installing versions published before ${before.slice(0, 10)} (${MIN_AGE_DAYS} days ago)`,
);

const result = spawnSync("npm", ["install", `--before=${before}`, ...args], {
  stdio: "inherit",
});
process.exit(result.status ?? 1);
