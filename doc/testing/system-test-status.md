# System-test status

Last updated: 2026-12-01

This is the short operational companion to the full [verification test
inventory](verification-test-inventory.md). It does not turn a planned test
into a pass. A result is complete only when the linked issue contains dated
execution evidence.

## Already proven by CI or recorded testing

- Unit, integration, authorization, session lifecycle, account, profile, and
  local realtime regressions run in the GitHub Actions backend test job.
- The deployed production health endpoint returned HTTP 200 and successfully
  negotiated a trusted TLS 1.2 connection on 2026-12-01. This is a transport
  check; the separate staging endpoint negotiated TLS 1.3. Atlas console and
  vendor evidence now complete the stated Atlas encryption/TLS criterion in
  [PR #557](https://github.com/pkarlsso/FieldDay/pull/557). That does not
  include secret rotation or customer-managed keys.
- The production Elastic Beanstalk environment is currently `Ok` on one
  instance, with about 63 days of observed instance runtime and zero configured
  CloudWatch alarms. Short 4xx-driven health transitions mean this is not yet a
  defensible 30-day availability result; see [CloudWatch evidence](evidence/2026-12-01-cloudwatch-baseline.md).
- Guarded staging k6 evidence in [PR #476](https://github.com/pkarlsso/FieldDay/pull/476)
  includes a two-minute 25-VU read-only run: 1,240 iterations, 2,480 requests,
  3,720/3,720 checks passing, 0% failures, 54.53 ms HTTP p95, and 58.16 ms
  discovery p95. This is not a 1,000-user capacity claim.
- CI-backed local Socket.IO evidence in [PR #556](https://github.com/pkarlsso/FieldDay/pull/556)
  covers 10 joined recipients, 100 ordered messages, reconnect/history, and
  unauthorized access rejection. It is not yet a deployed mobile-network test.
- A guarded non-destructive ZAP baseline completed against staging and found no
  Critical alert. CSP, Permissions-Policy, HSTS, and `X-Powered-By` findings
  are documented; remediation is [PR #560](https://github.com/pkarlsso/FieldDay/pull/560).
- iOS/TestFlight and manual reports exist for selected core workflows. See the
  [testing README](README.md) and inventory evidence links.

## Active system-test work

| Area | Work item | What is still needed |
| --- | --- | --- |
| CloudWatch uptime | #542 | Baseline recorded: one production instance is `Ok`; investigate 4xx-derived health noise, configure alarms, then complete the 30-day observation. |
| Cellular discovery timing | #543 | Physical devices, cellular connection, 50-session dataset, timings. |
| Atlas query profiling | #544 | The active Free-tier Atlas cluster exposes Query Diagnostics as an upgrade-only feature; use an approved paid/dedicated staging cluster or an alternative accepted measurement method. |
| OWASP ZAP | #545 | Baseline evidence exists. Merge/deploy #560, repeat baseline, then plan an authenticated staging scan with disposable accounts. |
| Socket.IO delivery/load/reconnect | #546 | Local integration evidence exists. Add authenticated staging/mobile timing evidence if the requirement needs a deployed result. |
| Socket.IO authorization | #547 | Local authorization evidence exists. Add staging evidence only if the requirement explicitly needs it. |
| TLS, Atlas encryption, secret handling | #548 | Encryption/TLS criterion is complete. Secret rotation, least privilege, backups, and customer-managed keys remain separate review items. |
| Usability and SUS | #549 | Moderated first-time-user sessions and anonymized results. |
| Remote push/reminder timing | #550 | Physical TestFlight-capable device and a scheduled controlled session. |

## What the ZAP workflow does

`System Test / OWASP ZAP Staging Scan` is manual by design. It accepts only a
clearly named staging/test host, rejects the known FieldDay production API, and
runs ZAP's non-destructive baseline scan. Download its artifact and attach the
report to #545. It does not replace an authenticated scan or human review.

## Execution rule

Do not run load, security, profiler, or failover tests against production.
Use a named staging target with synthetic accounts and data. Record the build,
endpoint, test date, command/workflow run, observed result, and any defect in
the linked issue and the verification inventory.
