# Isolated staging health observation — 2026-12-01

**Purpose:** Record the initial CloudWatch observation for FieldDay's isolated
staging backend. This is an operational snapshot, not evidence of the 30-day
availability target.

**Environment:** `fieldday-api-staging` Elastic Beanstalk environment behind
the dedicated HTTPS API Gateway `staging` stage. It uses the separate
`fieldday_staging` MongoDB database; production was not queried or exercised.

**Observation:** CloudWatch `AWS/ElasticBeanstalk` `EnvironmentHealth` at a
five-minute period returned four samples on 2026-12-01, all with value `0`
(Green). The `ApplicationRequests5xx` metric returned no samples for the same
24-hour query window. The environment control plane simultaneously reported
`Ready`, `Green`, and `Ok`.

**Interpretation:** This establishes that the new staging environment was
healthy during the observation. An empty 5xx series means no datapoints were
published in that window; it is not proof that no future request can fail.

**Follow-up:** Retain a 30-day window before marking TC-NFR3-01 complete. Run
failover and chat-reconnect testing only against this isolated staging
environment, and attach those results separately.
