// The steps behind `npm test` and `npm run check`, as [name, command] pairs.

export const unitTests = [
  ['Backend tests with coverage (pytest)', 'uv run pytest --cov'],
  ['Frontend tests with coverage (Vitest)', 'npm run test:coverage --workspace frontend'],
];

export const endToEndTests = [['End-to-end tests (Playwright)', 'npx playwright test']];

export const staticChecks = [
  ['Frontend formatting (Prettier)', 'npm run format:check --workspace frontend'],
  ['Frontend lint (ESLint)', 'npm run lint --workspace frontend'],
  ['Frontend types (tsc)', 'npm run typecheck --workspace frontend'],
  ['Backend formatting (ruff format)', 'uv run ruff format --check backend'],
  ['Backend lint (ruff check)', 'uv run ruff check backend'],
  ['Backend types (ty)', 'uv run ty check backend'],
  ['Secrets in git history (gitleaks)', 'gitleaks git --no-banner --redact'],
  ['Secrets in the working tree (gitleaks)', 'gitleaks dir . --no-banner --redact'],
];
