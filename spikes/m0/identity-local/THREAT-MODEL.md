# Threat model and production limitations

## Boundaries and controls

| Threat | Local evidence control | Residual production work |
|---|---|---|
| Account enumeration | identical OTP-start status/body; generic verification failure; local adapter exceptions are swallowed and recorded as redacted audit evidence; unknown/closed addresses create no delivery | measure/equalize observable timing across all classes, add global/verification limits, abuse telemetry and edge controls |
| OTP theft/brute force/replay | short TTL, HMAC+pepper verifier, transactionally capped wrong-attempt ceiling, supersession, single use, rate windows, synchronized two-connection ceiling test | managed secret rotation, distributed atomic rate limits, cooldown/global controls, durable sealed email outbox |
| Session theft/fixation | CSPRNG opaque token, digest-only storage, rotation, idle/absolute expiry, list/revoke/logout | TLS/HSTS, reviewed cookie and session libraries, global revocation latency tests |
| CSRF/cross-site requests | exact Origin, Fetch Metadata, synchronizer token, SameSite cookie | reverse-proxy/header trust review and browser matrix |
| IDOR/customer data leak | immutable customer UUID and relationship-scoped SQL; absent/foreign concealment | traveler grants, billing/document field policies, systematic authorization matrix |
| Owner compromise | explicit allowlist, OTP + TOTP AAL2, TOTP replay guard, five-minute fresh proof | reviewed TOTP library, controlled enrollment, factor replacement and recovery ceremony, alerts |
| Secret/log leakage | ignored random local secrets, hashed credentials, encrypted TOTP seed, redacted append-only audit, no credential logging | secret manager/KMS, key IDs and rotation, centralized redaction tests and access control |
| Data loss/inconsistent state | SQLite transactions and persistent state | HA datastore, encrypted backups, PITR/restore drills, key recovery and fail-closed post-restore reconciliation |

## Explicitly incomplete

Before any production use, replace or strengthen this spike with:

- TLS, HSTS, trusted-proxy configuration, restrictive security headers, and a production-only `Secure` `__Host-` cookie;
- real transactional SMTP/API delivery with authenticated domain, durable encrypted outbox, retries, bounce/complaint visibility, delay/duplication handling, and no plaintext OTP retention;
- shared atomic rate limiting and revocation for multiple processes/regions, HA, backups, PITR, restore/reconciliation rehearsals, and monitoring/alerting;
- managed secret storage, envelope encryption, versioned key rotation/overlap/revocation, and incident procedures;
- verified email change, secure customer and owner recovery, owner factor enrollment/replacement, one-time recovery codes, notifications, and emergency session revocation;
- reservation traveler invitation/revocation and complete field/action authorization; this evidence covers only the primary customer projection;
- dependency/advisory management, formal security and privacy review, penetration testing, log/analytics review, retention/deletion implementation, accessibility/browser testing, and an accountable operator;
- maintained reviewed implementations for TOTP, cookies, CSRF, and cryptographic formats. Node crypto primitives are used here only to make the local contract executable; passkeys remain separately deferred.

There is no password, JWT, Web Storage credential, real email, public listener, hidden bypass, external account, or production-data path in this directory. `NODE_ENV=production`, `AUTH_MODE=production`, and non-loopback hosts fail closed.

The process-local sink remains a basic spike adapter, not the future durable sealed outbox. Catching its exception preserves the non-enumerating public contract but does not provide retry, crash recovery, delivery state, idempotency, backlog alerting, or terminal cleanup. The remaining High QA gaps—including HTTPS/browser cookies, complete authorization and recovery lifecycles, maintained owner-MFA primitives, durable outbox, timing/global abuse evidence, operational recovery, and formal review—remain open.
