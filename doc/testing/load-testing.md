# Staging load testing

Use this procedure only against a dedicated staging API with an approved
traffic and cost budget. The k6 script refuses URLs that look like the
production Elastic Beanstalk endpoint.

The target policy is shared with the Node staging system-test workflow and is
implemented in `scripts/staging-target.mjs`.

The current staging API uses a separate database on the same Atlas cluster as
production. Load runs consume shared cluster capacity. Start at five VUs and
keep runs small until staging has a dedicated cluster.

## What it covers

`tests/load/discovery-staging.k6.js` repeatedly checks the health endpoint and
the signed-out public discovery query. It measures request errors and p95
latency. It does not create accounts, sessions, messages, or ratings, so the
run leaves no application records behind.

## Run it

1. Obtain an approved HTTPS staging endpoint, such as
   `https://staging.example.com` or an API Gateway endpoint whose path is
   explicitly `/staging`.
2. Install [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/) on the
   runner; it is intentionally not an application dependency.
3. Start conservatively:

   ```sh
   FIELD_DAY_LOAD_URL=https://staging.example.com K6_TARGET_VUS=5 k6 run tests/load/discovery-staging.k6.js
   ```

4. Increase `K6_START_VUS` and `K6_TARGET_VUS` only after the prior run meets
   the thresholds and the team approves the higher load.
5. Save the terminal summary or k6 JSON output under `doc/testing/evidence/`
   with the date, commit, environment, virtual-user settings, p95, error rate,
   and pass/fail result. Link that evidence from the verification inventory.

A [local script smoke result](evidence/2026-12-01-k6-local-smoke.md) verifies
the runner mechanics only. It is not a staging or production load result.

Do not run this script against production. The script rejects the known
FieldDay production API Gateway hostname, production-looking Elastic Beanstalk
hosts, and ambiguous non-local URLs before issuing requests. A production
release needs its own change approval, monitoring plan, and traffic limit.
