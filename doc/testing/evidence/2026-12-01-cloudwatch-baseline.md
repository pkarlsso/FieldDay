# CloudWatch baseline — 2026-12-01

**Test:** TC-NFR3-01 — 30-day deployed-health observation  
**Status:** Partial — observation started; the required 30-day window has not elapsed.

## Read-only baseline

At 2026-12-01 19:02 UTC, the FieldDay AWS account reported the production
Elastic Beanstalk environment `fieldday-api-prod-v2` as `Ready`, `Green`, and
`Ok`. Enhanced health showed one healthy instance and no reported causes.

The environment is deployed from `main` as
`main-e5465174a2776d3825bd290e4eb8585b70a1853d-42547837618-1`.

## Monitoring configuration observed

- The environment has one EC2 instance in its Auto Scaling group. It has no
  load balancer.
- CloudWatch log groups exist for the engine, hooks, nginx access/error, and
  web stdout logs. Their observed retention is seven days.
- No CloudWatch metric, composite, or log alarms were configured at the time
  of this check.
- The `AWS/ElasticBeanstalk` `EnvironmentHealth` metric returned no datapoints
  for the queried seven-day window. That must be investigated before using the
  metric for an uptime calculation.

## What this does and does not prove

This establishes a dated, read-only healthy baseline and identifies the
monitoring gaps. It does **not** demonstrate 30 days of uptime, an alarm
response, multi-instance availability, or EC2 failover. The follow-up work is
tracked in [issue #542](https://github.com/pkarlsso/FieldDay/issues/542).
