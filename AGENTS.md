# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Testing

Run `npm test` before you call any piece of work done, and fix every failure until it passes. It runs, in order:

1. the backend unit tests (pytest, `backend/tests/`)
2. the frontend unit tests (Vitest, `frontend/src/**/*.test.ts(x)`)
3. the end-to-end tests (Playwright with the installed Google Chrome, `e2e/`), which start the app themselves

It runs every suite even if an earlier one fails, then exits non-zero if any test failed. The tests use their own database and ports, so they never touch your data and can run while `npm run dev` is running. Run one suite with `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`.
