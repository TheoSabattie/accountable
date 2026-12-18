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
