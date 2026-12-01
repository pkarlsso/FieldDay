# Verification execution results — December 2026

This report is an evidence index, not a claim that every inventory row has
passed. A test is marked complete only where the linked evidence exists.

## Confirmed CI evidence

On 2026-12-01, GitHub Actions passed the full PR workflow for:

- [PR #465](https://github.com/pkarlsso/FieldDay/pull/465): backend test,
  frontend build, unit tests, validation, lint, 30-user isolated simulation,
  SBOM, CodeQL, Semgrep, and workflow audits.
- [PR #466](https://github.com/pkarlsso/FieldDay/pull/466): the same required
  checks, including the MongoDB-backed backend test.

The backend test job uses an isolated MongoDB 7 service container. It starts
the backend, checks `/health`, then runs HTTP/integration scripts. The frontend
job exports web, iOS, and Android bundles. These results are more reliable than
a developer's local machine because they run from locked dependencies on a
fresh runner.

## Current open verification work

- PR #467 changes the cooldown policy and must pass its Mongo-backed
  `test:cooldown` scenario before TC-FR8-01 is marked complete.
- University-email verification, student-only sessions, media messages,
  Android device smoke tests, Gorse learned-ranking validation, and production
  load testing are not complete yet.
- A k6 load test must target a dedicated staging environment with an approved
  traffic/cost limit. Do not point a high-concurrency test at production.

## Evidence format for every remaining test

Each execution record must include: test ID, date/time, commit or PR, tester,
environment/device, exact command or manual steps, expected result, observed
result, pass/fail, and a link to logs/screenshots/CI. Failed results stay in
the record and link to the follow-up issue or PR.
