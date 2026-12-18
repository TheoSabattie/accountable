# Status

The MVP is built and every automated test passes. One step is left before it can be called done: a person using it end to end in Chrome (success criterion 10, see [What's left](#whats-left)).

## How to run Accountable

### What you need first

Install these once:

- **Node.js 24 or later**, from [nodejs.org](https://nodejs.org)
- **uv**, the Python tool, from [docs.astral.sh/uv](https://docs.astral.sh/uv/getting-started/installation/)
- **Google Chrome**, for the end-to-end tests
- **gitleaks**, for `npm run check`: `brew install gitleaks` on a Mac, or from [its releases page](https://github.com/gitleaks/gitleaks/releases)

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

### Checking the code

```
npm run check
```

This checks the formatting, the code rules, the types and that no secret is in the code, then runs every test, and says "All checks passed" or which ones failed. `npm run check:quick` does the same without the end-to-end tests, in under a minute. `npm run format` fixes the formatting.

Each `git commit` also formats the staged files and checks the code rules, the types and the staged files for secrets, in about five seconds, without the tests (`lefthook.yml`, installed by `npm install`). `git commit --no-verify` skips it.

## Progress

### Before the build

- `docs/changes/mvp/intent.md` clarified after an interview (2026/12/15): delete behaviour, stage probabilities, close dates on Won/Lost, timelines, language and formats, required fields.
- `docs/spec.md` written (2026/12/15), with 18 concerns and decisions reviewed with the owner the same day.
- Mockups A, B and C, then D from the owner's feedback, in `docs/mockups/` (2026/12/15). Mockup D selected.
- `docs/changes/mvp/plan.md` written (2026/12/16): nine build phases, risks, and the tests that prove each success criterion.

### The build (2026/12/16), following `docs/changes/mvp/plan.md`

- **Phase 0, scaffolding:** npm workspace, `pyproject.toml` and `uv.lock`, Vite + React + TypeScript app, `npm run dev`, `npm run seed`, `npm test` as Node scripts so they work on Mac, Linux and Windows. Checkpoint met.
- **Phase 1, data model and API:** the five tables, rules R1 to R9 in the backend, CRUD for every record, the pipeline move, the timelines. Checkpoint met.
- **Phase 2, deletion, dashboard, sample data:** every delete mode with `delete-impact` counts from the same queries, the dashboard figures, the seed relative to today (checked for a mid-month day, the 1st of a month, January 1st, February 29th and December 31st). Checkpoint met, including `npm run seed` while `npm run dev` runs.
- **Phase 3, frontend foundations:** brand tokens, bundled fonts, `t()` with all text in `frontend/src/i18n/en.ts`, formats in one place, the API client, the app shell and shared components. Checkpoint met.
- **Phase 4, tables, forms, delete dialogs.** Checkpoint met.
- **Phase 5, record pages, timelines, activities, stage stepper.** Checkpoint met.
- **Phase 6, pipeline:** drag and drop with the mouse and the keyboard, optimistic totals, rollback with a toast if a move fails, Won/Lost toasts. Checkpoint met; the page matches `docs/mockups/d-pipeline.png` by eye.
- **Phase 7, dashboard:** hero, revenue line chart, pipeline by stage bar chart, funnel, follow-ups, recent activity. Checkpoint met; the page matches `docs/mockups/d-dashboard.png` by eye.
- **Phase 8, finish:** `npm install && npm test` passes from a clean copy of the project: 113 backend tests, 78 frontend tests, 28 end-to-end tests at the time (124, 84 and 29 after the second review). Every screen was screenshotted and compared with mockup D and the brand.

### Mockup comparison (2026/12/16)

The dashboard and pipeline were screenshotted at 1440 px with Playwright and compared with `docs/mockups/d-dashboard.png` and `d-pipeline.png`. Fixed: page padding and gaps (20/28 px, 16 px between panels), the follow-up checkboxes (soft rounded squares), overdue follow-up dates in Raspberry (a later rule hid the colour), the revenue chart's $20k steps and its tooltip open on the current month at the top, the funnel's width, the stage chart's wider bars, and the smaller pipeline search box. Kept on purpose: the dashboard lists every follow-up due in the next 14 days, not 3 and "3 more", as the spec (concern 14) says.

### Fixes after the review (2026/12/16)

A review against `docs/REVIEW.md` found these, now fixed:

- **Deleting an organization with everything linked to it** kept too little: an activity on one of its deals that was also linked to a contact at another organization was deleted. It now stays on that contact (concern 9), and the dialog's count matches.
- **A save that failed for a reason other than a field** (the record deleted meanwhile, a server or network error) showed nothing. Every form now shows a toast.
- **The dashboard's expected revenue** reads "from $394,500 in 17 open deals", as the spec says.
- **The pipeline** sends moves one after the other and refetches only once none is in flight, so two quick moves no longer undo each other on screen. A card dropped below the five shown in Won or Lost opens the column, so it stays in sight.
- **Follow-ups:** Overdue, Today and Next 14 days always show with their count, even at 0. "Mark done" in a timeline says when it fails.
- **Smaller points:** "from 1 deal" in the revenue chart; a website typed as `HTTPS://…` links correctly; an activity dated in the future shows its date, not "just now"; a record address with a bad id says "not found"; an activity created without a follow-up date is never marked done; the last English text in components moved to `en.ts`; `npm run dev` exits with an error code when the backend or frontend fails.
- **Tests:** a backend test for the case above, an i18n test for keys built at run time, and end-to-end tests that now check the ascending sort on amounts, log all three activity types on both a contact and a deal, check the hero line, and check the toast on a failed save.

### Second review (2026/12/16)

A second review against `docs/REVIEW.md` (bugs, security, spec and plan) found these, now fixed:

- **Important, security:** the backend answered any `Host` header, so a website using DNS rebinding could read and change every record through `127.0.0.1:8000`.
- **Important, security:** any website could create or move records with a cross-site `POST` sent with no `Content-Type` (FastAPI reads it as JSON, and the browser sends it without asking first).
- **Important, bug:** a request's reads ran outside its transaction (the SQLite driver only starts one at the first write), so two writes at once could leave gaps or duplicates in a pipeline column's positions (spec §3 asks for one transaction per request).
- **Nit:** the funnel's 12-month window started at midnight UTC instead of local midnight.
- **Nit:** pressing Enter in a search select that matched nothing threw an error.
- **Nit:** a delete dialog whose linked-record check failed said "Checking linked records…" forever.
- **Nit:** the frontend held its own copy of the usual stage probabilities instead of reading `GET /api/meta` (spec §3).
- **Nit:** this file gave out-of-date test counts and said the follow-up groups always show, which they didn't when there were no follow-ups at all.

How they were fixed:

- **The API only answers Accountable's own pages** (`backend/accountable/guard.py`): a `Host` other than `localhost`, `127.0.0.1` or `::1` gets a 400; a write whose `Origin` isn't the page's own gets a 403; a body not sent as `application/json` gets a 415. The Vite proxy now keeps the browser's `Host` header so the page's own writes match.
- **Every request is one transaction from its first read:** SQLAlchemy starts the transaction itself, and a request that writes starts it with `BEGIN IMMEDIATE`, so two writes run one after the other.
- **The funnel's window** starts at local midnight, converted to UTC.
- **The search select** does nothing on Enter when nothing matches.
- **Delete dialogs** say when the linked records can't be checked, or that the record no longer exists, and Delete stays off.
- **The deal form and the pipeline** read the usual probabilities from `GET /api/meta`, loaded when the app opens.
- **Follow-ups:** Overdue, Today and Next 14 days now always show with their count; with none at all, a hint to add one shows below them.
- **Tests:** backend tests for the host, origin and JSON checks, for the transaction and the write lock, and for the funnel window in another time zone; frontend tests for the search select, the delete dialog's failed check and the probabilities from meta. `npm test` passes: 124 backend tests, 84 frontend tests, 29 end-to-end tests.

Left as it is: while a card is moved within its own column, its old place shows the "Drop here" slot rather than a faded copy. A faded copy there would take room in the same list the card is moving through, which dnd-kit's sorting can't account for. The spec (§6.6) now says so.

### Third review (2026/12/16)

A third review against `docs/REVIEW.md` (bugs, security, spec and plan) found these:

- **Important, bug:** a Won or Lost deal could lose its close date (cleared in the form) or get one in the future, and then dropped out of every revenue figure (hero, win rate, revenue chart, Won/Lost column total) while still counted in its column.
- **Important, spec:** Won and Lost showed their first 5 cards by board position, not their 5 most recently closed deals (spec §6.6): after a drop into Won at the third place, or a reorder inside Won, the 5 shown were no longer the most recent.
- **Spec not updated:** the API guard (`guard.py`), the `delete-impact` endpoint for deals, a deal created straight in Won or Lost, the page spacing taken from mockup D and the drag placeholder inside a column were decided during the build but not written into `docs/spec.md`.
- **Spec:** the funnel was drawn by hand in SVG with hard-coded colours, though the spec says "Charts: Recharts".
- **Nit:** the tests only set `ACCOUNTABLE_DB_PATH`, so an exported `ACCOUNTABLE_DATABASE_URL` would have sent them, and the e2e reseed, to that database.
- **Nit:** the Won and Lost column headers showed the deal count of all time next to the value of the last 12 months, and "Show N more · $X" added up hidden deals of all time.
- **Nit:** in the deal form, picking another stage then the original one again replaced a hand-set probability with the usual one, though the stage didn't change.
- **Nit:** two quick moves of the same card: the answer to the first briefly put the card back where the first move left it.
- **Nit:** this file described the second review's fixes as done while they were not yet committed.

How they were fixed:

- **Close date of a closed deal (new rule R2b in the spec):** a Won or Lost deal saved with no close date gets `required`, and with a date after today `future_close_date` ("A won or lost deal can't close after today."). A deal created in Won or Lost with no date still closes today.
- **Won and Lost** list their deals most recently closed first, whatever their board positions, so the 5 shown are the latest closes. A card dropped on Won or Lost goes to the top, and a reorder inside them changes nothing (R8 in the spec now says so).
- **Won and Lost headers** count the deals of the last 12 months, like their total. "Show N more · $X" still gives the hidden cards and their value.
- **The funnel** is a Recharts `FunnelChart`, coloured from the stage tokens.
- **`docs/spec.md` and `docs/changes/mvp/plan.md`** now describe the API guard, the deal `delete-impact` endpoint, a deal created straight in Won or Lost, the spacing from mockup D, and the drag placeholder inside a column.
- **The tests** drop `ACCOUNTABLE_DATABASE_URL` (pytest's `conftest.py`, `playwright.config.ts` and the e2e servers), so they only ever use their own database.
- **The deal form** gives back the deal's own probability when its own stage is picked again.
- **The pipeline** applies a move's answer only when no later move was made since; otherwise the refetch once all moves are saved settles the board.
- **Found while testing the fixes, a flaky end-to-end test:** an activity logged "now" is timed to the minute, so a stage change made in the first second of that minute had the same time and showed below it. On the same second, timelines and recent activity now put the stage change first.
- **Tests:** `test_closed_dates.py` (R2b), a test that the backend tests never see a database URL, a backend test for the same-second order, a frontend test for the Won/Lost order and one for the form's probability. `npm test` passes: 134 backend tests, 86 frontend tests, 29 end-to-end tests.

### Fourth review (2026/12/16)

A fourth review against `docs/REVIEW.md` (bugs, security, spec and plan) found these. Security had no finding.

- **Important, bug:** in a search select (organization or contact), pressing Enter without typing picked the first row, "No organization" or "No contact", so the field was emptied and the form not saved. For example: "Add deal" from an organization page, type the name, Tab to Organization, Enter.
- **Important, intent:** a card dropped on Won or Lost always went to the top, and a reorder inside them changed nothing, though success criterion 5 says a card dropped anywhere in a column stays there after a refresh. The third review's fix had changed R8 and §6.6 in the spec to match the code, against the intent.
- **Nit, bug:** a huge amount or id (e.g. `value_cents` of 10^19) gave a 500 instead of a field error.
- **Nit, bug:** the "not after today" check on a closed deal's close date trusted the browser's date, while the dashboard uses the server's. A date one day ahead passed the check but counted in no figure until the next day, though R2b says it always counts.
- **Nit, bug:** in the activity form, a bad time said "Enter a date like 2026/12/15", and the error didn't clear when the date or the time was corrected.
- **Nit, bug:** the contacts table showed "no contacts yet" when a status filter matched nothing, though there were contacts.
- **Nit, bug:** every failed delete said "save failed", even when the record was already gone or its linked records had changed. The delete dialog could also show the counts from its last opening for a moment, with Delete on.
- **Nit, security:** the sample websites and email domains (`kestrelbank.com`, `mail.com`…) could belong to real companies, and the app shows them as links.
- **Nit, plan:** `plan.md` didn't list the newest tests, and its opening line said the repo held no code.
- **Nit, bug:** an `ACCOUNTABLE_DATABASE_URL` pointing at a SQLite file in a missing folder failed to open: the backend created the default `data/` folder instead.

How they were fixed:

- **Search select:** Enter picks a row only once the user has typed or used the arrows. Otherwise it closes the list, keeps the value and submits the form.
- **Won and Lost** keep their cards in board order, like every column: a card dropped in them stays where it was dropped, after a reload too. The sample data still starts them most recently closed first. A card dropped below the 5 a collapsed column shows opens it. R8 and §6.6 in the spec say so again, as the intent asks.
- **Huge numbers:** a deal value above $10 trillion gets `invalid_amount`, and an id beyond SQLite's integers (in a body or an address) gets a 422.
- **Today:** the backend takes the frontend's today but never one later than its own, so a closed deal's date always counts on the dashboard.
- **Activity form:** a bad time says "Enter a time like 14:30.", and changing the date or the time clears the error.
- **Contacts:** a status filter with no match says "No contacts with this status." with a "Show all contacts" button.
- **Delete dialogs:** they fetch the linked records afresh at each opening, and Delete stays off while they load. A delete refused because the linked records changed keeps the dialog open, shows the new counts and says so. A record already gone says "This record no longer exists."; any other failure says "It was not deleted."
- **Sample data:** websites and email domains use the reserved `.example` name (`kestrelbank.example`). Run `npm run seed` to see them in an existing database.
- **`plan.md`** lists every test file, including the newest, and its opening line says when `guard.py` was added.
- **The database folder** is taken from the SQLite URL itself.
- **Tests:** a SQLite file in a new folder; search select (Enter without typing, form submit, arrows), the activity form's time error, Won keeping a dropped card after a reload, huge amounts and ids, the frontend's today being capped, the empty status filter, and both delete failures. `npm test` passes: 137 backend tests, 90 frontend tests, 33 end-to-end tests.

### Docs reorganized for future changes (2026/12/17)

- `docs/spec.md` now describes the whole product as it stands today, with the problem it solves, and is the first thing to read. It no longer defers to an intent. Its sections and numbers are unchanged, the "concerns" became "design decisions", the traceability table became its own acceptance criteria, and it now also covers what the four reviews added (API guard, limits on amounts and ids, `.example` sample domains, delete and form failures, search select keys).
- The MVP's `intent.md` and `plan.md` moved to `docs/changes/mvp/`. Each later change gets its own `docs/changes/<branch name>/` folder with its `intent.md` and `plan.md` (see `AGENTS.md`).
- `docs/REVIEW.md` also flags code that `docs/spec.md` doesn't describe.
- No code changed.

### CI (2026/12/17)

- **GitHub Actions** (`.github/workflows/ci.yml`): one job, `check`, on every push to any branch. It installs gitleaks and scans the history and the working tree first, so a leaked secret fails the run before anything else is installed. Then it installs Node 24 and uv (`astral-sh/setup-uv@v10.4.2`, latest uv) and runs `npm run check`, the end-to-end tests using the Google Chrome already on the runner. No secrets.
- When the run fails, it uploads the Playwright report (`playwright-report/`, plus the traces and screenshots in `test-results/`). Playwright writes that HTML report only in CI (when `CI` is set); locally it keeps the `list` reporter.

### Hooks (2026/12/17)

- **Pre-commit hook (lefthook):** formats the staged files (Prettier in `frontend/`, `ruff format` in `backend/`) and stages the result, then runs ESLint, `tsc`, `ruff check`, `ty` and gitleaks on the staged changes. No tests, so it stays at about five seconds. A partly staged file only has its staged part formatted and committed. `npm install` installs it through the root `prepare` script, as npm doesn't run lefthook's own install script.
- **Claude Code hooks** (`.claude/settings.json`, scripts in `scripts/hooks/`): when the agent finishes a turn, `npm run check:quick` runs and any failure goes back to the agent with the output of the failed steps. It blocks once: the next stop is let through, so it can't loop. Another hook blocks the agent from reading or editing `.env` and `.env.*` (but not `.env.example`), through its file tools and through shell commands that name the file. A shell command that merely mentions `.env`, even inside a text, is blocked too.

### Code checks: `npm run check` (2026/12/17)

- `npm run check` runs Prettier, ESLint (recommended JavaScript, TypeScript, React Hooks and accessibility rules, no warning allowed), `tsc`, `ruff format`, `ruff check`, `ty`, gitleaks on the history and the working tree (the git-ignored `.env` is allowed), then `npm test`. `npm run check:quick` skips the end-to-end tests; `npm run format` fixes the formatting. No function may go above a cyclomatic complexity of 15.
- Unit test coverage must be at least 80%. The frontend's is measured with istanbul: v8 left out the files no test imported, which made 39% look like 78%. It went from 39% to 99% statements and 96% branches (379 tests), with tests that render the whole app against a fake backend (`frontend/src/test/`). The backend's is 97%.
- What the checks found, fixed: the code formatted, imports sorted, `seed()` split into steps (same sample data), inserts return their id with `RETURNING`, typed dashboard figures, four form functions split up, keyboard handlers on interactive elements only, options in the search select focusable by script.
- Decided with the owner: a drawer puts focus on its first text field when it opens, instead of `autoFocus` on each form; the date picker's calendar focuses its chosen day. TanStack Table's call keeps one `eslint-disable-next-line` for `react-hooks/incompatible-library`, as the project doesn't use the React Compiler.
- A flaky end-to-end test (`formats.spec.ts` read the deals table before it loaded) now waits for it.
- Found and not fixed: on the pipeline, the screen reader message after a keyboard drop leaves out the column ("… dropped in , position 0."); `Modal` has a close branch that never runs.

### Dark mode (2026/12/18), following `docs/changes/dark-mode/plan.md`

- **Every color is a token** in `frontend/src/styles/tokens.css`: about 60 literal colors moved out of the three stylesheets and the two chart components. Light mode was screenshotted before and after on 13 screens (every section, the three record pages, drawer, date picker, dialog, menu, toast, a card mid-drag): identical pixel for pixel, apart from the new toggle and two hover tints that now share a token (the record rows' hover and the delete icon's hover), a change too small to see, accepted at review.
- **Dark values** in one `:root[data-theme='dark']` block, with `color-scheme: dark`. Inside the dashboard bars and funnel bands, text on Sea Green, Marigold and Coral is Midnight in dark mode.
- **Midnight panels** (owner's request after the first build): dark panels and cards take the rail's Midnight instead of black. No grey could then be 3:1 from both a Sea Mist Won and the panel, so Won turns white and Lost `#7D9095`; muted text and axis labels go to Sea Mist at 70% and field edges to `#7D9095` to keep AA; chart tooltips and toasts get the faint ring so they don't vanish on Midnight.
- **The mode:** `frontend/src/lib/mode.ts` (key `accountable.mode` in `localStorage`, light if storage is blocked), an inline script in `index.html` that applies it before the first paint, and a sun/moon toggle at the bottom of the rail.
- **Contrast exceptions**, decided with the owner: white text on Cerulean and Raspberry (brand rule, both modes), and the light mode's muted text, axis labels, Sea Mist field edges and Lost color, and light bar labels, kept as in mockup D. Each is checked against a floor in `tokens.test.ts` and listed in spec §8.
- **Tests:** `mode.test.ts`, `tokens.test.ts` (contrast in both modes, light and dark token sets matching, no color outside `tokens.css`), toggle tests in `AppShell.test.tsx`, and `e2e/dark-mode.spec.ts`. Screenshots in `docs/changes/dark-mode/`.
- **Harness improved** (`docs/IMPROVE.md`): `AGENTS.md` now asks to keep `spec.md` and `STATUS.md` true as decisions change, and lists the test patterns that broke in review; `docs/REVIEW.md` checks `STATUS.md`; `docs/IMPROVE.md` says where to look for repeated mistakes.
- **Review fixes:** the spec now says the timeline's stage-change icon takes the ink color (Sea Mist in dark mode) and lists `--on-stage-lost`; `intent.md` records the two accepted light hover tints; Won reads `var(--midnight)`; the color scan in `tokens.test.ts` ignores anchors and selectors (with a test of its own); the end-to-end tests no longer rely on Vite's file paths or exact chart colors (the first paint is checked when `<body>` appears); the keyboard tests no longer cap the number of Tabs.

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
