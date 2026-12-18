# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It describes the whole product as it stands today, and it is the authority on what Accountable does.

- `docs/spec.md`: the product as it stands today
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/STANDARDS.md`: the coding standards; follow them in every change
- `docs/changes/<branch name>/`: one folder per change, named after its git branch, holding that change's `intent.md` (what the change is for) and `plan.md` (how it gets built)

## Changes

Each change has its own folder, `docs/changes/<branch name>/`, with its `intent.md` and `plan.md`. The current change is the one whose folder matches the current git branch (`git branch --show-current`). Read only the current change's folder; the other folders are past changes and aren't read.

When a change is built, update `docs/spec.md` so it describes the product with that change in it.

- Update `docs/spec.md` as soon as the build departs from it, not at the end: every new value, color or rule the code adds is written there, and a later choice replaces the earlier one in the text.
- Never rewrite `docs/spec.md` to match the code when that goes against the change's `intent.md`: ask the owner.

Update `docs/STATUS.md` when you finish a piece of work. It says what is true now:

- When a later decision replaces an earlier one, rewrite the line instead of keeping both.
- Don't call work committed, done or identical when it isn't, and give test counts only from the last run.

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`.

## Checks

Run `npm run check` before you call any piece of work done, and fix every failure until it passes, without weakening any rule; if a rule doesn't suit the project, ask the owner first. It runs Prettier, ESLint and `tsc` on the frontend, `ruff format`, `ruff check` and `ty` on the backend, gitleaks on the repo, then `npm test` with unit test coverage of at least 80%. `npm run check:quick` skips the end-to-end tests, for quick feedback while you work. `npm run format` fixes the formatting.

Hooks back this up: a lefthook pre-commit hook formats the staged files and runs the lint, type and secret checks; in Claude Code, `npm run check:quick` runs when you finish a turn and sends any failure back to you once, and reading or editing `.env` is blocked.

## Testing

`npm test` runs, in order:

1. the backend unit tests (pytest, `backend/tests/`)
2. the frontend unit tests (Vitest, `frontend/src/**/*.test.ts(x)`)
3. the end-to-end tests (Playwright with the installed Google Chrome, `e2e/`), which start the app themselves

It runs every suite even if an earlier one fails, then exits non-zero if any test failed. The tests use their own database and ports, so they never touch your data and can run while `npm run dev` is running. Run one suite with `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`.

Tests check behavior, not how it is built. Patterns that reviews have flagged:

- No dev-server file paths (such as `/src/main.tsx`): the tests may one day run on a build.
- No exact values copied from a token or a style when the point is that something changed: compare before and after.
- No arbitrary caps on loops (such as "at most 10 Tabs"); let the test's timeout end it.
- Wait for what a test reads to be on screen, and don't rely on two events landing in different seconds.
