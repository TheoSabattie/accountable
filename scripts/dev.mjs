// `npm run dev`: installs the Python packages, starts the backend and the
// frontend together, and opens the app in the browser once it is ready.
import concurrently from 'concurrently';
import waitOn from 'wait-on';
import open from 'open';
import { run, repoRoot } from './run.mjs';

// GET, not HEAD: the API answers HEAD with 405.
const BACKEND = 'http-get://127.0.0.1:8000/api/meta';
const FRONTEND = 'http://localhost:5173';
const FRONTEND_READY = 'http-get://localhost:5173';

if (run('uv sync') !== 0) {
  console.error('\nCould not install the Python packages. Is uv installed? See docs/STATUS.md.');
  process.exit(1);
}

const { result } = concurrently(
  [
    {
      name: 'backend',
      command:
        'uv run uvicorn accountable.main:app --host 127.0.0.1 --port 8000 --reload --reload-dir backend/accountable',
      prefixColor: 'cyan',
    },
    { name: 'frontend', command: 'npm run dev --workspace frontend', prefixColor: 'green' },
  ],
  { cwd: repoRoot, killOthersOn: ['failure', 'success'], prefix: 'name' },
);

waitOn({ resources: [BACKEND, FRONTEND_READY], timeout: 120_000 })
  .then(() => {
    console.log(`\nAccountable is running at ${FRONTEND}. Press Ctrl+C to stop it.\n`);
    if (!process.env.ACCOUNTABLE_NO_OPEN) return open(FRONTEND);
  })
  // Still running, but not answering: say so clearly rather than open a broken page.
  .catch((error) => console.error('\nAccountable did not start in time:', error.message, '\nPress Ctrl+C and see the messages above.'));

// Ctrl+C stops both with a clean exit; a crash of either one is a failure.
let stopping = false;
process.on('SIGINT', () => {
  stopping = true;
});
result.then(
  () => process.exit(0),
  () => {
    if (stopping) process.exit(0);
    console.error('\nAccountable stopped because the backend or the frontend failed. See the messages above.');
    process.exit(1);
  },
);
