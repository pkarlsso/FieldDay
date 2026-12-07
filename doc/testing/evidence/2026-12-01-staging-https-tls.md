# Staging HTTPS/TLS evidence — 2026-12-01

## Scope

This is live transport-security evidence for the FieldDay staging API only.
The corresponding Atlas storage and database-transport review is recorded in
[Atlas encryption and transport evidence](2026-12-01-atlas-encryption-transport.md).
Neither record verifies secret-manager access controls or the production
environment.

## Endpoint checked

`https://<staging-api-id>.execute-api.us-east-2.amazonaws.com/staging/health`

## Commands and observed result

```sh
curl --fail --silent --show-error --output /dev/null \
  --write-out 'HTTP %{http_code}\n' \
  https://<staging-api-id>.execute-api.us-east-2.amazonaws.com/staging/health
```

Result: `HTTP 200`.

```sh
openssl s_client \
  -connect <staging-api-id>.execute-api.us-east-2.amazonaws.com:443 \
  -servername <staging-api-id>.execute-api.us-east-2.amazonaws.com \
  </dev/null 2>/dev/null
```

Relevant output:

```text
subject=/CN=*.execute-api.us-east-2.amazonaws.com
Protocol  : TLSv1.3
Cipher    : AEAD-AES128-GCM-SHA256
Verify return code: 0 (ok)
```

## Result and remaining work

The publicly reachable staging health endpoint was available over HTTPS with a
valid certificate and negotiated TLS 1.3. Together with the Atlas review, this
completes TC-NFR2-05's stated encryption-at-rest and encryption-in-transit
criterion. Secret handling is intentionally tracked separately in
[issue #548](https://github.com/pkarlsso/FieldDay/issues/548).
