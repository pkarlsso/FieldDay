# Synthetic 30-user simulation evidence — 2026-12-01

## Execution environment

The repository workflow [CI / Synthetic User Simulation](../../../.github/workflows/local-simulation.yml)
runs on pull requests and pushes for `dev` and `main`. It creates a disposable
MongoDB 7 service, starts local Gorse and the FieldDay backend, and runs:

```sh
npm run simulate:local
```

The passing run used for this evidence is
[46751130602](https://github.com/pkarlsso/FieldDay/actions/runs/46751130602).
Its runner, MongoDB data, local Gorse container, and backend process are
discarded after the job.

## Local wall-clock measurement

On 2026-12-01, the same simulation ran against a disposable local MongoDB 7
database through its in-process GraphQL harness. Its 30 session-creation calls
completed in **128 ms** wall-clock time. This validates that the newly emitted
`sessionCreation.elapsedMs` field is populated; it is not an HTTP/API latency
measurement, a CI benchmark, or proof of the separate 50-session/three-second
acceptance requirement.

## Assertions currently enforced

- 30 users complete email sign-up/verification and save a basic profile.
- Each user creates one future session, producing 30 sessions.
- The session-creation phase emits a wall-clock duration in the structured
  simulation result on every run. This is an observed 30-session regression
  metric, not an acceptance threshold.
- Each user joins another user's session, sends a friend request, and alternating
  requests are accepted.
- The script asserts an in-app friend-request notification exists.
- A nearby Basketball discovery query with a ten-mile limit returns an expected
  session and no non-Basketball results.
- The recommendation query executes before and after a rating flow.
- Thirty concurrent authenticated HTTP GraphQL requests all return a user;
  individual response latency and p95 are not measured.
- Gorse confirms join feedback for all 30 synthetic users.

## Scope limitations

This is a regression smoke test, not production load testing. It does not prove
the separate 50-session/three-second discovery requirement, 1,000 concurrent
users, p95 latency, exact radius exclusion, skill filtering, mobile maps,
public Gorse connectivity, or whether a learned ranking changes quality over
time.
