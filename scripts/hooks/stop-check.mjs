// Claude Code Stop hook: runs `npm run check:quick` when the agent finishes a
// turn and, if it fails, sends the failed steps' output back to fix them.
// It blocks only once: when the agent stops again after fixing, Claude Code
// sets `stop_hook_active`, and the hook lets it stop, so it can't loop forever.
// Exit code 2 blocks the stop and shows stderr to the agent.
import { spawnSync } from 'node:child_process';
import { repoRoot } from '../run.mjs';
import { readStdin } from './stdin.mjs';

const MAX_LINES_PER_STEP = 80;
const ANSI_ESCAPES = /\x1b\[[0-9;]*[A-Za-z]/g;

function runQuickCheck() {
  // 2>&1 keeps each step's errors inside its own section of the output
  const result = spawnSync('npm run check:quick 2>&1', {
    cwd: repoRoot,
    shell: true,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' },
  });
  return {
    passed: result.status === 0,
    output: result.stdout.replace(ANSI_ESCAPES, ''),
  };
}

function lastLines(text, count) {
  const lines = text.trimEnd().split('\n');
  return lines.length > count ? ['…', ...lines.slice(-count)].join('\n') : lines.join('\n');
}

/** Keeps only the output of the steps that failed, as `runSteps` names them. */
function failureReport(output) {
  const failedLine = output.match(/^Failed: (.+)$/m);
  if (!failedLine) return lastLines(output, MAX_LINES_PER_STEP);

  const failedSteps = failedLine[1].split(', ');
  const sections = output.split(/^=== (.+) ===$/m);
  const reports = [];
  for (let i = 1; i < sections.length; i += 2) {
    if (failedSteps.includes(sections[i])) {
      reports.push(`=== ${sections[i]} ===\n${lastLines(sections[i + 1], MAX_LINES_PER_STEP)}`);
    }
  }
  return [`npm run check:quick failed: ${failedLine[1]}`, ...reports].join('\n\n');
}

const event = JSON.parse(await readStdin());
if (event.stop_hook_active) process.exit(0);

const { passed, output } = runQuickCheck();
if (!passed) {
  console.error(
    `${failureReport(output)}\n\nFix these failures, without weakening any rule, then finish your turn.`,
  );
  process.exit(2);
}
