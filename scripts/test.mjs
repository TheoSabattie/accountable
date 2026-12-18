// `npm test`: backend, frontend, then end-to-end tests, in that order.
// Exits non-zero if any suite fails. Each suite uses its own database.
import { runSteps } from './run.mjs';
import { unitTests, endToEndTests } from './checks.mjs';

runSteps([...unitTests, ...endToEndTests], 'All tests passed.');
