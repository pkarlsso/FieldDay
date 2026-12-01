# Staging HTTPS/TLS evidence — 2026-12-01

## Scope

This is live transport-security evidence for the FieldDay staging API only. It
does **not** verify MongoDB Atlas encryption at rest, Atlas client-to-database
TLS settings, secret-manager access controls, or the production environment.

## Endpoint checked

`https://lnt6maanv3.execute-api.us-east-2.amazonaws.com/staging/health`

## Commands and observed result

```sh
curl --fail --silent --show-error --output /dev/null \
  --write-out 'HTTP %{http_code}\n' \
  https://lnt6maanv3.execute-api.us-east-2.amazonaws.com/staging/health
```

Result: `HTTP 200`.

```sh
openssl s_client \
  -connect lnt6maanv3.execute-api.us-east-2.amazonaws.com:443 \
  -servername lnt6maanv3.execute-api.us-east-2.amazonaws.com \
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
valid certificate and negotiated TLS 1.3. That supports the API transport part
of TC-NFR2-05 only. The remaining Atlas and secrets evidence is tracked by
[issue #548](https://github.com/pkarlsso/FieldDay/issues/548), so the full test
case remains partial.
