# ADR-004 — self-hosted authentication, local authorization and sessions

Status: **Accepted direction; local evidence gate open; not production-ready**
Date: 2026-10-29
Supersedes: the managed-identity-provider direction in the previous ADR-004 revision
Change record: `milestones/m0-feasibility/change-identity-self-hosted.md`
Trace: `CON-008`–`CON-011`, `FUN-029`–`FUN-035`, `FUN-053`, `FUN-058`, `NFR-005`–`NFR-015`, `EDG-008`–`EDG-010`, `ASM-005`, `DEP-003`, `RSK-004`, `RSK-005`, `RSK-008`, `ACC-003`, `ACC-007`–`ACC-008`

## Context and rationale

The human approved replacing the proposed WorkOS/Supabase managed-identity evaluation with a basic self-hosted/local authentication path to avoid an expected recurring managed-service cost of about $25 per month. The existing provider-neutral identity policy harness passes 11 local scenarios, but it is an in-memory model and does not prove a secure authentication implementation.

This decision changes the implementation and evidence source, not the product promise or risk tolerance. Passwordless customer access, one MFA-protected owner, safe recovery, revocable sessions, server-side authorization, trilingual accessible UX, auditability and protection of reservations/documents/welcome secrets remain non-negotiable.

Self-hosted authentication is not free identity. Application hosting, transactional email/SMTP, database/storage, monitoring, backups, secret/key management, security maintenance and operator time still have costs. Avoiding a subscription transfers more security and operational responsibility to Chez Nours.

## Decision

Build a small application-owned authentication module inside the initial modular application. Do not create a separate identity microservice. The module owns OTP challenges, local sessions, owner MFA evidence and authentication security events. The application domain continues to own customer IDs, reservation relationships, traveler grants, owner role, field/action authorization, welcome-release policy and durable audit.

The public adapter remains provider-neutral:

```text
startCustomerOtp(normalizedEmail, requestContext)
completeCustomerOtp(challengeId, code, requestContext)
authenticate(serverRequest)
listOwnSessions(customerId)
revokeOwnSession(customerId, sessionId)
beginVerifiedEmailChange(customerId, newEmail)
confirmVerifiedEmailChange(challengeId, code)
beginOwnerReauthentication(ownerId)
verifyOwnerSecondFactor(ownerId, proof)
```

Internal customer IDs never depend on email or the authentication implementation. A future managed provider can be introduced by mapping its verified subject to the same immutable customer ID and migrating/revoking sessions without changing reservation foreign keys.

## Required local primitives

### Customer OTP

- Generate codes and challenge/session identifiers with an operating-system cryptographically secure random generator; do not use application PRNGs.
- Store no plaintext OTP. Because a short numeric code has low entropy, store a keyed verifier (for example HMAC with an independently managed pepper over challenge identity and code), not an unkeyed fast hash that enables trivial offline enumeration.
- Bind each challenge to normalized email, purpose, creation/expiry, attempt ceiling, supersession state and request-risk metadata. Codes are single-use, short-lived and invalid after a newer challenge is issued.
- Apply durable per-email, per-IP/network and global abuse limits with bounded resend. Return the same status/body and a deliberately normalized timing envelope for known, unknown, closed and throttled identities; detailed reasons stay in redacted security telemetry.
- Email is a mutable verified attribute, never the customer or reservation primary key. Booking remains possible before sign-in; linking occurs only after verified-email proof and idempotent reconciliation.

### Browser sessions

- Issue an opaque high-entropy session credential only in `__Host-cn_session` with `Secure`, `HttpOnly`, `Path=/`, no `Domain`, and a tested `SameSite` policy. Store only a keyed digest/identifier server-side; rotate after authentication, privilege change and fresh owner proof.
- No OTP, session credential, MFA secret or recovery code may enter Web Storage, URL/query/fragment, analytics, client-readable state, logs or email templates beyond the one intended OTP delivery.
- Enforce bounded idle and absolute expiry, server-side list/revoke, device metadata minimization, `Cache-Control: no-store` for authenticated/sensitive responses, and immediate authorization checks against current session state.
- Unsafe cookie-authenticated methods require Origin/Fetch-Metadata validation and a CSRF token. Authentication does not replace object/action/field authorization.

### Owner MFA and recovery

- Exactly one owner is provisioned out of band; there is no public registration, self-promotion or email-only owner recovery.
- Owner access requires a first factor plus TOTP MFA implemented with a maintained, reviewed library. Store the TOTP seed encrypted with a separately managed key; display it only during controlled enrollment. Recovery codes are high-entropy, one-time and stored as keyed/slow verifiers.
- High-impact actions require server-checked MFA assurance and active reauthentication no older than five minutes. A refreshed session does not refresh authentication age.
- Enrollment, factor replacement and recovery require a documented owner-verification ceremony, fresh proof, alert, session revocation and immutable audit entry. Loss of all factors fails closed to manual recovery; no hidden bypass exists.

