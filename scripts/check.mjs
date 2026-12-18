// `npm run check`: formatting, lint, types, secrets, then every test.
// `--quick` skips the end-to-end tests. Exits non-zero if any step fails.
import { runSteps } from './run.mjs';
import { staticChecks, unitTests, endToEndTests } from './checks.mjs';

const quick = process.argv.includes('--quick');
const tests = quick ? unitTests : [...unitTests, ...endToEndTests];

runSteps([...staticChecks, ...tests], 'All checks passed.');
