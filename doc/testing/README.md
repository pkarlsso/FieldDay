# FieldDay Verification Evidence

This directory keeps the verification records that support the FieldDay software development plan. It lives in `doc/testing` because the records describe verification across the mobile frontend, GraphQL backend, and CI workflow.

- [Verification test inventory](verification-test-inventory.md) lists each requirement, its test, owner, automation status, CI plan, and evidence.
- [System-test status](system-test-status.md) is the short live view of what is already proven, what still needs a staging or physical-device run, and the issue that owns each remaining system test.
- [Manual test template](manual-test-template.md) is used whenever a person tests a critical workflow or records a defect.
- [Android development build](../android-development-build.md) documents the local emulator/device workflow; [Android build smoke evidence](manual-android-development-build-2026-12-05.md) records the first verified install and launch.
- [Manual iOS session-flow report](manual-ios-session-flow-2026-09-20.md) records the first completed Device Hub test.
- [UAT #2 report](manual-uat-2-2026-12-06.md) records the formal user acceptance test: four participants, four tasks, results against the NFR-4 tap targets, and participant quotes.
- [Android clean-emulator smoke-test report](manual-android-smoke-2026-12-05.md) records a successful API 37 build, launch, and unauthenticated navigation, plus a non-fatal ReactHost warning.
- `manual-*-YYYY-MM-DD.md` files are the other manual test reports. The [inventory](verification-test-inventory.md#manual-app-testing-reported-by-gabriel) lists them.
- [`evidence/`](evidence) holds saved console output from test runs.
- [Root cause analysis tracker](root-cause-analysis.md) links defects that require a documented RCA.

The GitHub Actions build workflow is [`.github/workflows/build.yml`](../../.github/workflows/build.yml). It installs the locked dependencies, then runs lint, backend validation, the unit tests (`npm run test:unit`) and the Expo exports on a fresh GitHub-hosted Ubuntu runner. Its Backend test job also runs the integration tests against a MongoDB service container.
