# M0 self-hosted identity QA plan

Date: 2026-10-29  
Owner: QA  
Implementation owner: Backend Developer / Lead Developer  
Decision under test: self-hosted/local customer OTP, sessions, and owner TOTP; application-owned authorization and audit  
Trace: `CON-008`–`CON-011`, `FUN-029`–`FUN-035`, `FUN-053`, `FUN-057`–`FUN-058`, `NFR-007`–`NFR-009`, `NFR-011`, `NFR-013`–`NFR-015`, `EDG-008`–`EDG-010`, `RSK-004`, `RSK-008`, `ACC-003`, `ACC-007`

## 1. Purpose and evidence boundary

This plan replaces the managed-provider execution gate in `M0-SPK-04` with evidence appropriate to the approved self-hosted/local authentication direction. It does not weaken the security, privacy, accessibility, recovery, or operational requirements.

M0 may close the identity architecture spike only when the actual database-backed local implementation—not the earlier in-memory policy harness—passes the blocking M0 evidence below. Local evidence can prove algorithms, storage boundaries, HTTP behavior, concurrency, restart persistence, and deterministic failure handling. It cannot prove production TLS termination, real SMTP delivery/reputation, Internet abuse resistance, production backup control planes, live monitoring/on-call, real-device accessibility, or operational recovery. Those remain explicit M1 or production gates.

No test result is a pass merely because the implementation is “local.” Missing evidence for a blocking item is a failed M0 identity gate.

## 2. Required test environments

| Environment | Permitted evidence | Prohibited claim |
|---|---|---|
| Deterministic unit/model | Clock-driven state transitions, cryptographic input/output properties, normalization, redaction, policy decisions | HTTP, cookie, database, concurrency, restart, SMTP, or production proof |
| Local integration | Actual selected database, migrations, transactions, HTTP server, process restart, fake/test mail adapter, isolated secrets, parallel clients | Managed backup/PITR, production TLS, real SMTP, Internet rate-limit effectiveness, HA/SLA |
| Local browser over HTTPS | Cookie attributes, CSRF/origin/fetch-metadata, navigation, OTP form behavior, logout/revoke, basic accessibility and locales | Public-domain/TLS/CDN/WAF or broad browser-matrix proof |
| Private M1 staging | Integrated UI, selected SMTP sandbox, production-like reverse proxy/TLS, monitoring, backup/restore, trilingual/browser/AT matrix | Production deliverability, production incident readiness, or real-user safety |
| Production-readiness rehearsal | Real configuration validation, restore/runbooks, alert routing, domain email authentication, abuse and continuity controls using synthetic/non-destructive procedures | Go-live authorization by itself |

All identities, addresses, reservations, codes, and inboxes used before production must be synthetic. No real guest data or real access instructions may enter local fixtures.

## 3. Blocking automated evidence for M0

### 3.1 Enumeration resistance

Trace: `FUN-030`, `EDG-008`, `RSK-004`.

Automated HTTP tests must prove:

- known, unknown, closed, throttled, and recently challenged customer email inputs return the same externally observable accepted status, response schema, content length class, cache headers, and localization behavior;
- invalid email syntax may return a validation error, but the response cannot disclose whether a valid normalized address exists;
- login completion uses one generic authentication-failed response for wrong, expired, replayed, superseded, exhausted, deleted, and unknown challenges;
- reservation/account lookup returns the same not-found response for nonexistent and unauthorized objects;
- response timing is measured under a controlled local profile with at least 200 requests per known/unknown/closed class; median and p95 deltas must remain within the Lead Developer-approved noise envelope (initial maximum 100 ms) and no branch may perform a synchronous existence-dependent external call;
- rate-limit responses and `Retry-After` behavior do not vary by account existence.

The timing check is diagnostic evidence, not permission to add an artificial sleep. Architecture must equalize the work path and enqueue delivery asynchronously.

### 3.2 Customer OTP lifecycle

Trace: `CON-009`, `FUN-029`–`FUN-030`, `NFR-007`, `NFR-013`–`NFR-014`, `EDG-008`–`EDG-009`.

Blocking tests must prove:

- codes are generated with an operating-system cryptographically secure random source; no PRNG seed, timestamp, counter, address hash, predictable UUID, or test code is accepted outside an explicit test adapter;
- numeric codes provide at least six digits, are uniformly sampled without modulo bias, and have a configured TTL no longer than ten minutes;
- the database stores only a one-way verifier (keyed hash/HMAC with a separately managed pepper or an equivalently reviewed construction), never the raw code; database/log snapshots contain no raw code;
- a newly issued challenge supersedes every older unconsumed challenge for the same purpose/address; old-code completion fails generically;
- successful consumption is atomic and single-use under parallel completion attempts: exactly one succeeds;
- wrong attempts are atomically counted, bounded, and terminal after the configured maximum; concurrency cannot exceed the attempt ceiling;
- expiry is enforced on every consume path using the authoritative server clock; cleanup timing is not relied on for correctness;
- resend cooldown and per-address, per-IP, and global abuse limits are enforced atomically with generic results; normalized-address variants cannot bypass the limit;
- rate-limit keys do not store raw email where a keyed digest suffices and do not leak through metrics/logs;
- a later successful booking/account-link operation requires verified proof and remains idempotent; unverified matching email never links a reservation.

