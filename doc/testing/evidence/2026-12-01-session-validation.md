# Session validation integration evidence — 2026-12-01

## Scope

This evidence covers TC-FR1-02 and TC-FR2-03A. The existing HTTP integration
script now sends invalid `createSession` mutations using authenticated and
unauthenticated callers.

## Assertions

- Missing required sport, start time, and location fields are rejected by the
  GraphQL input contract.
- Whitespace-only sport and location are rejected with descriptive messages.
- Invalid start timestamps, an end time before the start, and invalid map
  coordinates are rejected.
- Capacities of 1, 51, and 2.5 are rejected; valid capacity is a whole number
  from 2 through 50.
- Before the valid create mutation, the script verifies that the invalid
  requests have not persisted a session for its test host.

## Execution

Run from the repository root after the CI test environment starts the backend:

```sh
npm run test:integration
```

This command is part of the GitHub Actions Backend test job. The pull request
for this evidence records its CI result; no shared or production database is
used.
