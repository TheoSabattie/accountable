# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. To tell whether a mistake has happened before, read the earlier reviews and fixes in `docs/STATUS.md` and the commit history (`git log main`).
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead; if a check would cost more than the mistake (a heavy rule, a spec bloated to satisfy a test), say so and write the rule instead.
3. Remove anything out of date, in `docs/STATUS.md` above all: decisions since replaced, work called uncommitted that has been committed.
4. Add one line to this change's part of `docs/STATUS.md` saying what was improved.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
