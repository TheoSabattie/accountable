// `npm test`: backend, frontend, then end-to-end tests, in that order.
// Exits non-zero if any suite fails. Each suite uses its own database.
import { run } from './run.mjs';

const suites = [
  ['Backend tests (pytest)', 'uv run pytest'],
  ['Frontend tests (Vitest)', 'npm run test --workspace frontend'],
  ['End-to-end tests (Playwright)', 'npx playwright test'],
];

const failed = [];
for (const [name, command] of suites) {
  console.log(`\n=== ${name} ===\n`);
  if (run(command) !== 0) failed.push(name);
}

if (failed.length) {
  console.error(`\nFailed: ${failed.join(', ')}`);
  process.exit(1);
}
console.log('\nAll tests passed.');
