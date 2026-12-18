# Plan: building the Accountable MVP

This plan turns `docs/spec.md` (which follows `docs/intent.md`) into a build order. When this plan was written the repo held no application code, so every file below was new unless marked otherwise. `backend/accountable/guard.py` (the API guard, spec §4) was added after the build, from a review. Section numbers (§), rules (R1–R9) and concerns (1–18) refer to `docs/spec.md`. Where this plan and the spec disagree, the spec wins and this plan gets fixed.

Each phase ends with a **checkpoint**: what must work, and which tests must pass, before the next phase starts. Each checkpoint is a commit point.

---

## Files that change

### Repo root

| File | Purpose |
|---|---|
| `package.json` | npm workspaces (`["frontend"]`); scripts `dev`, `seed`, `test`, `test:backend`, `test:frontend`, `test:e2e`; dev dependencies `concurrently`, `@playwright/test` |
| `package-lock.json` | generated |
| `pyproject.toml`, `uv.lock` | Python 3.12 project: FastAPI, uvicorn, SQLAlchemy, Pydantic; dev group: pytest, httpx |
| `.python-version` | `3.12` |
| `scripts/dev.mjs` | cross-platform launcher: runs `uv sync`, starts backend and frontend with `concurrently`, waits for both, opens `http://localhost:5173` |
| `scripts/seed.mjs` | runs `uv run python -m accountable.seed` |
| `scripts/test.mjs` | runs backend, frontend, then end-to-end tests in order and exits non-zero if any fails |
| `playwright.config.ts` | Chrome channel, own ports and own database, `webServer` starts the app |
| `.gitignore` (changed) | add `data/` |
| `data/.gitkeep` | keeps the database folder |

### Backend (`backend/`)

| File | Purpose |
|---|---|
The backend is grouped **by business area, not by technical layer**. Today there is one area, `crm/`. The ERP areas the intent plans for (products, quotes, invoices…) arrive later as sibling packages (`accountable/erp/` or one package per area) with their own tables and routes, without touching `crm/`. Each record type lives in **one module** that holds its Pydantic models, its queries, its rules and its routes, so a change to deals happens in `deals.py`. There are no service, repository or base-class layers. A module is split only when it grows too large to read, and then inside its own area.

