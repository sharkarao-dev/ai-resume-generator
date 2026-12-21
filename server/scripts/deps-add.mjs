// Adds packages using only versions published at least MIN_AGE_DAYS ago, including the
// dependencies they pull in. Hijacked releases are usually caught within days.
// Usage: npm run deps:add -- <package> [more packages] [-D]
import { spawnSync } from "node:child_process";

const MIN_AGE_DAYS = 14;

const packages = process.argv.slice(2);
if (packages.length === 0) {
  console.error("Usage: npm run deps:add -- <package> [more packages] [-D]");
  process.exit(1);
}

const before = new Date(Date.now() - MIN_AGE_DAYS * 24 * 60 * 60 * 1000).toISOString();
console.log(
  `Installing versions published before ${before.slice(0, 10)} (${MIN_AGE_DAYS} days ago)`,
);

const result = spawnSync("npm", ["install", `--before=${before}`, ...packages], {
  stdio: "inherit",
});
process.exit(result.status ?? 1);
