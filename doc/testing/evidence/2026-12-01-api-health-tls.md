# Deployed API health and TLS evidence — 2026-12-01

## Scope

This is a read-only production transport check for `TC-NFR2-05`. It does not
scan the API, mutate data, load test it, or prove MongoDB Atlas encryption at
rest.

## Target

`https://sgbtn5pq84.execute-api.us-east-2.amazonaws.com/health`

## Commands

```bash
curl --fail --silent --show-error --max-time 20 \
  -D health-headers.txt -o health-body.txt \
  https://sgbtn5pq84.execute-api.us-east-2.amazonaws.com/health

openssl s_client \
  -connect sgbtn5pq84.execute-api.us-east-2.amazonaws.com:443 \
  -servername sgbtn5pq84.execute-api.us-east-2.amazonaws.com \
  -tls1_2 </dev/null
```

## Observed result

- Health endpoint: `HTTP/2 200`, response body `{"status":"ok"}`.
- TLS 1.2 handshake: succeeded.
- Certificate subject: `*.execute-api.us-east-2.amazonaws.com`.
- Certificate issuer: `Amazon RSA 2048 M01`.
- OpenSSL verification: `Verify return code: 0 (ok)`.
- Negotiated cipher: `ECDHE-RSA-AES128-GCM-SHA256`.

## Result

**Partial pass.** The public API is healthy and supports a trusted TLS 1.2
connection. Atlas encryption-at-rest and database transport settings still
need controlled Atlas-console evidence under issue #548.
