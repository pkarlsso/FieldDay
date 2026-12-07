# k6 local smoke result — 2026-12-01

**Purpose:** Validate that `tests/load/discovery-staging.k6.js` executes,
checks both endpoints, and enforces its thresholds. This is not a capacity or
production result.

**Environment:** macOS local runner, k6 2.4.0, FieldDay branch
`phase12-k6-load-tests`.

**Target:** A disposable `127.0.0.1:18089` HTTP harness returning a healthy
`/health` response and an empty public `getSessions` GraphQL response. No
FieldDay database, AWS service, Google Cloud service, accounts, sessions, or
production endpoint was touched.

**Command:**

```sh
FIELD_DAY_LOAD_URL=http://127.0.0.1:18089 \
  k6 run --stage 2s:1 --stage 3s:2 --stage 2s:0 \
  tests/load/discovery-staging.k6.js
```

**Observed result:** PASS. Eight iterations completed with 24/24 checks
successful, 0% failed HTTP requests, p95 HTTP request duration of 3.29 ms,
and p95 discovery duration of 1.95 ms. These timings measure only the local
harness; they must not be used as FieldDay staging or production performance
claims.

**Next execution:** Run the same script against a dedicated, approved staging
API with a documented traffic/cost limit, then save the k6 terminal summary or
JSON output next to this record.
