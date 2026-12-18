# Plan: dark mode

How the change in `intent.md` gets built. `docs/spec.md` already describes the product with dark mode in it (decisions 7 and 19, §6.1 mode toggle, §8 Colors, Contrast, Light and dark mode); this plan makes the code match it.

**Approach in one line.** Every color becomes a CSS custom property in `tokens.css`; dark values live in one `:root[data-theme='dark']` block; a tiny inline script in `index.html` sets `data-theme` from `localStorage` before the first paint; a toggle at the bottom of the rail flips it. No new dependency: `lucide-react` already has the `Sun` and `Moon` icons, and Recharts and SVG accept `var(--token)` for fills and strokes (the funnel already does this).

## Files that change

### Mode mechanism

| File | Change |
|---|---|
| `frontend/index.html` | A short blocking inline script in `<head>` that reads the saved mode from `localStorage` (inside `try`/`catch`) and sets `data-theme="dark"` on `<html>` before the first paint. Light needs no attribute, so a failed read leaves light. |
| `frontend/src/lib/mode.ts` (new) | The mode's one home: the storage key, `readSavedMode()` (light unless `'dark'` is stored; light if storage throws), `saveMode(mode)` (ignores a storage that throws), `applyMode(mode)` (sets or removes `data-theme` on `document.documentElement`), and a `useMode()` hook that returns the current mode and a `toggleMode()`. |
| `frontend/src/components/ModeToggle.tsx` (new) | The icon button: moon in light mode, sun in dark mode, accessible name and `title` from i18n. |
| `frontend/src/components/NavRail.tsx` | Renders `ModeToggle` at the bottom of the rail. |
| `frontend/src/i18n/en.ts` | `mode.toDark`: "Switch to dark mode", `mode.toLight`: "Switch to light mode". |

### Colors into tokens

| File | Change |
|---|---|
| `frontend/src/styles/tokens.css` | Drop the "light mode only" comment. Add the tokens still missing (see below) with today's light values, then one `:root[data-theme='dark']` block with every dark value from spec §8 and `color-scheme: dark` (so native scrollbars and form controls follow). |
| `frontend/src/styles/global.css` | Replace the literal colors (primary button hover `#05c492`, delete hover `#e03a62`, `#fff` on colored buttons, Raspberry tint) with tokens. |
| `frontend/src/styles/components.css` | Same for the rail tints, pills, Lost grey `#9fb1b6`, overlays, shadows, focus halo, drawer and dialog shadows, date picker (`--rdp-*` variables), table hover `#e8eef0`, toast (`#ff8aa6`, white overlay). The rail and toast backgrounds use a fixed `--midnight` token instead of `var(--ink)`, since `--ink` turns Sea Mist in dark mode while the rail stays Midnight. |
| `frontend/src/styles/pages.css` | Same for the hero, summary bar, pills, late tint, board drag states (lifted card shadow, faded copy, tinted drop slot), white overlays behind loading or dialogs, and every other `#fff`/`rgba(...)`. The places that use `var(--ink)` as a background or fill are checked one by one: each either follows the ink (Won-colored things) or moves to `--midnight`. |
| `frontend/src/pages/dashboard/RevenueChart.tsx` | Drop the `SEA_GREEN`, `INK`, `MUTED`, `GRID` and `#fff` constants; line, dots, gradient stops, grid, axis ticks read `var(--…)`. The area fill fades into `--panel`. |
| `frontend/src/pages/dashboard/PipelineByStage.tsx` | Drop the `FILL`/`TEXT` maps, `INK`, `MUTED` and the literal grid and legend colors; use the stage tokens (`--stage-<code>`, `--stage-<code>-text`, `--stage-<code>-tint`) and a new `--on-cerulean` token for the label inside the Negotiation column. |
| `frontend/src/pages/dashboard/Funnel.tsx` | Check only: already on tokens; make sure the label inside a band reads well on every stage color in both modes. |

