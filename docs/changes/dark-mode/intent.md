# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section. The toggle is a sun/moon icon at the bottom of the navigation rail.

## Constraints

- Light mode stays the default, and the app remembers the choice in the browser (`localStorage`), since there are no accounts.
- Light mode looks exactly as it does today, apart from the toggle. Accepted at review: two hover tints moved by a hair as they now share a token (record rows 0.8 → 0.7, the delete icon 0.10 → 0.12), which no one can see.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md. Those rules are WCAG AA: 4.5:1 for normal text, 3:1 for large text and interface elements. spec.md gains this rule, for both modes.
- Dark mode follows the `brand` skill: page background `#04232E`, Midnight panels and cards (the color of the navigation rail, chosen by the owner over the brand's black), Sea Mist ink, bright colors lightened when used as text.
- In dark mode the Won stage is white (Midnight would vanish on the Midnight panels, and Sea Mist left no grey for Lost that stands out from both Won and the panels), and Lost becomes a darker grey so the two stay distinct.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