Exact TTL, attempt, cooldown, and rate values must be configuration with safe production defaults, documented rationale, and deterministic tests. Any development override must be impossible to enable silently in production.

### 3.3 Session lifecycle and storage

Trace: `FUN-029`–`FUN-031`, `NFR-007`, `NFR-013`–`NFR-014`, `EDG-008`–`EDG-010`.

Blocking tests must prove:

- authentication creates an opaque token with at least 256 bits of CSPRNG entropy; only a cryptographic token digest is stored;
- raw tokens never appear in the database, application logs, audit payloads, analytics, URLs, HTML, error messages, or session-list responses;
- session fixation is prevented: authentication, privilege change, verified email change, owner step-up, and recovery rotate the token and invalidate the replaced credential as specified;
- idle and absolute expiry are both enforced server-side with a controllable clock; activity cannot extend beyond absolute expiry;
- session list exposes only minimized device/session metadata and never a reusable credential;
- revoke-one, revoke-others, logout-current, and security-wide revoke take effect on the next protected authorization check; parallel revoke/use races fail closed;
- a revoked/expired/deleted-account session cannot be refreshed or restored by replay;
- authenticated and sensitive responses use `Cache-Control: no-store` and cannot be cached through the tested application boundary;
- restart preserves valid sessions and revocation state in the actual database; no process-memory-only truth is required;
- database constraints prevent duplicate token digests and inconsistent subject/session relationships.

The Lead Developer must approve explicit customer and owner idle/absolute lifetimes before declaring M0 identity acceptance. Owner sessions must be materially shorter than customer remembered access; fresh high-impact authorization remains at most five minutes under `FUN-058`.

### 3.4 Cookie and request-forgery defenses

Trace: `FUN-031`, `FUN-058`, `NFR-007`, `NFR-014`.

Blocking local-HTTPS browser/HTTP tests must prove:

- production session cookie name uses a `__Host-` prefix and carries `Secure`, `HttpOnly`, `Path=/`, no `Domain`, and the approved `SameSite` value;
- cookie scope, expiry, rotation, deletion, and duplicate-cookie handling are deterministic;
- no bearer/session credential is written to `localStorage`, `sessionStorage`, IndexedDB, URL/query/fragment, referrer, or client logs;
- every unsafe cookie-authenticated browser method validates an unpredictable session-bound CSRF token and same-origin `Origin`; cross-site or mismatched `Origin` is rejected;
- `Sec-Fetch-Site`/Fetch Metadata rejects cross-site browser requests when present; absence is handled by an explicit conservative policy rather than bypass;
- safe methods are side-effect-free; method override and content-type variations cannot bypass protection;
- Stripe/email navigation returns do not weaken CSRF or session rotation behavior.

**Local exception:** if plain HTTP loopback is required for developer convenience, it must use a different development-only cookie name, remain host-only and `HttpOnly`, bind only to loopback, display a non-production marker, and be rejected when production mode is enabled. Plain-HTTP evidence cannot close the production-cookie item; M0 requires at least one reproducible local-HTTPS `__Host-` test.

### 3.5 Cross-customer and traveler authorization

Trace: `FUN-032`–`FUN-035`, `FUN-053`, `EDG-008`–`EDG-010`, `RSK-004`, `ACC-003`.

Automated authorization-matrix tests must cover anonymous, verified primary booker A, verified primary booker B, invited traveler, revoked/expired traveler, closed customer, owner, background worker, and provider callback across:

- reservation list/detail and status;
- financial-document metadata/download;
- contact/profile fields and email change;
- modification/cancellation requests;
- traveler invites and grants;
- welcome locked/released fields and downloads;
- communication history;
- owner customer/reservation actions and audit access.

Every protected query must constrain by the current server-side relationship, not filter after loading by caller-supplied ID. Unauthorized and nonexistent object responses must be indistinguishable. Over-posting and field-level mutation attempts must fail. Traveler grants must be random, stored hashed, exact-subject/address bound after verification, expiring, single-use, reservation-scoped, revocable, and exclude profile, billing, payment, invoice, cancellation, and change permissions.

### 3.6 Owner allowlist, TOTP, fresh authentication, and recovery limitation

