This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in a local SQLite database file, using SQLAlchemy Core with no raw SQL, and fills it with the sample data when the database is new.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

For now it runs locally. Later, Supabase will provide sign-in and the database, and the app will be deployed to Render.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together
- `npm test` runs all the tests and fails if any test fails
- `npm run seed` resets the database to the sample data
- `npm run check` runs every check (formatting, lint, types, secrets) and every test; `npm run check:quick` skips the end-to-end tests
- `npm run format` fixes the formatting

Code quality tools:

1. Frontend: Prettier, ESLint (recommended JavaScript, typescript-eslint, React Hooks and jsx-a11y rules, `complexity` at 15), `tsc`
2. Backend: `ruff format`, `ruff check` (with `C901` at 15), `ty`
3. gitleaks on the git history and the working tree, from Homebrew or its releases page
4. Unit test coverage of at least 80%: pytest-cov for the backend, Vitest with istanbul for the frontend (v8 leaves out files no test imports)
5. A lefthook pre-commit hook that formats the staged files, then runs the lint, type and secret checks (no tests)
6. Claude Code hooks: `npm run check:quick` when the agent finishes a turn, and no access to `.env`

The frontend compiles with TypeScript 7, which has no JavaScript API yet, so typescript-eslint uses its own TypeScript 6, installed at the repo root.

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database of their own, so running them never changes your data.
