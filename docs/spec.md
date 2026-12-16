# Spec: the Accountable MVP

This spec turns `docs/intent.md` into requirements and a design for the MVP. The stack is in `docs/TECH_STACK.md`, the look in the `brand` skill (`.claude/skills/brand/SKILL.md`). Where this spec and the intent disagree, the intent wins and this spec gets fixed.

---

## Concerns and decisions

These are points where the intent was silent, ambiguous or in tension with another constraint. Each decision below was reviewed and confirmed by the owner on 2026/12/15, and this spec follows them.

1. **Fonts need the internet.** The brand takes its fonts from Google Fonts, but the app must work offline. *Decision:* bundle the three fonts with the frontend through the `@fontsource` packages (`@fontsource-variable/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource-variable/jetbrains-mono`). Same fonts, no network call.
2. **"One command" needs a first install.** `npm run dev` can only run after `npm install`, and it needs Node.js (24+) and uv installed. *Decision:* `docs/STATUS.md` lists the two prerequisites, then a single first-run command, `npm install && npm run dev`, and `npm run dev` on later runs. `npm run dev` runs `uv sync` itself, so Python packages never need a separate step, and opens the browser on the dashboard.
3. **Browser date fields don't show `2026/12/15`.** A native `<input type="date">` shows the date in the browser's locale. *Decision:* use a date picker (`react-day-picker`) behind a text field that shows and accepts `YYYY/MM/DD`, so dates look the same everywhere, forms included.
4. **Typing amounts.** Users will type amounts in many ways (`12500`, `12,500`, `12 500`, `12500.50`). *Decision:* the value field is lenient: it ignores spaces, the `$` sign and the current language's thousands separator, accepts the current language's decimal separator (at most two decimals), and reformats on blur. In English that means `12,500.50` and `12 500.50` both work; a comma followed by exactly one or two digits at the end (`12500,5`) is also read as decimals. Amounts are stored as integer cents to avoid rounding errors.
5. **"Today" and time zones.** Close dates, late deals and overdue follow-ups depend on today's date. *Decision:* timestamps (when an activity happened, stage changes, created and updated times) are stored in UTC and shown in the computer's local time. "Today" is the computer's local date: the frontend sends it when it matters (moving a deal to Won or Lost) and the backend uses the machine's local date otherwise. Date-only fields (close date, follow-up date) are calendar dates with no time zone.
6. **Sample data goes stale.** Fixed sample dates would make the dashboard empty a few months later. *Decision:* the seed builds every date relative to the day it runs (the last 12 months of wins and losses, upcoming close dates, follow-ups due soon and overdue). `npm run seed` always gives a fresh, alive data set.
7. **Six stages, five brand colors.** The brand gives five colors and reserves Raspberry for alerts, which the app needs for late deals and overdue follow-ups. *Decision:* the four open stages take the brand order (Sea Green, Marigold, Coral, Cerulean), Won is Midnight, Lost is a neutral grey (Sea Mist). Raspberry only ever means "late" or "overdue". See [Colors](#colors).
8. **Which contact an activity logged on a deal links to.** *Decision:* an activity logged on a deal is linked to the deal's main contact **at the time it is logged**, and keeps that link if the deal's main contact later changes. A contact's timeline also pulls in the activities and stage changes of the deals they are **currently** the main contact for, without showing an entry twice.
9. **Deleting an organization whose contacts are main contacts of other organizations' deals.** A contact belongs to one organization at most. Choosing "delete everything" deletes the organization's contacts and the organization's deals. A deal at another organization is never deleted this way: if its main contact is being deleted, it is kept with no main contact, and the confirmation dialog lists those deals. Activities linked only to deleted records are deleted; an activity still linked to a kept record stays, minus the deleted link.
10. **Deleting a contact when an activity links to both them and a kept deal.** The activity stays on the deal and loses its contact link. Only activities linked to the contact and nothing else (or to deals that are deleted with them) are deleted.
11. **Moving a deal out of Won or Lost.** *Decision:* the deal takes its new stage's usual probability and a stage-change entry is logged. Its close date stays as it is (the user can edit it), and its main contact's status is not changed back.
12. **Changing the stage in the deal form.** *Decision:* every stage change follows the same rules, whether it comes from dragging on the board or from the edit form: stage-change entry, new probability, close date on Won/Lost, customer status on Won. In the form, picking a stage fills the probability field with that stage's usual probability; the user can still type another value before saving, and that value is kept.
13. **Late deals.** *Decision:* a deal is late when it is open (not Won or Lost), has a close date, and that date is before today. A deal with no close date is never late.
14. **Upcoming follow-ups.** The intent doesn't say how far ahead "coming up" goes. *Decision:* the dashboard shows every follow-up not done, grouped as Overdue, Today, and Next 14 days, with a "Show later ones" link for the rest.
15. **The funnel needs history.** "How much value reaches each stage" means counting deals that passed through a stage, including those later lost. *Decision:* a deal reaches every stage up to the furthest one in its stage history (Lost doesn't count as a step; a deal created straight at a later stage counts as having reached the earlier ones). The funnel covers deals created in the last 12 months. The seed writes a consistent stage history for every deal.
16. **Deal organization and main contact can disagree.** *Decision:* allowed (a contact can move company), but the deal form helps: picking an organization lists its contacts first, and picking a contact with an organization fills an empty organization field.
17. **Amount format follows the language.** *Decision (changes the intent):* amounts are formatted per language. English, the only language in the MVP, shows `$12,500` and `$12,500.50`. French will show `12 500 $` when it is added. The format comes from a central formatting setting tied to the language, so a later "Settings" page can let the user pick another format; that page is not in the MVP. Dates stay `2026/12/15` in every language.
18. **Ports.** *Decision:* backend on `127.0.0.1:8000`, frontend on `localhost:5173` with `/api` proxied to the backend. Both bind to the local machine only.

---

## 1. Scope

In the MVP: Dashboard, Organizations, Contacts, Deals, Pipeline; four kinds of record (organization, contact, deal, activity) plus the automatic stage-change entries; realistic sample data; local persistence; a reset command; English text kept in one place.

Not in the MVP (from the intent): sign-in, accounts or several users; dark mode or phone layout; AI; email, calendar or phone integrations; currencies other than US dollars; languages other than English; reports beyond the dashboard; tags or custom fields; editing the stages or their probabilities; import or export.

The MVP targets Google Chrome on a laptop or desktop, from 1280 px wide.

---

## 2. Data model

SQLite, through SQLAlchemy Core. Ids are integers. Timestamps are UTC ISO 8601 strings (`2026-12-15T09:30:00Z`), shown in local time; dates are ISO dates (`2026-12-15`). Display formats are applied only in the frontend.

### organizations

| Column | Type | Rules |
|---|---|---|
| id | int | primary key |
| name | text | required, trimmed, not empty |
| website | text | optional |
| industry | text | optional, free text (the form suggests the industries already used) |
| notes | text | optional, multi-line |
| created_at, updated_at | timestamp | set by the backend |

### contacts

| Column | Type | Rules |
|---|---|---|
| id | int | primary key |
| name | text | required |
| email | text | optional, checked for a plausible email shape |
| phone | text | optional, free text |
| job_title | text | optional |
| organization_id | int | optional, references organizations, set to null when unlinked |
| status | enum | `lead`, `qualified`, `customer`; defaults to `lead` |
| created_at, updated_at | timestamp | |

### deals

| Column | Type | Rules |
|---|---|---|
| id | int | primary key |
| name | text | required |
| organization_id | int | optional |
| contact_id | int | optional, the main contact |
| stage | enum | required: `new`, `qualified`, `proposal`, `negotiation`, `won`, `lost` |
| value_cents | int | required, ≥ 0, US dollars |
| probability | int | 0–100; defaults to the stage's usual probability |
| close_date | date | optional while open (expected close date); required once Won or Lost (actual close date), and never after today (R2b) |
| position | int | order within its stage column on the pipeline (0 = top) |
| created_at, updated_at | timestamp | |

Usual probabilities, held in one backend constant and served to the frontend by `GET /api/meta`:

| Stage | New | Qualified | Proposal | Negotiation | Won | Lost |
|---|---|---|---|---|---|---|
| Probability | 5 | 20 | 40 | 70 | 100 | 0 |

Open stages are New to Negotiation. Closed stages are Won and Lost.

### activities

| Column | Type | Rules |
|---|---|---|
| id | int | primary key |
| type | enum | required: `note`, `call`, `email` |
| description | text | required, multi-line |
| occurred_at | timestamp | required; defaults to now in the form |
| follow_up_date | date | optional |
| follow_up_done | bool | defaults to false; only meaningful with a follow-up date |
| contact_id | int | optional |
| deal_id | int | optional |
| created_at, updated_at | timestamp | |

At least one of `contact_id` and `deal_id` must be set when the activity is created. An activity can end up with neither only if both linked records were deleted, and in that case it is deleted too (see [Deletion rules](#5-deletion-rules)).

### stage_changes

| Column | Type | Rules |
|---|---|---|
| id | int | primary key |
| deal_id | int | required, references deals, deleted with the deal |
| from_stage | enum, nullable | null for the deal's creation |
| to_stage | enum | |
| changed_at | timestamp | |

A row with `from_stage = null` is written when a deal is created, so the funnel knows the starting stage. Only rows with a `from_stage` appear in timelines, as "Moved from Proposal to Negotiation". The text is built in the frontend from the two stage codes, so it translates with the rest of the app.

---

## 3. Business rules

All rules run in the backend, inside one transaction per request, so the board, the tables and the dashboard always agree.

**R1 Required fields.** Organization: name. Contact: name. Deal: name, stage, value. Activity: type, description, occurred_at, and a contact or a deal. Everything else is optional, and a record saves with only its required fields.

**R2 Stage change.** When a deal's stage changes, by drag or by form:
1. a `stage_changes` row is written with the old and new stage and the current time;
2. the probability becomes the new stage's usual probability, unless the same form save sets another probability (concern 12);
3. if the new stage is Won or Lost, the close date becomes today;
4. if the new stage is Won and the deal has a main contact, that contact's status becomes `customer`;
5. the deal goes to the top of its new column on a form change, or where it was dropped on a drag.

A deal created straight in Won or Lost (with the "+" of those columns) follows steps 3 and 4: it closes today unless a close date is given, and a deal created in Won makes its main contact a customer.

**R2b Close date of a closed deal.** A Won or Lost deal always has a close date, and it is never after today (the computer's local date, concern 5), so it always counts in the dashboard and the Won/Lost columns. Saving one with no close date returns `required`; with a later date, `future_close_date`. An earlier date can be set by hand.

**R3 Manual probability.** A probability set by hand is kept on every save that doesn't change the stage.

**R4 Expected revenue** of a deal = value × probability / 100. Totals sum it over open deals.

**R5 Late deal.** Open, has a close date, close date before today.

**R6 Activity on a deal.** On creation, if `deal_id` is set and `contact_id` isn't, `contact_id` becomes the deal's main contact (if any).

**R7 Follow-up.** An activity with a follow-up date and `follow_up_done = false` is a task. It is overdue when the date is before today. Marking it done removes it from the dashboard; it stays in the timeline, shown as done.

**R8 Pipeline order.** Each stage column has its own `position` sequence. A move sends the target stage and the index where the card was dropped; the backend reorders both columns (old and new) in the same transaction, so positions stay 0..n-1 with no gaps. A new deal added in a column goes to the top of it. Won and Lost follow the same rule (intent, success criterion 5): a card dropped in them stays where it was dropped, including after a reorder inside them. The sample data puts their latest closes first.

**R9 Timelines.** Newest first, by `occurred_at` for activities and `changed_at` for stage changes.
- Deal timeline: its activities and its stage changes.
- Contact timeline: activities linked to the contact, plus the activities and stage changes of deals where they are the current main contact, each entry once. Entries from a deal show the deal's name as a link.

---

## 4. API

JSON over HTTP under `/api`. Validation errors return 422 with a field-level error code per field (such as `required`, `invalid_email`, `invalid_amount`); the frontend turns codes into text, so no English is generated by the backend. Not found returns 404.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/meta` | stages with their usual probability, statuses, activity types, today's date |
| GET, POST | `/api/organizations` | list (with contact count, deal count, open pipeline value), create |
| GET, PUT, DELETE | `/api/organizations/{id}` | detail with contacts and deals; update; delete with `?mode=all` or `?mode=keep` |
| GET | `/api/organizations/{id}/delete-impact` | counts of linked contacts, deals and activities |
| GET, POST | `/api/contacts` | list (with organization name, optional `?status=`), create |
| GET, PUT, DELETE | `/api/contacts/{id}` | detail with organization, deals and timeline; update; delete with `?deals=delete` or `?deals=keep` |
| GET | `/api/contacts/{id}/delete-impact` | counts of activities and deals that would be affected |
| GET, POST | `/api/deals` | list (with organization and contact names, expected revenue, late flag), create |
| GET, PUT, DELETE | `/api/deals/{id}` | detail with timeline; update; delete |
| GET | `/api/deals/{id}/delete-impact` | the deal's name and the count of activities deleted with it |
| POST | `/api/deals/{id}/move` | `{ stage, index }`: stage change (R2) and reorder (R8); returns every deal whose stage or position changed |
| POST | `/api/activities` | create |
| PUT, DELETE | `/api/activities/{id}` | update (including marking a follow-up done), delete |
| GET | `/api/dashboard` | every figure the dashboard needs, computed in one call |

The API only answers Accountable's own pages on this computer: a `Host` other than `localhost`, `127.0.0.1` or `::1` gets 400 (DNS rebinding); a write whose `Origin` isn't the page's own gets 403; a request body not sent as `application/json` gets 415 (another website can't send one without asking first, and nothing answers yes).

Lists return every record; at MVP size (hundreds of rows) search and sort run in the browser, so they feel instant.

---

## 5. Deletion rules

Every delete opens a confirmation dialog first. The dialog names the record and says, with counts from the `delete-impact` endpoint, what happens to linked records. The confirm button is Raspberry and says what it does ("Delete organization"), never just "OK".

**Organization with no contacts or deals:** "Delete Acme Corp? This can't be undone."

**Organization with contacts or deals:** two choices, as radio cards, none preselected, the confirm button disabled until one is chosen:
- *Delete Acme Corp and everything linked to it:* its 4 contacts, its 3 deals and their 17 activities. Activities and deals elsewhere that were linked to these contacts follow concerns 9 and 10.
- *Delete only Acme Corp:* its contacts and deals are kept, with no organization.

**Contact:** the activities linked only to them are always deleted, and the dialog says how many. If they are the main contact of deals, two choices as above:
- *Also delete their 2 deals* and those deals' activities and stage history.
- *Keep their 2 deals,* with no main contact.

An activity linked to the contact and to a kept deal stays on the deal (concern 10).

**Deal:** "Delete Website redesign? Its 6 activities and its stage history are deleted too." Activities linked to the deal and to a contact are deleted as well, since they were logged on the deal.

**Activity:** "Delete this call from 2026/12/03?" Stage-change entries can't be edited or deleted on their own.

After a delete from a detail page, the app returns to the section's table and shows a short confirmation toast ("Acme Corp deleted").

---

## 6. Screens

### 6.1 App shell

**Selected mockup: D** (`docs/mockups/d-dashboard.html` and `docs/mockups/d-pipeline.html`, with their screenshots), chosen by the owner on 2026/12/15. The build matches it; mockups A, B and C are kept for reference only. D combines the owner's choices: the pipeline page of mockup B, and a dashboard built from the hero layout of C, the combined chart, stage columns and follow-up list of B, and the funnel of C.

- **Navigation rail** (72 px, Midnight `#073B4C`, full page height): the Accountable mark at the top in Sea Green; one item per section with an icon and a short label under it (Dashboard, Pipeline, Deals, Contacts, Orgs), in Sea Mist. The current page has a Sea Green tint behind it and Sea Green icon and label. No user avatar, since the MVP has no accounts. The narrow rail leaves the width to the content, which the pipeline needs.
- **Page header:** page title (28 px, semibold, Midnight), a one-line subtitle in muted Midnight where useful, and the page's main action on the right (such as "New deal", primary Sea Green button with Midnight text).
- **Content** sits on the page background, in white rounded panels (12 px radius, a very soft shadow, no outline).
- Icons: `lucide-react`.
- Toasts appear bottom right for saves and deletes.

### 6.2 Dashboard (landing page, `/`)

The dashboard is the showcase. It reads top to bottom: where sales stand and how the year went, where the pipeline stands, what needs doing.

**Row 1: the hero** (one wide panel, two parts side by side).
- *Left part (about 1/3), the description:* today's date (`Tuesday 2026/12/15`), the page title "Dashboard", the Instrument Serif italic line *"Here's how sales are going."*, then the headline figure **Expected revenue** (sum of value × probability of open deals) in JetBrains Mono at about 56 px, with "from $394,500 in 17 open deals" under it. Below it, a 2 × 2 grid of smaller figures:
  - *Open pipeline:* total value of open deals, and the number of open deals.
  - *Won this month:* value won in the current month, and the change from last month ("+$12,500 on November").
  - *Won, last 12 months:* value and number of deals won.
  - *Win rate:* won ÷ (won + lost) over the last 12 months, and "18 won, 7 lost".
- *Right part (about 2/3), the chart "Revenue won":* a line chart of the revenue won each month over the last 12 months up to and including the current month (left axis, short amounts such as `$50k`), in Sea Green with a soft area fill under it (the one gradient on the page) and a dot on each month. The line is made of **straight segments** between the monthly points, never smoothed curves, and there are no bars behind it. The panel header shows the 12-month total and number of deals. The current month's point is highlighted, and its tooltip says "so far". Months are labelled `Jan`, `Feb`…, with the year under the first month and under January; the tooltip shows the month as `2026/12`, the revenue and the number of deals won that month. The dashboard's bar chart is the "Pipeline by stage" panel below.

**Row 2: the pipeline** (two panels, 1/2 each).
- *Pipeline by stage:* one small vertical column per open stage (New, Qualified, Proposal, Negotiation), each as tall as the stage's total value in a light tint of the stage color, with its expected revenue as a solid part at the bottom in the full stage color. Each column shows its total value at the top, its expected revenue inside the solid part, and its stage name and deal count under it. A legend reads "Solid: expected revenue · Light: total value". An "Open board" link opens the Pipeline page.
- *Sales funnel:* a centred funnel shape that narrows from New to Won, one band per stage in its stage color, each band as wide as the value that reached that stage (concern 15), labelled with the value inside and the share of New that reached it on the right.

**Row 3: activity** (two panels, 1/2 each).
- *Follow-ups:* a plain list grouped under small headings, Overdue (with a Raspberry count badge), Today and Next 14 days, each with its count, and a "Show later ones" link. Each row: a checkbox to mark it done, the activity type icon, the description (one line), the linked contact or deal as a link, and the due date, in Raspberry when overdue. No colored background behind the groups. Checking the box marks it done and removes it with a short fade.
- *Recent activity:* the 10 latest activities and stage changes across the app, newest first, with type icon, short text, linked record and relative time ("2 hours ago", then the date after 7 days).

Every figure comes from `GET /api/dashboard` and is recomputed on each visit, so a deal marked won or a new follow-up shows next time the dashboard is opened.

Charts: Recharts. Empty states show a short line ("No deals won in the last 12 months") rather than an empty axis.

### 6.3 Tables (Organizations, Contacts, Deals)

Built on TanStack Table. Shared behavior:
- A search box above the table filters as you type, case-insensitive, across the columns listed below.
- Clicking a column heading sorts ascending, again descending, again back to the default order; an arrow shows the direction. Amounts, dates and percentages sort as numbers and dates.
- A "New …" button in the page header opens the form in a side panel (drawer, 480 px, from the right).
- Each row ends with an edit (pencil) and delete (trash) icon button, visible on row hover and keyboard focus. Clicking elsewhere on the row opens the record's page.
- A count under the search box: "24 contacts", or "3 of 24 contacts" when filtered.
- Empty table and no-results states have their own short message and, for an empty table, the "New …" button.

**Organizations** — columns: Name, Industry, Website (opens in a new tab), Contacts (count), Open deals (count), Open pipeline value. Search: name, industry, website.

**Contacts** — columns: Name, Organization, Job title, Email, Phone, Status (pill). A segmented filter above the table: All, Leads, Qualified, Customers, each with its count. Search: name, organization, job title, email, phone.

**Deals** — columns: Name, Organization, Main contact, Stage (pill in stage color), Value, Probability, Expected revenue, Close date. Search: name, organization, main contact. A late deal shows a Raspberry "Late" pill next to its close date, and the close date in Raspberry. Default sort: close date ascending, open deals first.

### 6.4 Forms

Opened in the drawer for both new and edit. Labels above fields; required fields marked with "Required" in muted text, never with an asterisk alone. Errors show under the field on save. Save is the primary button, Cancel the secondary. Escape or Cancel with unsaved changes asks "Discard changes?".

- **Organization:** Name, Website, Industry (text with suggestions), Notes.
- **Contact:** Name, Email, Phone, Job title, Organization (searchable select, with "No organization"), Status (segmented: Lead, Qualified, Customer).
- **Deal:** Name, Organization, Main contact (searchable selects, concern 16), Stage, Value (`$` prefix, concern 4), Probability (% field filled from the stage, concern 12), Close date (date picker, `YYYY/MM/DD`).
- **Activity:** Type (segmented: Note, Call, Email), Description, When (date and time, defaults to now), Follow-up date (optional), Done (checkbox, shown only with a follow-up date). The linked contact or deal is fixed by where the form was opened from and shown as a read-only line.

### 6.5 Record pages

Two-column layout: a details panel on the left (1/3), linked records and timeline on the right (2/3). The page header holds the record name, a status or stage pill, and Edit and Delete buttons.

- **Organization** (`/organizations/:id`): details (website, industry, notes); a Contacts panel (name, job title, status) and a Deals panel (name, stage, value, close date, late flag), each row opening the record, each with an "Add" button that opens the form with the organization filled in.
- **Contact** (`/contacts/:id`): details (email as a `mailto:` link, phone, job title, organization as a link, status); a Deals panel for deals they are the main contact for; the timeline (R9) with a "Log activity" button.
- **Deal** (`/deals/:id`): a summary strip with value, probability, expected revenue and close date (with the Late pill when late); details (organization and main contact as links); a stage stepper showing New → Negotiation with the current stage highlighted, plus Won and Lost as end states, clickable to change the stage (same rules as R2); the timeline with "Log activity".

**Timeline:** a vertical list. Each entry has a round icon in its own color (note: Marigold, call: Sea Green, email: Cerulean, stage change: Midnight with an arrow icon), the text, the date and time, and for follow-ups a chip "Follow-up 2026/12/20", Raspberry when overdue, struck through when done, with a "Mark done" action. Activities have edit and delete in a small menu; stage changes have none.

### 6.6 Pipeline (`/pipeline`)

This page follows mockup B.

- Header: the title, a search box that filters the cards on the board by deal, organization or contact name, and a "New deal" button.
- **Summary panel** above the board, for the open deals: **Open pipeline**, **Expected revenue**, **Open deals** (count) and **Late** (count, in Raspberry when above zero), then a stacked bar of the open value by stage in the stage colors, with each stage's share under it and the overall expected share ("35% expected") on the right.
- Six columns side by side, New to Lost, sharing the width equally so all six fit without scrolling from 1280 px wide (about 190 px each at that width). Below 180 px a column stops shrinking and the board scrolls sideways inside its panel; the page itself never does.
- **Column header:** a dot in the stage color, the stage name, the deal count, a "+" button; under it the column's total value in JetBrains Mono and its expected revenue ("exp. $55,200"), then a thin progress bar in the stage color showing expected revenue as a share of the total value. Won and Lost show their deal count and total value for the last 12 months and the words "last 12 months" instead of the expected revenue.
- Won and Lost list their deals in board order, like the other columns (the sample data starts them most recently closed first), and show the first 5, then a "Show 26 more · $440,100" link (the hidden cards and their value) that expands the column. A card dropped below the 5 shown opens the column, so it stays in sight.
- A "+" button in each column header opens the deal form with that stage set; the new deal goes to the top of that column.
- **Card** (compact): a dot in the stage color and the deal name (semibold, cut with an ellipsis if too long), the organization, then on one line the value in JetBrains Mono, the close date ("No date" when empty) and the main contact's initials in a small avatar. A late card has a Raspberry "Late" pill and the close date in Raspberry. Clicking a card opens the deal.
- **While dragging**, the card lifts with a slight tilt and a deeper shadow, the card's old place stays as a faded copy when it leaves its column (within its own column, the old place becomes the slot, since the cards move up to fill it), and the place where it will land opens up as a tinted slot in the target column's color, reading "Drop here".
- **Drag and drop** with `@dnd-kit` (sortable lists across containers): a card can be dropped at any place in any column, including higher or lower in its own column (R8). The board updates at once (optimistic update), the totals recompute straight away from the local state, and the move is sent to `POST /api/deals/{id}/move`. If the request fails, the card returns to where it was and a toast says the move wasn't saved. Keyboard dragging (dnd-kit's keyboard sensor) works too.
- Moving to Won or Lost shows a toast: "Website redesign moved to Won. Close date set to 2026/12/15." and, when relevant, "Jane Doe is now a customer."

---

## 7. Text, formats and translation readiness

- **All user-facing text** lives in `frontend/src/i18n/en.ts`, one typed object of keys, read through a small `t(key, params)` helper (or `i18next` if it's simpler to adopt). Stage names, statuses, activity types, toasts, dialog text, empty states and error messages all come from it. Components contain no English literals. Adding French later means adding `fr.ts`.
- **Codes, not labels, in the data.** The database and API use codes (`negotiation`, `lead`, `call`); the frontend maps them to labels.
- **Sample data is English** and lives in the backend seed, since it's data, not interface text.
- **Formats** live in `frontend/src/lib/format.ts` and are used everywhere, charts and tooltips included:
  - `formatDate('2026-12-15')` → `2026/12/15`; date and time → `2026/12/15 14:30` (24-hour).
  - Number formats are defined per language in `frontend/src/i18n/formats.ts` (currency symbol and its position, thousands and decimal separators), and `format.ts` reads the current language's entry. The MVP defines English only; this is also where a later user setting will plug in (concern 17).
  - English: `formatMoney(1250000)` (cents) → `$12,500`; with cents → `$12,500.50`; whole amounts show no decimals.
  - Short amounts for chart axes → `$50k`, `$1.2M`.
  - Percentages → `40%`.

---

## 8. Visual design

Follows the `brand` skill, which takes priority over general design guidance. Light mode only.

### Typography

- Instrument Sans for headings and body. Page titles 28 px / 600; panel titles 16 px / 600; body 14 px / 400; table text 14 px; small labels 12 px / 500.
- JetBrains Mono for numbers, amounts, dates and percentages, with tabular figures, so columns of numbers line up.
- Instrument Serif, italic, used once: a short line under the dashboard title, such as *"Here's how sales are going."*
- Fonts are bundled (concern 1).

### Colors

Defined once as CSS custom properties in `frontend/src/styles/tokens.css`.

| Token | Value | Use |
|---|---|---|
| `--page` | `#F0F4F5` | page background |
| `--panel` | `#FFFFFF` | panels, cards, drawer, dialogs |
| `--ink` | `#073B4C` Midnight | text, Won stage |
| `--ink-muted` | Midnight at 65% | secondary text |
| `--sea-green` | `#06D6A0` | primary buttons (Midnight text), active nav tint, New stage, revenue line |
| `--sea-green-text` | `#037A5C` | Sea Green when used as text on white |
| `--marigold` | `#FFC145` | Qualified stage, note icon |
| `--marigold-text` | `#8A6100` | Marigold as text |
| `--coral` | `#F78C6B` | Proposal stage |
| `--cerulean` | `#118AB2` | Negotiation stage, deals-won bars, links, information (white text) |
| `--cerulean-text` | `#0B6F90` | Cerulean as small text |
| `--raspberry` | `#EF476F` | late, overdue, delete buttons (white text) |
| `--raspberry-text` | `#C42B52` | Raspberry as small text |
| `--sea-mist` | `#CDD8DB` | Lost stage, dividers, chart grid lines |

Stage colors: New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean, Won Midnight, Lost Sea Mist (concern 7). Status pills: Lead Marigold tint, Qualified Cerulean tint, Customer Sea Green tint, each with the darkened text color. Pills use a 15% tint background with the darkened ink, never the bright color behind small text.

### Surfaces and shapes

- Panels and cards: white, 12 px radius (cards 10 px), no outline, a very soft shadow (`0 1px 2px rgba(7,59,76,.06), 0 4px 16px rgba(7,59,76,.04)`).
- No border on one edge of a panel, no single line across the top of the page.
- Gradients: only the soft area under the dashboard's revenue line.
- Spacing as in mockup D: 16 px between panels; page padding 20 px at the top and 28 px on the sides and bottom.
- Focus rings: 2 px Cerulean outline with offset, on every interactive element.

### Tone

Plain business English, short labels, no exclamation marks, no jargon. Buttons say what they do ("Save deal", "Log activity", "Delete contact"). Money always shows its `$`.

---

## 9. Sample data

Written by `backend/accountable/seed.py`, run when the database file doesn't exist and by `npm run seed`. All dates are relative to the day it runs (concern 6).

- **12 organizations** across at least six industries (software, manufacturing, healthcare, retail, logistics, finance, education), most with website and industry, a few with notes, one with no deals.
- **40 contacts**: about 15 leads, 10 qualified, 15 customers; most with an organization, three with none; varied job titles.
- **45 deals:**
  - about 20 Won spread across the last 12 months (at least one each month, more in recent months, so the line chart rises with some ups and downs), values from $2,000 to $80,000;
  - about 7 Lost over the same period;
  - about 18 open across New, Qualified, Proposal and Negotiation, with close dates in the next 1–4 months;
  - 3 or 4 open deals late (close date in the past);
  - two or three with a probability set by hand;
  - two with no organization or no main contact.
  - Every deal has a stage history consistent with its stage and dates (created, then moved forward, some lost from Proposal or Negotiation).
- **About 120 activities**, a mix of notes, calls and emails, on contacts and deals, over the last 12 months; about 15 with follow-ups: 4 overdue, 2 due today, 6 in the next 14 days, 3 already done.
- Main contacts of Won deals are customers.

---

## 10. Persistence and commands

- The database is `data/accountable.db` at the repo root (git-ignored). The backend creates the tables and seeds it if the file doesn't exist. The path can be changed with the `ACCOUNTABLE_DB_PATH` environment variable, which the tests use.
- Every change is written before the API responds, so a refresh or restart shows it.
- `npm run dev`: runs `uv sync`, then starts the backend (uvicorn) and the frontend (Vite) together with `concurrently`, and opens `http://localhost:5173`. Ctrl+C stops both. Works on Mac, Linux and Windows (no shell-specific syntax in the scripts).
- `npm run seed`: deletes all data and writes the sample data again. If the app is running it keeps working, and the next page load shows the fresh data.
- `npm test`: runs the backend tests, the frontend tests, then the end-to-end tests, and fails if any fails.
- `docs/STATUS.md` explains prerequisites (Node.js 24+, uv, Google Chrome) and these commands in plain words for a non-technical user.

---

## 11. Code layout

```
package.json            npm scripts, workspaces: ["frontend"]
pyproject.toml, uv.lock
backend/
  accountable/
    main.py             FastAPI app, includes each area's router
    config.py, db.py    settings, engine, shared metadata, one transaction per request
    clock.py            today() and now(), fixed in tests
    crm/                the CRM area; later ERP areas are sibling packages
      tables.py         the five tables (SQLAlchemy Core)
      stages.py         stage probabilities, late, expected revenue, /api/meta
      organizations.py  one module per record: models, queries, rules, routes, delete modes
      contacts.py, deals.py, activities.py
      timeline.py, dashboard.py, seed.py
    seed.py             resets the database by calling each area's seed
  tests/crm/
frontend/
  src/
    i18n/en.ts          all text
    lib/format.ts       dates and amounts
    lib/api.ts          typed API client (TanStack Query for fetching and cache)
    styles/tokens.css
    components/         DataTable, Drawer, ConfirmDialog, Timeline, StagePill, …
    pages/              Dashboard, Organizations, Contacts, Deals, Pipeline, record pages
e2e/                    Playwright tests
data/                   SQLite file (git-ignored)
```

Libraries: React Router, TanStack Query, TanStack Table, Recharts, @dnd-kit, react-day-picker, lucide-react, @fontsource. Backend: FastAPI, SQLAlchemy Core, Pydantic, uvicorn.

---

## 12. Testing

- **Backend (pytest)**, each on a temporary database: required fields; every R2 step for drag and form; manual probability kept (R3); move reorders both columns with no gaps (R8); activity on a deal links the main contact (R6); every deletion mode and its effect on linked records (section 5, concerns 9 and 10); timeline contents and order (R9); dashboard figures against hand-computed values for a small fixed data set, including the 12-month window and the funnel; seed produces every stage, status, late deals and overdue follow-ups.
- **Frontend (Vitest):** `formatMoney`, `formatDate`, amount parsing (concern 4); late-deal check; column totals; every `t()` key used exists in `en.ts`.
- **End to end (Playwright, installed Chrome, own database, starts the app):** land on the dashboard with sample data; add, search, sort, edit and delete in each table, including with only required fields; both organization and contact delete choices; contact status filter; drag a card to another column and within a column, check totals, reload and check it stayed; drag to Won and check close date, contact status, deals list and timeline; add a deal from a column; log an activity with a follow-up and see it on the dashboard, mark it done; dates and amounts shown in the right format; no console errors on any page.
- Then a person uses it end to end in a real browser (success criterion 10).

---

## 13. Success criteria traceability

| Intent criterion | Where in this spec |
|---|---|
| 1 Start with one command, land on dashboard with data | §10, §9, concern 2 |
| 2 CRUD, search, sort, persistence, reset | §6.3, §6.4, §10, R1 |
| 3 Delete choices | §5 |
| 4 Status filter, linked records | §6.3, §6.5 |
| 5 Pipeline drag, probability, Won/Lost, order, totals, late | §6.6, R2, R5, R8 |
| 6 Timelines and follow-ups | R7, R9, §6.5, §6.2 |
| 7 Dashboard figures, 12 months | §6.2 |
| 8 Formats | §7 |
| 9 Look and brand | §8 |
| 10 Used end to end by a person | §12 |
