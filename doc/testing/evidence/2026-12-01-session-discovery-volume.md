# Session discovery volume integration test — 2026-12-01

**Test:** TC-FR1-01 — create 50 varied sessions and return each in discovery
within three seconds.

The CI-backed `backend/scripts/integration-session.mjs` now creates 50
additional, varied public sessions over the real GraphQL HTTP route. It then
uses the public `getSessions` discovery operation with a ten-mile origin
filter, verifies every newly created session ID is present, and fails if that
query takes longer than three seconds.

The script deletes its sessions, registrations, authentication sessions, and
test users in its `finally` block.

## Result

On 2026-12-01, the script ran against an isolated local MongoDB 7 container
and a local FieldDay backend over real HTTP. It passed: every created session
was returned by discovery in **17.5 ms**, below the three-second threshold.
The same `test:integration` command runs in the Backend GitHub Actions job.

This is backend integration evidence; it does not replace separate
physical-device rendering or cellular-network measurements.
