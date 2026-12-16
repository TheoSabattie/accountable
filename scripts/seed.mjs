// `npm run seed`: empties the database and fills it with the sample data again.
import { run } from './run.mjs';

const code = run('uv run python -m accountable.seed');
process.exit(code);
