# Status

The MVP is built and every automated test passes. One step is left before it can be called done: a person using it end to end in Chrome (success criterion 10, see [What's left](#whats-left)).

## How to run Accountable

### What you need first

Install these once:

- **Node.js 24 or later**, from [nodejs.org](https://nodejs.org)
- **uv**, the Python tool, from [docs.astral.sh/uv](https://docs.astral.sh/uv/getting-started/installation/)
- **Google Chrome**, for the end-to-end tests

### The first time

Open a terminal in the project folder and type:

```
npm install && npm run dev
```

This installs what Accountable needs, starts it and opens it in your browser at `http://localhost:5173`, on the dashboard, with sample data. The first start can take a minute. Press `Ctrl+C` in the terminal to stop Accountable.

### Every time after that

```
npm run dev
```

Everything you change is saved on your computer (in `data/accountable.db`) and is still there next time. Accountable needs no internet connection.

### Starting again from the sample data

```
npm run seed
```

This deletes everything and puts the sample data back. It works while Accountable is running: reload the page to see it. The sample dates are built from today's date, so the dashboard always looks current.

### Running the tests

```
npm test
```

This runs the backend tests, the frontend tests, then the end-to-end tests in Chrome, and says "All tests passed" or which ones failed. The tests use their own database, so they never touch your data, and they can run while `npm run dev` is running.

## Progress

### Before the build

- `docs/intent.md` clarified after an interview (2026/12/15): delete behaviour, stage probabilities, close dates on Won/Lost, timelines, language and formats, required fields.
- `docs/spec.md` written (2026/12/15), with 18 concerns and decisions reviewed with the owner the same day.
- Mockups A, B and C, then D from the owner's feedback, in `docs/mockups/` (2026/12/15). Mockup D selected.
- `docs/plan.md` written (2026/12/16): nine build phases, risks, and the tests that prove each success criterion.

### The build (2026/12/16), following `docs/plan.md`

- **Phase 0, scaffolding:** npm workspace, `pyproject.toml` and `uv.lock`, Vite + React + TypeScript app, `npm run dev`, `npm run seed`, `npm test` as Node scripts so they work on Mac, Linux and Windows. Checkpoint met.
- **Phase 1, data model and API:** the five tables, rules R1 to R9 in the backend, CRUD for every record, the pipeline move, the timelines. Checkpoint met.
- **Phase 2, deletion, dashboard, sample data:** every delete mode with `delete-impact` counts from the same queries, the dashboard figures, the seed relative to today (checked for a mid-month day, the 1st of a month, January 1st, February 29th and December 31st). Checkpoint met, including `npm run seed` while `npm run dev` runs.
- **Phase 3, frontend foundations:** brand tokens, bundled fonts, `t()` with all text in `frontend/src/i18n/en.ts`, formats in one place, the API client, the app shell and shared components. Checkpoint met.
- **Phase 4, tables, forms, delete dialogs.** Checkpoint met.
- **Phase 5, record pages, timelines, activities, stage stepper.** Checkpoint met.
- **Phase 6, pipeline:** drag and drop with the mouse and the keyboard, optimistic totals, rollback with a toast if a move fails, Won/Lost toasts. Checkpoint met; the page matches `docs/mockups/d-pipeline.png` by eye.
- **Phase 7, dashboard:** hero, revenue line chart, pipeline by stage bar chart, funnel, follow-ups, recent activity. Checkpoint met; the page matches `docs/mockups/d-dashboard.png` by eye.
- **Phase 8, finish:** `npm install && npm test` passes from a clean copy of the project: 113 backend tests, 78 frontend tests, 28 end-to-end tests. Every screen was screenshotted and compared with mockup D and the brand.

### Mockup comparison (2026/12/16)

The dashboard and pipeline were screenshotted at 1440 px with Playwright and compared with `docs/mockups/d-dashboard.png` and `d-pipeline.png`. Fixed: page padding and gaps (20/28 px, 16 px between panels), the follow-up checkboxes (soft rounded squares), overdue follow-up dates in Raspberry (a later rule hid the colour), the revenue chart's $20k steps and its tooltip open on the current month at the top, the funnel's width, the stage chart's wider bars, and the smaller pipeline search box. Kept on purpose: the dashboard lists every follow-up due in the next 14 days, not 3 and "3 more", as the spec (concern 14) says.

### Decisions taken during the build

- **Data table library:** TanStack Table 8 rather than the new 9, whose API changed completely and is not yet widely used.
- **Pipeline keyboard:** Space picks a card up and drops it, arrow keys move it, Escape cancels; Enter on a card opens the deal.
- **A deal created straight in Won or Lost** (with the "+" of those columns) gets today as its close date if none is given, and a deal created in Won makes its main contact a customer, like a move to Won.
- **One extra endpoint**, `GET /api/deals/{id}/delete-impact`, gives the deal delete dialog its activity count.
- **`npm run dev` opens the browser** unless the `ACCOUNTABLE_NO_OPEN` environment variable is set (useful when testing the command itself).
- The pills and avatar live in one file, `frontend/src/components/Pills.tsx`, instead of four.

## What's left

- **A person uses Accountable end to end in Chrome** (success criterion 10): every section and every action, as a salesperson would, with the browser console open and no errors. The automated tests and screenshots cover this ground, but the intent asks for a person to do it before the MVP is called done.
- The owner checks the screens by eye against mockup D (criterion 9).
