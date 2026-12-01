# OWASP ZAP staging baseline — 2026-12-01

## Scope

A non-destructive OWASP ZAP baseline scan was run against the approved staging
API only:

```text
https://lnt6maanv3.execute-api.us-east-2.amazonaws.com/staging
```

The target passed the repository's staging-target guard. The scan used ZAP
2.17.1 with `zap-baseline.py`; it was not an authenticated or active attack
scan. The raw HTML and JSON reports are retained locally under the temporary
scan directory and are not committed because they can contain request details.

## Result

The scan reached one site and reported no Critical alerts. It reported the
following findings, so TC-NFR2-03 remains **Partial**:

| Risk | Finding | Instances |
| --- | --- | ---: |
| Medium | CSP: Failure to Define Directive with No Fallback | 1 |
| Low | Permissions Policy Header Not Set | 1 |
| Low | Server leaks information via `X-Powered-By` | 1 |
| Low | Strict-Transport-Security Header Not Set | 3 |
| Informational | Storable and Cacheable Content | 4 |

## Follow-up

The next security change should disable Express's `X-Powered-By` header and
add appropriate API security headers without weakening the existing CORS or
CSRF behavior. After that deployment reaches staging, rerun the same guarded
baseline and attach the new outcome here.
