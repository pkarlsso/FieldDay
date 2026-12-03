# CloudWatch baseline — 2026-12-01

**Test:** TC-NFR3-01 — 30-day deployed-health observation  
**Status:** Partial — observation started; the required 30-day window has not elapsed.

## Read-only baseline

At 2026-12-01 19:02 UTC, the FieldDay AWS account reported the production
Elastic Beanstalk environment `fieldday-api-prod-v2` as `Ready`, `Green`, and
`Ok`. Enhanced health showed one healthy instance and no reported causes.

At the subsequent console check on the same date, the single enhanced-health
instance was still `Ok` and had been running for approximately 63 days. The
ten-second monitoring window contained no traffic at that instant. This is
useful current-health evidence, but instance runtime is not a measured 30-day
service-uptime calculation.

The environment is deployed from `main` as
`main-e5465174a2776d3825bd290e4eb8585b70a1853d-42547837618-1`.

## Monitoring configuration observed

- The environment has one EC2 instance in its Auto Scaling group. It has no
  load balancer.
- CloudWatch log groups exist for the engine, hooks, nginx access/error, and
  web stdout logs. Their observed retention is seven days.
- No CloudWatch metric, composite, or log alarms were configured at the time
  of this check.
- The correctly dimensioned `AWS/ElasticBeanstalk` `EnvironmentHealth` metric
  returned 168 hourly datapoints for the preceding seven days. Most have a
  minimum and maximum of `0`; three hourly buckets have a maximum of `25` and
  average of `0.4167` (2026-11-25 13:10 UTC, 2026-11-29 23:10 UTC, and
  2026-11-30 01:10 UTC). This is a real signal to investigate before
  calculating or claiming uptime. No `ApplicationRequests5xx` datapoints were
  returned for the same query window.

## What this does and does not prove

This establishes a dated, read-only healthy baseline and identifies the
monitoring gaps. It does **not** demonstrate 30 days of uptime, an alarm
response, multi-instance availability, or EC2 failover. The follow-up work is
tracked in [issue #542](https://github.com/pkarlsso/FieldDay/issues/542).

## Initial event investigation

Elastic Beanstalk events correlate the three nonzero metric buckets with
one-minute `Ok` to `Severe` transitions caused by 100% HTTP 4xx traffic. A
read-only nginx access-log sample for the most recent event contains automated
requests for non-existent WordPress/PHP paths, each correctly answered with
404, rather than FieldDay application errors. The environment returned to
`Ok` within about one minute each time.

This explains the observed signal as public probing/noise, not demonstrated
FieldDay downtime. It is still a reliability-monitoring gap: the team needs a
health signal and alarm policy that distinguishes hostile or irrelevant 4xx
traffic from an application availability failure before it can calculate a
defensible uptime figure.