| File | Purpose |
|---|---|
| `accountable/__init__.py` | package |
| `accountable/main.py` | creates the FastAPI app, includes each area's router under `/api`, creates and seeds the database on start, 422 error shape with field codes |
| `accountable/guard.py` | the API only answers Accountable's own pages: local `Host`, same `Origin` for writes, JSON bodies only (spec §4) |
| `accountable/config.py` | settings read from the environment: `ACCOUNTABLE_DB_PATH` (default `data/accountable.db`), turned into a SQLAlchemy URL so a Postgres URL (Supabase) can replace it later |
| `accountable/db.py` | engine, the shared `MetaData`, `PRAGMA foreign_keys=ON` for SQLite only, a FastAPI dependency that gives each request one connection in one transaction, `create_all` |
| `accountable/clock.py` | `today()` and `now()` (UTC), the only place the backend reads the clock, so tests can fix it |
| `accountable/errors.py` | the 422 field-code error used by every area |
| `accountable/crm/__init__.py` | the CRM area's `router`, which includes the routers of the modules below |
| `accountable/crm/tables.py` | the five CRM tables (§2) on the shared `MetaData` |
| `accountable/crm/stages.py` | stage codes, usual probabilities, open/closed stages, expected revenue (R4), `is_late` (R5); `GET /api/meta` |
| `accountable/crm/organizations.py` | models, list with counts and open pipeline value, create, detail, update, delete-impact, delete modes `all` and `keep` |
| `accountable/crm/contacts.py` | models, list (`?status=`), create, detail with timeline, update, delete-impact, delete modes `delete` and `keep` (concerns 9 and 10) |
| `accountable/crm/deals.py` | models, list with names, expected revenue and late flag, create, detail with timeline, update, delete-impact, delete, `apply_stage_change` (R2, R3) used by both update and move, the close date of closed deals (R2b), pipeline reorder and `POST /move` (R8) |
| `accountable/crm/activities.py` | models, create (R6), update, delete; the "delete activities left with no link" query that the three delete paths share |
| `accountable/crm/timeline.py` | deal and contact timelines (R9, concern 8); a module of its own because it reads activities, stage changes and deals together |
| `accountable/crm/dashboard.py` | `GET /api/dashboard`: hero figures, monthly won series, stage columns, funnel (concern 15), follow-up groups, recent activity |
| `accountable/crm/seed.py` | CRM sample data relative to today (§9, concern 6) |
| `accountable/seed.py` | `python -m accountable.seed`: empties and refills every table in one transaction by calling each area's seed (only `crm` for now) |
| `tests/conftest.py` | temporary database per test, `TestClient`, fixed clock, small factories |
| `tests/crm/test_*.py` | see [Proof](#proof); later areas get their own `tests/<area>/` folder |

Delete logic stays with the record being deleted: what happens when you delete an organization is in `organizations.py`, next to everything else about organizations. Each delete-impact count and its delete use the same queries, so the dialog's counts always match what happens.

### Frontend (`frontend/`)

| File | Purpose |
|---|---|
| `package.json`, `tsconfig*.json`, `vite.config.ts`, `index.html` | Vite + React + TypeScript; `/api` proxied to `127.0.0.1:8000`; Vitest config |
| `src/main.tsx`, `src/App.tsx` | router, TanStack Query provider, toasts, font imports |
| `src/styles/tokens.css`, `src/styles/global.css` | brand tokens (§8), base styles, focus rings |
| `src/i18n/en.ts` | every user-facing string |
| `src/i18n/formats.ts` | number format per language (English only) |
| `src/i18n/index.ts` | `t(key, params)` with typed keys |
| `src/lib/format.ts` | `formatDate`, `formatDateTime`, `formatMoney`, `formatMoneyShort`, `formatPercent`, `formatRelative` |
| `src/lib/parse.ts` | `parseAmount` (concern 4), `parseDate` (`YYYY/MM/DD`) |
| `src/lib/deals.ts` | `isLate`, `expectedRevenue`, column and board totals, local optimistic move |
| `src/lib/api.ts`, `src/lib/types.ts` | typed API client and TanStack Query hooks |
| `src/components/AppShell.tsx`, `NavRail.tsx`, `PageHeader.tsx`, `Panel.tsx` | layout (§6.1) |
| `src/components/DataTable.tsx` | TanStack Table wrapper: search, 3-state sort, count, row actions, empty states (§6.3) |
| `src/components/Drawer.tsx`, `ConfirmDialog.tsx`, `ChoiceCards.tsx`, `Toast.tsx` | drawer, confirmation with radio-card choices, toasts |
| `src/components/fields/` | `TextField`, `TextArea`, `SearchSelect`, `Segmented`, `MoneyField`, `PercentField`, `DateField` (react-day-picker), `DateTimeField` |
| `src/components/StagePill.tsx`, `StatusPill.tsx`, `LatePill.tsx`, `Avatar.tsx` | pills and initials |
| `src/components/Timeline.tsx`, `StageStepper.tsx` | §6.5 |
| `src/forms/OrganizationForm.tsx`, `ContactForm.tsx`, `DealForm.tsx`, `ActivityForm.tsx` | §6.4 |
| `src/forms/DeleteOrganization.tsx`, `DeleteContact.tsx`, `DeleteDeal.tsx`, `DeleteActivity.tsx` | §5 dialogs |
| `src/pages/Dashboard.tsx` + `src/pages/dashboard/` | `Hero`, `RevenueChart`, `PipelineByStage`, `Funnel`, `FollowUps`, `RecentActivity` |
| `src/pages/Organizations.tsx`, `Contacts.tsx`, `Deals.tsx` | tables |
| `src/pages/OrganizationPage.tsx`, `ContactPage.tsx`, `DealPage.tsx` | record pages |
| `src/pages/Pipeline.tsx` + `src/pages/pipeline/` | `Summary`, `Board`, `Column`, `DealCard` |
| `src/**/*.test.ts(x)` | see [Proof](#proof) |

### End to end (`e2e/`)

| File | Purpose |
|---|---|
| `e2e/fixtures.ts` | reseeds the test database before each test, collects console errors and fails on any |
| `e2e/*.spec.ts` | see [Proof](#proof) |

### Docs

| File | Purpose |
|---|---|
| `docs/STATUS.md` (changed) | prerequisites (Node.js 24+, uv, Chrome), first run `npm install && npm run dev`, later runs `npm run dev`, `npm run seed`, `npm test`, in plain words; progress after each phase |

`README.md` stays as it is.

---

## Order of work

Backend first, so the frontend is built against a tested API; then the frontend foundations every screen shares; then the screens, simplest first; the pipeline and dashboard last, as they depend on everything else.

### Phase 0: Scaffolding and commands

1. Root `package.json` with the workspace and scripts; `pyproject.toml` and `uv.lock`; Vite React TypeScript app in `frontend/`.
2. `scripts/dev.mjs`: `uv sync`, then `concurrently` runs uvicorn on `127.0.0.1:8000` and Vite on `localhost:5173`, opens the browser once Vite is ready. No shell-specific syntax.
3. FastAPI app (`main.py`, `config.py`) with a `GET /api/meta` placeholder; database path from `ACCOUNTABLE_DB_PATH`.
4. `scripts/test.mjs` and `playwright.config.ts` (Chrome channel, ports 8100/5273, database in a temp folder, starts both servers itself).
5. One placeholder test per runner (pytest, Vitest, Playwright: the page loads and calls `/api/meta`).

**Checkpoint:** `npm install && npm run dev` opens a page that shows the stages from `/api/meta`; `npm test` runs the three runners and passes; it still works while `npm run dev` is running.

### Phase 1: Data model, rules and CRUD API

1. `db.py`, `clock.py`, `errors.py`; `crm/tables.py` with the five tables (§2) and their foreign keys.
2. `crm/stages.py`: stages, probabilities, R4, R5, and `GET /api/meta` moved here from Phase 0.
3. `crm/organizations.py`, `crm/contacts.py`, `crm/deals.py`, `crm/activities.py`: models, list, create, detail, update, with 422 field codes (`required`, `invalid_email`, `invalid_amount`, `out_of_range`, `missing_link`). Lists include the computed fields (counts, names, open pipeline value, expected revenue, late flag). Deal create writes the `from_stage = null` row and puts the deal at the top of its column. Deal update applies R2 when the stage changes, R3 otherwise. Activity create applies R6.
4. In `crm/deals.py`: the reorder and `POST /api/deals/{id}/move` (R2 + R8, with `today` sent by the frontend), returning every changed deal.
5. `crm/timeline.py`: deal and contact timelines (R9, concern 8, no duplicates).

**Checkpoint:** backend unit tests for R1–R9 pass.

### Phase 2: Deletion, dashboard and sample data

1. Deletion in each record's module: `delete-impact` counts and every mode for organization (`all`, `keep`), contact (`delete`, `keep`), deal and activity, following concerns 9 and 10, each in one transaction; the shared "delete activities left with no link" query in `crm/activities.py`.
2. `crm/dashboard.py`: hero figures, 12 monthly won points up to the current month, open stage columns, funnel over deals created in the last 12 months, follow-up groups (Overdue, Today, Next 14 days, Later), 10 latest activities and stage changes.
3. `crm/seed.py` and `accountable/seed.py`: §9 data built relative to today, with consistent stage histories, positions 0..n-1 per column, Won main contacts as customers. Seeding empties the tables inside a transaction rather than deleting the file, so it works while the app runs (and on Windows, where an open file can't be deleted). The app seeds on start when the database file is new.
4. `npm run seed` wired up.

**Checkpoint:** deletion, dashboard and seed tests pass; `npm run seed` while `npm run dev` runs, then a reload of `/api/dashboard`, shows fresh data.

### Phase 3: Frontend foundations

1. `tokens.css`, `global.css`, bundled fonts through `@fontsource` (concern 1), lucide icons.
2. `i18n` (`en.ts`, `formats.ts`, `t()`), `format.ts`, `parse.ts`, `deals.ts`.
3. `api.ts` with TanStack Query hooks and cache invalidation after every write.
4. App shell: navigation rail, page header, panels, routes for every page (empty pages for now), toasts.
5. Shared components: `DataTable`, `Drawer` (with "Discard changes?"), `ConfirmDialog` with `ChoiceCards`, every field in `fields/` (including `DateField` with `YYYY/MM/DD` and `MoneyField`), pills, avatar.

**Checkpoint:** frontend unit tests for formats, parsing, deal helpers and i18n keys pass; every route renders in the shell with no console error.

### Phase 4: Tables, forms and deletion dialogs

1. Organizations, Contacts (with the status filter and counts) and Deals tables (§6.3), with search, sort, count and empty states; default sort on Deals.
2. The four forms in the drawer (§6.4), with field errors from the 422 codes, the stage-to-probability fill on the deal form (concern 12), the organization and contact helpers (concern 16).
3. Delete dialogs (§5) using `delete-impact`; toast and return to the table after a delete.

**Checkpoint:** a person can add, search, sort, edit and delete every kind of record from its table; e2e tests for tables and deletion pass.

### Phase 5: Record pages, timelines and activities

1. Organization, contact and deal pages (§6.5), with linked records and "Add" buttons that prefill the form.
2. `Timeline` with icons, follow-up chips, mark done, edit and delete for activities; "Log activity" from contacts and deals.
3. `StageStepper` on the deal page, using the move endpoint (same rules as the board).

**Checkpoint:** e2e tests for record pages, timelines and activities pass.

### Phase 6: Pipeline

1. Summary panel and stacked bar; six equal columns with headers, totals, "+" button; Won and Lost show the 5 latest with "Show N more".
2. Cards with late styling; search filter on the board.
3. `@dnd-kit` multi-container sortable with pointer and keyboard sensors, drag overlay with tilt, faded origin, "Drop here" slot; optimistic update through `deals.ts`, totals recomputed from local state, rollback and toast on failure; Won/Lost toasts.
4. Adding a deal from a column.

**Checkpoint:** pipeline e2e tests pass, including after a reload; the page matches `docs/mockups/d-pipeline.png` by eye.

### Phase 7: Dashboard

1. Hero with headline figure and 2 × 2 grid.
2. Revenue won line chart (Recharts, `type="linear"`, area gradient, highlighted current month, custom ticks and tooltip).
3. Pipeline by stage columns, funnel, follow-ups list with mark done and fade, recent activity.
4. Empty states for each panel.

**Checkpoint:** dashboard e2e tests pass; the page matches `docs/mockups/d-dashboard.png` by eye.

### Phase 8: Finish and hand-off

1. Full `npm test` from a clean clone (`npm install && npm test`).
2. Compare every screen with mockup D and the brand skill using Playwright screenshots; fix differences.
3. Walk through every section and action as a salesperson in Chrome (success criterion 10), with the console open.
4. `docs/STATUS.md`: how to run, what's done, anything left over.

**Checkpoint:** every success criterion in `docs/intent.md` met; `npm test` green.

---

## Risks

| Risk | Why it matters | Mitigation |
|---|---|---|
| **Cross-platform commands** | `npm run dev` must work on Mac, Linux and Windows with one command. Shell syntax, env vars and opening a browser differ. | Node scripts in `scripts/` instead of shell one-liners; `concurrently` with `--kill-others`; `open` via a small package; env vars passed through Node, never `VAR=x cmd`. |
| **Pipeline drag and drop** | Multi-column sortable with exact drop index, optimistic totals and rollback is the hardest UI. Won and Lost show only 5 cards, so the visible index differs from the real position. | Use dnd-kit's documented multi-container pattern; keep the board state in one reducer in `deals.ts`, unit-tested; translate visible index to real index before calling `/move`; backend reorders both columns in one transaction and returns the changed deals, which replace local state. |
| **Drag tests are flaky** | Playwright and dnd-kit pointer sensors need intermediate mouse moves. | A helper that moves the mouse in steps and waits for the "Drop here" slot; also cover the keyboard sensor, which is deterministic. |
| **"Today" and time zones** | Close dates, late deals, overdue follow-ups and the 12-month window all depend on today; tests run on any date. | One `today()` in `clock.py` that tests can fix; the frontend sends its local date to `/move`; backend tests use a fixed date including month and year boundaries (Jan 1st, Dec 31st, a 1st of the month). |
| **Seed on edge days** | "At least one win each month" and "2 follow-ups due today" must hold whatever the run date, including the 1st of a month. | Seed builds dates from today with clamping; a seed test runs it for several fixed dates and checks every §9 guarantee. |
| **Deletion edge cases** | Concerns 9 and 10 make deletes cross several tables; a mistake loses or orphans data. | Each delete lives with its record and runs in one transaction; the "orphaned activities" rule is one shared query in `crm/activities.py`; a test per mode with records linked across organizations, checking every remaining row; `delete-impact` and the delete share the same queries so the dialog counts match what happens. |
| **Funnel and dashboard figures** | Wrong numbers on the showcase screen undermine trust. | Figures computed only in the backend, tested against hand-computed values on a small fixed data set. |
| **Seeding while the app runs** | Deleting the SQLite file under a running server fails on Windows and confuses the server elsewhere. | `npm run seed` empties and refills tables in one transaction; no file delete. |
| **Tests touching real data** | The intent forbids tests changing the user's data. | Every runner sets `ACCOUNTABLE_DB_PATH` to a temp file; e2e uses its own ports so it can run next to `npm run dev`. |
| **Hard-coded English** | Translation readiness requires no literals in components. | All text via `t()`; a Vitest test checks every key used exists in `en.ts`; review components for literals at each checkpoint. |
| **Offline** | Fonts or any CDN call would break offline use. | `@fontsource` packages; no external URLs in `index.html` or CSS; e2e checks no request leaves `localhost`. |
| **Looks generic** | Criterion 9 asks for sharp, modern, on-brand screens matching mockup D. | Build from the mockup's HTML values (sizes, spacing, colors); screenshot comparison at the end of phases 6, 7 and 8. |
| **Amount and date input** | Lenient parsing (concern 4) and a custom date field are easy to get subtly wrong. | Table-driven unit tests for `parseAmount` and `parseDate`; e2e enters a value with separators and a date by typing and by picker. |

---

## Proof

`npm test` runs all three suites below and fails if any test fails. Every suite uses its own temporary database.

### Backend unit tests (pytest, `backend/tests/crm/` and `backend/tests/`)

- `test_meta.py`: stages, usual probabilities, statuses, activity types, today's date.
- `test_validation.py`: each record saves with only its required fields; missing name, stage or value returns 422 with `required`; bad email returns `invalid_email`; negative or huge value and probability out of 0–100 rejected; an id beyond SQLite's integers gets a 422, not a crash; activity with neither contact nor deal rejected (R1).
- `test_crud.py`: create, read, update and list each record; list fields (contact and deal counts, open pipeline value, organization and contact names, expected revenue, late flag); `?status=` filter; 404 on unknown ids; changes persist across a new engine on the same file.
- `test_stage_change.py`: R2 for both the form and `/move`: stage-change row written; probability reset to the usual one; manual probability in the same form save kept; close date set to the given today on Won and Lost; main contact becomes customer on Won; nothing happens to the contact on Lost or with no main contact; moving out of Won/Lost keeps the close date and the contact status (concern 11); deal creation writes a `from_stage = null` row.
- `test_manual_probability.py`: a hand-set probability survives saves that don't change the stage (R3).
- `test_closed_dates.py`: a Won or Lost deal can't lose its close date or get one after today, and keeps counting in the dashboard (R2b); a today sent by the frontend is never later than the backend's.
- `test_ordering.py`: move within a column up and down, across columns, to the top, to the end; positions stay 0..n-1 in both columns; new deal and form stage change go to the top; `/move` returns every changed deal (R8).
- `test_rules.py`: expected revenue (R4); late only when open with a past close date, never without a date, never on Won/Lost (R5).
- `test_activities.py`: activity on a deal takes the deal's main contact (R6), keeps it when the main contact later changes (concern 8); mark done; edit; delete.
- `test_timeline.py`: deal timeline has its activities and stage changes, newest first; contact timeline adds the activities and stage changes of deals they are currently main contact for, with no duplicates; creation rows not shown (R9).
- `test_deletion.py`: organization with nothing linked; `mode=all` deletes its contacts, deals and their activities and keeps another organization's deal whose main contact was deleted (concern 9); `mode=keep` unlinks contacts and deals; contact always deletes its own-only activities; `deals=delete` and `deals=keep`; activity linked to the contact and a kept deal stays on the deal (concern 10); deal delete removes its activities and stage changes; `delete-impact` counts equal what each delete removes.
- `test_dashboard.py`: on a fixed data set and fixed today: monthly won values and counts for exactly 12 months ending with the current month; won this month and change from last month; won in 12 months; win rate; open pipeline and expected revenue; stage columns; funnel reach per stage, including lost deals and deals created at a later stage; follow-up groups; 10 latest entries in order; a deal moved to Won and a new follow-up show on the next call.
- `test_guard.py`: another `Host` gets 400, a write from another `Origin` 403, a body not sent as JSON 415 (spec §4).
- `test_db.py`: every request is one transaction from its first read, a write holds the write lock, the tests never see a database URL, and a SQLite file in a new folder gets that folder.
- `test_seed.py`: for several fixed run dates (a mid-month day, the 1st of a month, January 1st): counts per §9; every stage, status and activity type present; at least one win in each of the 12 months; 3–4 late deals; 4 overdue, 2 today, 6 in 14 days, 3 done follow-ups; Won main contacts are customers; stage histories consistent; positions 0..n-1; reseeding twice gives a clean data set.

### Frontend unit tests (Vitest, next to the files they test)

- `format.test.ts`: `formatDate('2026-12-15')` → `2026/12/15`; date-time in 24-hour local time; `formatMoney` with and without cents, zero, large values; short amounts `$50k`, `$1.2M`; percentages.
- `parse.test.ts`: `parseAmount` accepts `12500`, `12,500`, `12 500`, `$12,500.50`, `12500,5`, rejects letters and three decimals, returns cents; `parseDate` accepts `2026/12/15`, rejects impossible dates.
- `deals.test.ts`: `isLate` on the same cases as the backend; column and board totals and expected revenue; the optimistic move reducer, including rollback and the visible-to-real index mapping in a collapsed Won column.
- `i18n.test.ts`: every key passed to `t()` in `src/` exists in `en.ts`; every stage, status and activity type code has a label.
- `DataTable.test.tsx`: search across the listed columns, case-insensitive; 3-state sort with numbers and dates sorted as such; "3 of 24" count.
- `MoneyField.test.tsx`, `DateField.test.tsx`: reformat on blur; picker and typing agree.
- `DealForm.test.tsx`: picking a stage fills the probability; a typed probability is kept; picking a contact fills an empty organization.
- `ActivityForm.test.tsx`: a bad time says so, and correcting it clears the error.
- `SearchSelect.test.tsx`: Enter picks the first match of typed text; Enter without typing keeps the value and submits the form; the arrows can still pick "No organization".
- `DeleteDeal.test.tsx`: the dialog says when the linked records can’t be checked or the deal no longer exists, and Delete stays off.

### End-to-end tests (Playwright, installed Chrome, `e2e/`)

Each test starts from freshly seeded data and fails on any console error.

- `launch.spec.ts`: the app opens on the dashboard with sample data; every section in the rail opens and shows data; no request leaves `localhost` (criteria 1, 10).
- `organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts`: add a record with only required fields and with every field; find it by search; sort by each column type; edit it; delete it after the dialog; each change survives a reload (criterion 2). Contacts: the status filter and its counts, and a filter with no match (criterion 4).
- `delete-choices.spec.ts`: organization "delete everything" and "delete only", contact "delete deals" and "keep deals", with linked records checked afterwards in their tables and pages; confirm disabled until a choice is made; a delete refused because the linked records changed keeps the dialog open with the new counts; a record already deleted says so (criterion 3).
- `record-pages.spec.ts`: each record page shows its linked records; "Add" from an organization prefills the form (criterion 4).
- `pipeline.spec.ts`: drag a card to another column, check stage and probability on the card and in the Deals table; drag within a column, higher and lower; drop into Won at a chosen place and reorder inside it, and both stay after a reload; board and column totals change at once; reload and the card is where it was dropped; drag to Won: close date is today, the contact is a customer, the toast and the timeline entry appear; drag to Lost; keyboard drag; add a deal from a column and see it at the top at that stage; late cards show the Late pill (criterion 5).
- `activities.spec.ts`: log a note, call and email on a contact and a deal; newest first; a deal activity shows on its main contact's timeline; stage changes appear in both timelines; a follow-up shows on the dashboard in the right group and leaves when marked done; edit and delete an activity (criterion 6).
- `dashboard.spec.ts`: the line chart, bar chart and funnel render; hero figures match what the API returns; mark a deal Won and see the figures change; 12 month labels ending with the current month (criterion 7).
- `formats.spec.ts`: dates read `YYYY/MM/DD` and amounts `$12,500` in tables, cards, pages, forms, chart tooltips; typing `12 500,50` in the value field saves `$12,500.50` (criterion 8).
- `reset.spec.ts`: change data, run the seed command, reload, the sample data is back (criterion 2).

### By hand

- Screenshots of the dashboard and pipeline compared with `docs/mockups/d-dashboard.png` and `d-pipeline.png`, and every other screen checked against the brand skill (criterion 9).
- A person uses every section and every action in Chrome, as a salesperson would, with the console open and no errors (criterion 10). This happens before the MVP is called done.
