# Session discovery volume integration test — 2026-12-01

**Test:** TC-FR1-01 — create 50 varied sessions and return each in discovery
within three seconds.

The CI-backed `backend/scripts/integration-session.mjs` now creates 50
additional, varied public sessions over the real GraphQL HTTP route. It then
uses the public `getSessions` discovery operation with a ten-mile origin
filter, verifies every newly created in-radius session ID is present, and
proves that one session roughly 20.7 miles away is excluded. The test also
proves that sport filtering returns Basketball only and that the highest skill
band returns the expected advanced Basketball session. It fails if the base
discovery query takes longer than three seconds.

The script deletes its sessions, registrations, authentication sessions, and
test users in its `finally` block.

## Result

On 2026-12-01, the full script ran against an isolated local MongoDB 7
container and a local FieldDay backend over real HTTP. It passed: all 50
in-radius sessions were returned, the distant session was excluded, sport and
skill filters returned the expected sessions, and the base discovery query
completed in **22.9 ms**, below the three-second threshold. The same
`test:integration` command runs in the Backend GitHub Actions job.

This is backend integration evidence; it does not replace separate
physical-device rendering or cellular-network measurements.