Trace: `CON-010`, `FUN-053`, `FUN-058`, `NFR-007`, `RSK-004`.

Blocking tests must prove:

- there is exactly one explicitly configured/provisioned owner identity at launch; no registration, email match, database role edit through a public endpoint, invite, or customer action can self-promote;
- TOTP enrollment uses a CSPRNG secret, displays it only through the protected enrollment ceremony, stores it encrypted with a versioned key, and never logs or returns it afterward;
- TOTP verification follows the reviewed standard parameters, uses constant-time comparison, accepts only the approved clock window, prevents reuse of an accepted time step, and is attempt/rate limited;
- owner authorization requires the allowlisted identity plus completed TOTP (`aal2`); customer OTP alone is never owner assurance;
- high-impact actions reject `aal1`, stale `aal2`, revoked sessions, and authentication age over five minutes; successful step-up rotates/binds the session and records safe audit evidence;
- clock skew boundaries and time rollback do not permit replay;
- owner MFA reset/recovery has **no online self-service bypass** in the initial local implementation. The supported limitation must be documented as a manual, authenticated operational procedure that revokes existing owner sessions, rotates the TOTP secret, records reason/correlation, and never temporarily disables MFA. Until that procedure is rehearsed in production-like staging, owner recovery remains a production blocker;
- any bootstrap command is offline/privileged, idempotent, refuses multiple owners, avoids secrets in shell arguments/output, and is unavailable from the public application surface.

Backup codes, passkeys, and multiple administrators are not implicitly accepted. Adding them requires separate requirements, threat-model, and QA coverage.

### 3.7 Audit, logs, and secrets

Trace: `FUN-057`–`FUN-058`, `NFR-006`–`NFR-008`, `NFR-014`.

Blocking tests and scans must prove:

- security/domain events include stable event type, actor/internal subject, target, timestamp, result, correlation ID, source class, and safe reason code where needed;
- OTP start/complete, rate limit, login/logout, session create/revoke/expire, email change, invite/grant changes, owner enrollment/step-up/recovery, authorization denial, and cleanup have appropriate audit coverage;
- raw/normalized email where unnecessary, OTP, OTP verifier, session/CSRF/traveler token, cookie, TOTP secret, encryption key, SMTP credential, private access detail, and excessive request body never enter logs or audit payloads;
- structured log redaction runs on success, validation error, exception, retry, concurrency conflict, and debug modes;
- secrets are loaded from approved environment/secret inputs, have no repository/default fallback, are validated for entropy/format, support key identifiers/rotation where encrypted data requires it, and cause startup to fail closed when absent in non-development mode;
- test fixtures cannot be enabled in production mode and test OTPs cannot cross the adapter boundary;
- repository, build output, client bundle, source map, error page, and HTTP response scans find no secret values.

### 3.8 Database integrity, concurrency, restart, and cleanup

Trace: `NFR-005`, `NFR-013`, `EDG-008`–`EDG-010`.

Run against the selected M0 real database adapter, not only a mocked repository:

- concurrent OTP issue/supersede, consume, wrong-attempt, and cleanup races;
- concurrent session create/rotate/revoke/use and email-change confirmation;
- concurrent traveler grant redeem/revoke and owner TOTP step-up/replay;
- uniqueness and foreign-key constraints for normalized identity, challenge purpose/version, token digests, owner singleton, verified-email state, reservation relationship, and audit correlation/idempotency identities;
- transactional state plus audit/outbox consistency: a committed security change cannot omit its required durable event, and a rolled-back change cannot emit a success event;
- kill/restart between commit and response, followed by idempotent reconciliation without duplicate session, link, grant, or audit effect;
- full process restart proves persisted challenges, sessions, revocations, counters needed for correctness, owner MFA state, and audit history;
- expired challenges, sessions, grants, rate buckets, and superseded records are denied before cleanup and deleted/anonymized by a bounded idempotent job afterward;
- cleanup cannot delete active security state, break audit/legal references, reset brute-force opportunity, or race into accepting an expired credential;
- logical backup/restore preserves security invariants, encrypted values remain decryptable only with restored authorized keys, and restored service fails closed until integrity/revocation checks pass.

M0 local logical backup/restart evidence closes implementation mechanics only. Remote backup retention, RPO/RTO, secret escrow/restore, and disaster recovery remain governed by `QAF-002`.

### 3.9 SMTP/outbox failure behavior

Trace: `FUN-030`, `FUN-046`, `NFR-010`, `EDG-012`, `RSK-005`.

M0 uses a deterministic test mail adapter and durable outbox. Automated failure injection must prove:

- OTP-start response remains generic whether enqueue succeeds, delivery is delayed, adapter returns temporary/permanent failure, address is unknown, or retry exhausts;
- challenge creation and outbox state have an explicitly safe transaction/order; no delivered message can reference a rolled-back/missing challenge;
- retries are bounded/idempotent and never send multiple simultaneously valid codes after supersession;
- permanent failure becomes an actionable redacted operational state without revealing account existence publicly;
- raw OTP is available only at the final mail-render/send boundary, never persisted in outbox payload or logs; if delayed rendering requires recoverable material, the design must be separately security-reviewed rather than persisting plaintext;
- resend and a newly issued code supersede earlier messages even when an earlier delivery arrives late;
- authentication never succeeds because SMTP reports success; only code proof does;
- portal/account recovery messaging does not promise delivery that cannot be observed.

Real SMTP provider behavior, domain authentication, bounce/complaint events, deliverability, retry semantics, and trilingual template rendering remain required before M1/M3 acceptance under `QAF-007` and `NFR-010`.

## 4. Blocking manual evidence for M0

M0 manual review is narrow but mandatory:

- inspect actual database rows and representative logs after successful and failed OTP/session/TOTP flows to confirm no raw secrets or excessive PII;
- use two isolated browser profiles to demonstrate customer A cannot discover or access customer B and that revoke/logout takes effect on the next request;
- inspect local-HTTPS cookie attributes, browser storage, network requests, redirects, and referrers;
- complete owner enrollment, normal login, fresh step-up, stale-step-up rejection, logout/revoke, and the documented recovery limitation without an MFA bypass;
- restart the service/database and demonstrate expected persistence and denial behavior;
- inject mail temporary/permanent failure and confirm generic guest behavior plus actionable redacted operator state;
- review French, English, and Spanish API/error/message keys for completeness and absence of existence-revealing wording;
- verify the minimal OTP UI, if present, supports keyboard entry, paste/autofill semantics, visible focus, error association/status announcement, resend/expiry without timing precision, and 320 px reflow.

Record environment/build, schema version, configuration names (never values), browser, locale, synthetic subject IDs, steps, actual/expected result, timestamps, and evidence paths.

## 5. Evidence due after M0

### Before M1 walking-skeleton approval

- integrated trilingual OTP/account/logout/session-list/revoke UI in the approved browser/device/AT matrix;
- production-like HTTPS proxy behavior, cookie/CSRF evidence, cross-customer IDOR suite, and owner MFA/fresh-auth UI;
- selected SMTP sandbox delivery, delay/failure, template, resend/supersession, and observable retry evidence;
- alert subset for brute force, OTP/mail failure, owner MFA/recovery, session anomaly, cleanup failure, and authorization denials;
- backup/restore of identity data and encryption keys in the M1 production-candidate environment;
- no Critical/High identity defect; Medium/Low require Product Owner disposition.

### Before production/go-live

- qualified privacy/security review of self-hosted identity data, retention, deletion/export, lawful basis, key custody, and incident handling (`QAF-010`);
- production TLS/cookie/header configuration and no development exception reachable;
- production SMTP domain authentication, deliverability, bounce/complaint/retry observability, sender reputation preparation, and recovery contact;
- Internet-facing abuse controls, reverse-proxy trust configuration, WAF/bot posture where selected, rate-limit storage/eviction behavior, and clock monitoring;
- production database backup/PITR plus identity key backup/restore rehearsal meeting `QAF-002`; revocation/audit integrity after restore;
- owner bootstrap and TOTP recovery rehearsal by the named operator, including lost-device and compromised-session scenarios;
- secret generation, storage, access, rotation, revocation, escrow/recovery, and least-privilege runbook;
- monitoring/alerts/on-call ownership, audit retention/export, cleanup health, capacity, time synchronization, and incident response;
- penetration/authorization review covering enumeration, OTP abuse, session theft/fixation, CSRF, IDOR, owner takeover, audit/log leakage, and recovery bypass;
- full WCAG 2.2 AA manual evidence and human-reviewed French/English/Spanish content.

## 6. M0 acceptance record requirements

The Backend Developer handoff must provide:

- exact commands and passing counts;
- requirement/test mapping for every blocking item above;
- schema/migration and configuration documentation;
- actual database and HTTP/server evidence, not only mocked functions;
- concurrency and restart transcripts;
- local-HTTPS cookie/CSRF evidence;
- redacted database/log/storage inspection;
- known limitations and every deferred M1/production item;
- confirmation that no production credential, real guest data, live email, or production deployment was used.

QA will issue one of:

- **Pass for M0 identity architecture:** all blocking M0 evidence passes; later gates remain explicit.
- **Conditional / blocked:** evidence is useful but one or more blocking items are missing or failed.
- **Reject:** architecture cannot meet a requirement without material redesign or unsafe exception.

Passing M0 does not approve production authentication, authorize M1 production implementation, or close `ACC-007`.