Passkeys may be added later after separate feasibility evidence; they are not required to make the initial local spike pass and may not weaken TOTP/fresh-auth behavior.

## Authorization and traveler access

Every protected request loads the current session and domain relationship server-side. Cross-customer object access returns the same not-found projection as an absent object. UI hiding is never authorization.

Traveler access uses an application-owned, random, hashed, expiring, single-use reservation grant bound to the exact intended verified subject/email. It exposes only itinerary and currently released welcome fields, never profile, billing, documents, payment, cancellation or owner controls. Revocation applies on the next request.

## Email and asynchronous work

Self-hosting authentication does not mean self-hosting Internet email. OTP delivery uses the common transactional-email boundary and durable outbox. Local development uses a non-delivering mail sink; private staging uses controlled recipients and a separately approved SMTP/API configuration. Production requires authenticated sending domains, bounce/complaint/failure visibility, retry ceilings and a supported recovery route under `NFR-010` and `QAF-007`.

OTP material is generated before enqueue, but the durable outbox must contain only a separately encrypted/sealed, purpose-bound delivery payload; it may not store the code in plaintext. Only the mail worker can open it, and the sealed payload is removed after terminal delivery or challenge expiry according to the approved retention policy. Retained provider evidence is minimized and the application never logs the code. Challenge expiry and consumption remain authoritative even if email is delayed or duplicated.

## Data, secrets and recovery

Authentication tables share the selected transactional datastore but are isolated by module/API and least privilege. Versioned records include customer identity mappings, verified-email history, challenges, sessions, MFA factors, recovery-code state, rate-limit state and security audit references. Retention/deletion follows the approved `QAF-010` inventory; security evidence is minimized and retained only as justified.

OTP/session peppers, encryption keys and SMTP credentials live in managed secret storage outside the database and repository. Keys need identifiers, rotation, overlap and incident-revocation procedures. A database-only restore is insufficient if the corresponding key version is unavailable; recovery exercises must cover protected key availability without exposing key material.

After restore, sessions/challenges whose integrity or current revocation state is uncertain fail closed. Owner factors and customer relationships require integrity checks before authenticated features reopen. Recovery follows binding `QAF-002`; local export/import is not production recovery evidence.

## Explicit scope and limitations

Launch authentication includes customer email OTP, local session list/revoke, verified email change/recovery, the single owner with TOTP/fresh auth, reservation-scoped traveler grants, redacted security audit and provider-neutral migration mapping.

It excludes passwords, social/federated login, SMS OTP, multiple owners/staff roles, public owner enrollment, autonomous account merging, biometric/passkey promises, home-grown cryptographic algorithms, a custom SMTP server and any authentication bypass during dependency outage.

Use maintained standard libraries for CSPRNG, HMAC/constant-time comparison, encryption, TOTP, cookie parsing and CSRF primitives. Pin versions, scan dependencies and review security advisories. The local M0 policy harness is a regression seed, not production code.

## Evidence and rejected alternatives

- Retained evidence: `spikes/m0/identity/README.md`; `cd spikes/m0/identity && npm test` currently proves 11 provider-neutral policy scenarios only.
- Replaced evidence gate: a WorkOS/Supabase staging trial is no longer required for this architecture direction. It is replaced by the database-backed HTTP/browser/SMTP-sink evidence defined in the change record.
- Rejected: client-only authorization, email as identity key, plaintext or reversibly stored OTPs, unkeyed OTP hashes, bearer credentials in Web Storage, cookie sessions without CSRF defenses, email-only owner recovery, custom cryptographic algorithms, self-service owner promotion, or unsafe local bypass during outage.
- Deferred alternative: a managed identity provider remains an exit/migration option if local security, usability, delivery or operating cost cannot meet acceptance.

## Operational ownership

The Lead Developer owns authentication design, dependency/key/session controls and incident runbooks; Backend Developer owns implementation and migrations; Frontend Developer owns accessible trilingual OTP/session/recovery UX; QA controls evidence sufficiency and security regression; the Product Owner/owner owns the sole-owner recovery ceremony, support promise and operating availability; qualified privacy/security review remains required before production.

At least one named technical operator must own dependency updates, abuse/lockout alerts, SMTP health, key rotation, backup/restore, incident response and emergency session revocation. If that sustainable ownership cannot be named and rehearsed, the self-hosted path is not production-feasible and the managed-provider option must be reconsidered.

## Acceptance status

The direction is accepted, but M0-SPK-04 is **not closed** and the architecture is **not production-ready**. The local spike and later walking skeleton must meet `milestones/m0-feasibility/change-identity-self-hosted.md`. Production additionally requires the security, privacy, email, monitoring, recovery and operational gates recorded there. No requirement is waived by the cost decision.