**New tokens** (names to settle while building; each gets a light value equal to today's literal and a dark value): `--midnight`, `--on-color` (white text on Cerulean and Raspberry), `--sea-green-hover`, `--raspberry-hover`, `--raspberry-tint`, `--grid`, `--overlay` (page-colored veil), `--backdrop` (behind dialogs and the drawer), `--row-hover`, `--focus-halo`, `--shadow-card`, `--shadow-menu`, `--shadow-drawer`, `--shadow-dialog`, `--rail-hover`, `--rail-active`, `--toast-error-icon`, plus the dark `--stage-won*` and `--stage-lost*` values (Won white, Lost `#7D9095`).

### Tests and docs

| File | Change |
|---|---|
| `frontend/src/lib/mode.test.ts` (new) | Unit tests of the mode module. |
| `frontend/src/components/AppShell.test.tsx` | Toggle tests in the rail. |
| `frontend/src/styles/tokens.test.ts` (new) | Contrast and "colors in one place" checks. |
| `frontend/src/test/setup.ts` | Clear `localStorage` and remove `data-theme` before each test. |
| `e2e/dark-mode.spec.ts` (new) | End-to-end test of the toggle and its memory. |
| `docs/changes/dark-mode/*.png` (new) | `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png`. |
| `docs/spec.md` | Re-read at the end and corrected wherever the build differs from it (token names in §8). |
| `docs/STATUS.md` | A line for the dark-mode change. |

The backend does not change.

## Order of work

### Phase 1: every color in a token, light mode unchanged

1. Before touching anything, take reference screenshots of every page in light mode (dashboard, pipeline, the three tables, the three record pages, an open drawer, a dialog, a toast, the date picker, a card mid-drag) into the scratchpad.
2. Add the missing tokens to `tokens.css` with today's exact light values.
3. Replace every literal color in the three stylesheets and the two chart components with a token. Move the rail and toast to `--midnight`.
4. Add the "colors in one place" unit test; it must pass.
5. Retake the screenshots and compare them with the references: they must match pixel for pixel. Run `npm run check:quick`.

This phase is a pure refactor, so any visual change in light mode is a bug.

### Phase 2: dark values and the mode mechanism

1. Write the `:root[data-theme='dark']` block with every dark value from spec §8, including tints, shadows, overlays, grid lines at low opacity and `color-scheme: dark`.
2. Write `mode.ts` and its unit tests.
3. Add the inline script to `index.html`, using the same storage key as `mode.ts`.
4. Add the contrast unit test, which reads both token sets; fix any value that fails it.

### Phase 3: the toggle

1. Add the i18n strings, `ModeToggle`, and place it at the bottom of `NavRail` (pushed down with `margin-top: auto`), styled like the other rail items, with the Sea Green focus ring.
2. Add the toggle tests to `AppShell.test.tsx`.

### Phase 4: walk through dark mode

1. With `npm run dev`, set dark mode and go through every page and state listed in phase 1 step 1, plus empty states, the follow-up overdue badge, late pills, status pills, the stage stepper and the timeline icons. Fix anything that still looks light, vanishes or is hard to read, in `tokens.css` only.
2. Check light mode once more against the phase 1 references.

### Phase 5: proof and docs

1. Write `e2e/dark-mode.spec.ts`.
2. Take the four screenshots at 1440 × 900 with seeded data, through the Playwright browser, and save them in `docs/changes/dark-mode/`.
3. Re-read `docs/spec.md` against the build and correct any detail; update `docs/STATUS.md`.
4. Run `npm run check` until it passes.

## Risks

- **Light mode drifts.** Moving about 60 literal colors into tokens could shift one by accident. Phase 1 is a refactor on its own with a before/after screenshot comparison, done before any dark value exists.
- **Midnight on Midnight.** Chart tooltips and toasts are Midnight, the same as the dark panels; in dark mode their shadow gets the same faint Sea Mist ring as menus and dialogs, so they keep an edge.
- **`--ink` used as a background.** The rail, toast, tooltips and some pills paint with `var(--ink)`. In dark mode `--ink` is Sea Mist, so those would turn light grey. Each use is sorted into "follows the ink" or "stays Midnight" (`--midnight`).
- **Flash of light on reload.** A module script runs after the first paint, so the mode is set in a blocking inline script in `index.html`. The storage key is then written in two places; a unit test reads `index.html` and checks it uses the key from `mode.ts`.
- **`localStorage` unavailable** (blocked storage, private window). Reads and writes are wrapped; the app falls back to light and the toggle still works for the visit.
- **Chart colors not updating.** Recharts passes colors as SVG attributes. `var(--…)` in `fill`, `stroke` and `stopColor` resolves at render time and updates when the attribute on `<html>` changes, as the funnel already shows; phase 4 checks every chart after a toggle, with no reload.
- **Contrast in dark mode.** Bright colors used as small text (Sea Green, Marigold, Coral, Cerulean, Raspberry) and muted ink (Sea Mist at 70%) on the Midnight panels or on `#04232E` must reach 4.5:1; the Lost grey `#7D9095`, the field edges and the Cerulean focus ring must reach 3:1 on both dark surfaces. Panels are Midnight, so a Sea Mist Won would leave no grey for Lost that is 3:1 from both Won and the panel: Won is white instead. The contrast test catches it.
- **Third-party styles.** `react-day-picker` brings its own stylesheet; it is themed only through its `--rdp-*` variables, set from our tokens.
- **Tests leaking the mode.** jsdom keeps `localStorage` between tests in a file; `setup.ts` clears it and removes `data-theme` before each test. End-to-end tests get a fresh browser context each, so they always start in light mode.

## Proof

### Unit tests (Vitest)

`frontend/src/lib/mode.test.ts`
- With nothing saved, the mode is light.
- With `'dark'` saved, the mode is dark; any other saved value gives light.
- If reading `localStorage` throws, the mode is light; if writing throws, toggling still changes the mode.
- `applyMode('dark')` sets `data-theme="dark"` on `<html>`; `applyMode('light')` removes it.
- `index.html` uses the same storage key as `mode.ts`.

`frontend/src/components/AppShell.test.tsx`
- The rail has a button named "Switch to dark mode" after the section links, on every page.
- Clicking it sets dark mode on `<html>`, saves `'dark'`, and the button is then named "Switch to light mode"; clicking again returns to light and saves `'light'`.
- It works from the keyboard (Tab to it, Enter and Space).
- The page stays on the same route and its content stays in place (no reload).

`frontend/src/styles/tokens.test.ts`
- Every text token pair meets 4.5:1 in both modes: `--ink`, `--ink-muted` and each `--*-text` on `--panel` and on `--page`; `--on-color` on Cerulean and Raspberry; Midnight on Sea Green.
- Interface colors meet 3:1 in both modes: Cerulean focus ring, `--stage-won` and `--stage-lost` on `--panel`, and Won and Lost against each other.
- Every token defined in light is also defined in dark, and the reverse.
- No `.css`, `.ts` or `.tsx` file under `frontend/src/` other than `tokens.css` contains a hex color or an `rgb(a)` value (test files excepted).

The existing Dashboard, Pipeline and component tests keep passing unchanged, which shows the refactor did not change behavior. Coverage stays at 80% or above.

### End-to-end tests (Playwright)

`e2e/dark-mode.spec.ts`
- **Light by default:** a first visit opens in light mode (page background `rgb(240, 244, 245)`, no `data-theme`), and the rail shows "Switch to dark mode".
- **The toggle works:** clicking it turns the page background `rgb(4, 35, 46)`, panels Midnight (`rgb(7, 59, 76)`, the rail's color) and the page title Sea Mist, with no reload; the rail stays Midnight.
- **Remembered after a reload:** after reloading, the page is still dark, and it is dark from the first paint (checked on `<html>` at `domcontentloaded`).
- **Follows across sections:** moving from the dashboard to the pipeline, deals, a record page and back keeps dark mode, and the dashboard charts use the dark grid and axis colors.
- **Back to light:** toggling again returns to light, and a reload stays light.
- **Keyboard:** the toggle can be reached with Tab and switched with Enter.

Every existing end-to-end test keeps passing, in light mode, as before.

### Screenshots

`docs/changes/dark-mode/dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png`, taken at 1440 × 900 with fresh sample data.

### Checks

`npm run check` passes: formatting, lint, types, secrets, every unit and end-to-end test, coverage of at least 80%.
