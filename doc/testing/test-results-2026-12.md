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
- [PR #467](https://github.com/pkarlsso/FieldDay/pull/467): the same required
  checks, including the revised cooldown integration coverage.
- [PR #469](https://github.com/pkarlsso/FieldDay/pull/469): the same required
  checks, including university-email challenge integration coverage.
- [PR #475](https://github.com/pkarlsso/FieldDay/pull/475): the same required
  checks, including image-message validation and cleanup coverage.
- [PR #476](https://github.com/pkarlsso/FieldDay/pull/476): the same required
  checks, including lint of the guarded k6 scenario.
- [PR #477](https://github.com/pkarlsso/FieldDay/pull/477): the same required
  checks, including display-name validation coverage.

The backend test job uses an isolated MongoDB 7 service container. It starts
the backend, checks `/health`, then runs HTTP/integration scripts. The frontend
job exports web, iOS, and Android bundles. These results are more reliable than
a developer's local machine because they run from locked dependencies on a
fresh runner.

## Local stacked-branch validation

On 2026-12-01, the combined university-email and student-only-session branch
was run locally from its locked dependencies with:

```bash
npm run check:backend && npm run lint && npm run build
```

Observed result: backend syntax, GraphQL schema, and model loading passed;
lint completed with three pre-existing `logger.cjs` `require()` warnings and
no errors; Expo exported web, iOS, and Android bundles successfully. This
checks [PR #470](https://github.com/pkarlsso/FieldDay/pull/470) together with
its parent, [PR #469](https://github.com/pkarlsso/FieldDay/pull/469). PR #470
is intentionally stacked on #469, so GitHub currently shows only the
branch-appropriate security checks until #469 merges and #470 is retargeted
to `dev`; it must receive the full CI workflow then.

The simulated student-evidence contract in [PR #479](https://github.com/pkarlsso/FieldDay/pull/479) was also run locally from locked dependencies with `npm run test:unit`, `npm run check:backend`, and `npm run lint`. Result: 51 unit tests passed; backend validation passed; lint had no errors and the same three pre-existing `logger.cjs` warnings. Its simulated reader plus mocked verified-university-email state confirms that a mismatch is held for review and raw image/ID values are not returned by the helper. This is **not** a live OCR or student-identity verification result.

## Native launch smoke test

On 2026-12-01, the chat-media branch built successfully with
`npx expo run:ios --device "FieldDay iPhone 18 Pro"` and launched to the
FieldDay Create Account screen in the iOS 27.2 simulator. This confirms the
debug app booted without a launch crash. It is **not** an authenticated
chat/media acceptance test: a dedicated test account and its verification
code are still required for that manual flow.

## Local discovery UI smoke test

On 2026-12-01, [PR #465](https://github.com/pkarlsso/FieldDay/pull/465)'s
Explore filters were built and opened on the iOS 27.2 `FieldDay iPhone 18 Pro`
simulator using a local-only visual-demo flag. The filter panel visibly offered
`5`, `10`, `25`, `50`, `100`, `250`, `500`, `1,000`, and `5,000` miles plus
`Worldwide`, along with sport and skill filters. The generated iOS binary
included the app's native gesture-handler module and launched without a native
module error.

The visual-demo flag bypasses account restoration **only in an unpushed local
workspace**; it is not part of a PR, release, or production build. The
simulator had no location configured and no authenticated account, so this is
UI evidence only—not a claim that protected discovery data or location-based
results loaded.

## Current open verification work

- PR #467's CI is green, but a merged-build/device cooldown observation is
  still required before the manual acceptance row is complete.
- Student-only sessions and the university-email UI remain stacked on #469;
  they need a full CI run after retargeting to `dev`.
- Android device smoke tests, deployed-Gorse learned-ranking validation, and
  production-scale load testing are not complete yet.
- A k6 load test must target a dedicated staging environment with an approved
  traffic/cost limit. The new k6 script refuses the known production URL. Do
  not point a high-concurrency test at production.

## Evidence format for every remaining test

Each execution record must include: test ID, date/time, commit or PR, tester,
environment/device, exact command or manual steps, expected result, observed
result, pass/fail, and a link to logs/screenshots/CI. Failed results stay in
the record and link to the follow-up issue or PR.
