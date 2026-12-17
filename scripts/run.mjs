// Small helpers shared by the npm scripts, so they work the same on Mac,
// Linux and Windows without any shell-specific syntax.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Runs one command to completion in the repo root and returns its exit code. */
export function run(command, env = {}) {
  const result = spawnSync(command, {
    cwd: repoRoot,
    stdio: 'inherit',
    shell: true,
    env: { ...process.env, ...env },
  });
  if (result.error) throw result.error;
  return result.status ?? 1;
}

/** Runs every [name, command] step, even after a failure, then exits non-zero if any failed. */
export function runSteps(steps, successMessage) {
  const failed = [];
  for (const [name, command] of steps) {
    console.log(`\n=== ${name} ===\n`);
    if (run(command) !== 0) failed.push(name);
  }

  if (failed.length) {
    console.error(`\nFailed: ${failed.join(', ')}`);
    process.exit(1);
  }
  console.log(`\n${successMessage}`);
}
