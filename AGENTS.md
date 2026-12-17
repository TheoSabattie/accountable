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

Update `docs/STATUS.md` when you finish a piece of work

## Testing

Run `npm test` before you call any piece of work done, and fix every failure until it passes. It runs, in order:

1. the backend unit tests (pytest, `backend/tests/`)
2. the frontend unit tests (Vitest, `frontend/src/**/*.test.ts(x)`)
3. the end-to-end tests (Playwright with the installed Google Chrome, `e2e/`), which start the app themselves

It runs every suite even if an earlier one fails, then exits non-zero if any test failed. The tests use their own database and ports, so they never touch your data and can run while `npm run dev` is running. Run one suite with `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`.
