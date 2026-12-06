# k6 isolated staging rerun — 2026-12-01

## Scope

This is a repeat of the guarded low-impact staging smoke. It targeted only:

- `GET /health`
- the signed-out public `getSessions(status: "upcoming")` GraphQL query

It did not create or modify accounts, sessions, chats, ratings, or production
data.

## Target and workload

Target: `<approved-staging-api>/staging`

The script's built-in guard accepted the HTTPS URL because its path explicitly
uses `/staging`; it rejects the known production API and ambiguous targets.
The run ramped from one to five virtual users and back down over two minutes.

```sh
FIELD_DAY_LOAD_URL=<approved-staging-api>/staging \
K6_START_VUS=1 K6_TARGET_VUS=5 \
k6 run --summary-export k6-staging-summary-rerun.json \
  tests/load/discovery-staging.k6.js
```

## Result

| Metric | Result |
| --- | --- |
| Completed iterations | 250 |
| HTTP requests | 500 |
| Checks | 750/750 passed (100%) |
| HTTP failure rate | 0.00% |
| HTTP request p95 | 58.36 ms |
| Discovery duration p95 | 60.48 ms |
| Maximum virtual users | 5 |

All configured thresholds passed: HTTP and discovery p95 were below 1,000 ms,
and HTTP failure rate was below 1%.

## Interpretation

This is repeatable, low-risk staging evidence that the public health and
discovery path performed well at five virtual users. It is not capacity proof
for the 1,000-user NFR, a mobile-network measurement, or a production test.
Increase load only after the team agrees a traffic/cost budget and watches the
staging environment and database. The staging database still shares Atlas
cluster capacity with production.
