import os from 'node:os';
import path from 'node:path';

/** The end-to-end tests' own database, never the user's. */
export const E2E_DB_PATH = path.join(os.tmpdir(), 'accountable-e2e', 'accountable.db');
