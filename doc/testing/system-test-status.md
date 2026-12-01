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
  partial pass, not proof of Atlas encryption at rest; see
  [TLS evidence](evidence/2026-12-01-api-health-tls.md).
- Local realtime coverage includes WebSocket and long-polling transport,
  roster-event delivery, reconnect/refetch behavior, capacity races, and
  private-session event audiences. It is not a deployed high-volume chat test.
- iOS/TestFlight and manual reports exist for selected core workflows. See the
  [testing README](README.md) and inventory evidence links.

## Active system-test work

| Area | Work item | What is still needed |
| --- | --- | --- |
| CloudWatch uptime | #542 | Baseline recorded: production is currently healthy; investigate three nonzero health buckets, then complete the 30-day observation and alarms. |
| Cellular discovery timing | #543 | Physical devices, cellular connection, 50-session dataset, timings. |
| Atlas query profiling | #544 | Isolated/staging dataset and controlled profiler evidence. |
| OWASP ZAP | #545 | A staging URL, then run the guarded manual workflow and attach the report. |
| Socket.IO delivery/load/reconnect | #546 | Authenticated staging harness and timing/order evidence. |
| Socket.IO authorization | #547 | Controlled unauthorized-client test evidence. |
| TLS, Atlas encryption, secret handling | #548 | Console and endpoint scan evidence. |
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
