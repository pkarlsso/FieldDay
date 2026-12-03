# k6 isolated staging result — 2026-12-01

**Purpose:** Run the public-discovery k6 script against FieldDay's isolated
staging backend. This is a conservative smoke run, not evidence that the
1,000-concurrent-user acceptance target has been met.

**Environment:** macOS local runner; k6 2.4.0; FieldDay branch
`phase12-k6-load-tests`; dedicated AWS API Gateway `staging` stage backed by a
separate Elastic Beanstalk environment and `fieldday_staging` MongoDB database.
The production API, database, accounts, and sessions were not used.

**Workload:** One virtual user ramped to five over 90 seconds, then down to
zero over 30 seconds. Each iteration issued only `GET /health` and the
signed-out public `getSessions(status: "upcoming")` GraphQL query. The script
does not create application records.

**Command:**

```sh
FIELD_DAY_LOAD_URL=https://<approved-api-id>.execute-api.us-east-2.amazonaws.com/staging \
K6_START_VUS=1 K6_TARGET_VUS=5 \
k6 run --summary-export k6-staging-summary.json \
  tests/load/discovery-staging.k6.js
```

**Observed result:** PASS. The run completed 249 iterations and 498 HTTP
requests. All 747 checks succeeded; HTTP failures were 0%. Overall HTTP p95
was 58.88 ms and discovery-query p95 was 63.29 ms, both under the script's
1,000 ms threshold. The highest observed virtual-user count was five.

**Safety guard verification:** After the run, the guard was strengthened to
reject the known production API Gateway hostname as well as production-looking
Elastic Beanstalk hosts. A no-traffic production-URL invocation failed during
initial validation, while a two-second staging rerun passed with 0% failures.

**Follow-up:** Keep this as the reproducible low-risk staging baseline. Before
claiming the NFR's 1,000-user target, agree a traffic/cost budget, increase the
load in stages while watching CloudWatch and Atlas, and attach that higher-load
result here.
