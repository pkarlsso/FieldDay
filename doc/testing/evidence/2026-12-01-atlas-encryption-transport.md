# Atlas encryption and transport review — 2026-12-01

**Test:** TC-NFR2-05 — Atlas encryption at rest and TLS in transit  
**Result:** Complete for the stated encryption/TLS criterion

## Console observations

The signed-in FieldDay Atlas project showed one active Atlas cluster on the
Free tier in one AWS region. Its IP access list contains individual `/32`
entries, including separately labelled FieldDay production and staging backend
sources; it does not use an unrestricted `0.0.0.0/0` entry.

The Advanced security page showed **Encryption at Rest using your Key
Management** disabled. That means the project is not using a customer-managed
KMS key; it does not mean data is unencrypted.

## Platform guarantees used for this review

MongoDB Atlas documents that encryption at rest is always enabled with
AES-256 and cannot be disabled, and that Atlas requires TLS for every database
connection. Atlas supports TLS 1.2 and 1.3.

- [Atlas encryption at rest overview](https://www.mongodb.com/docs/atlas/security-encryption-at-rest-overview/)
- [Atlas security FAQ: TLS and encryption](https://www.mongodb.com/docs/atlas/reference/faq/security/)
- [Atlas network security guidance](https://www.mongodb.com/docs/atlas/architecture/current/network-security/)

The corresponding live application endpoint completed a trusted TLS 1.3
handshake in [the staging transport check](2026-12-01-staging-https-tls.md).

## Scope boundary

This evidence completes the exact TC-NFR2-05 encryption/TLS requirement. It
does not prove customer-managed encryption, backup/restore readiness,
credential rotation, minimum database privileges, or application-field
encryption. Those are separate operational/security concerns and remain under
[issue #548](https://github.com/pkarlsso/FieldDay/issues/548).
