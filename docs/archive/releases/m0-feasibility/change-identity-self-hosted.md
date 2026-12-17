# M0 change record — self-hosted/local authentication

Date: 2026-10-29
Decision: **Human-approved architecture direction; evidence incomplete**
Owner: Product Owner / Lead Developer
Affected spike: `M0-SPK-04`
Authority: latest human decision, `requirements.md`, `prd.md`, revised `docs/architecture/adr-004-identity-session.md`

## Decision and rationale

Replace the proposed managed-identity-provider evaluation with a small application-owned authentication implementation. The stated product rationale is to avoid an expected managed-service subscription of approximately $25 per month for this one-property business.

The approval selects a direction, not an implementation and not production readiness. It does not waive passwordless access, owner MFA, non-enumeration, abuse protection, secure/revocable sessions, recovery, customer isolation, accessibility, localization, audit, privacy, recovery or operational evidence.

Cost must be assessed as total cost, not subscription price alone. Hosting/database capacity, transactional SMTP, domain authentication, monitoring/logging, backup storage, secret/key management, security review, dependency maintenance, incident response and operator time remain. If those costs or duties exceed the managed alternative, the decision must be revisited with measured evidence.

## Change impact and supersession

This record supersedes only the former identity-provider direction; its security requirements and evidence-classification rules remain binding. Active status, exit, QA, spike-report and architecture wording was reconciled on 2026-10-29. Historical feasibility reviews remain unchanged as evidence of the earlier recommendation. The existing identity comparison remains useful rejected/deferred-alternative evidence.

## Retained non-negotiable product and quality requirements

| Boundary | Required outcome | Trace |
|---|---|---|
| Booking/account relationship | Browse/book without sign-in; link confirmed direct booking only after verified email; safe existing-account merge | `CON-008`, `FUN-029`, `EDG-009` |
| Customer authentication | Primary email OTP, generic outcomes, single-use/expiry/replay protection, abuse limits | `CON-009`, `FUN-030`, `EDG-008`, `NFR-007` |
| Sessions | Customer-visible list/revoke, bounded expiry, server-side validation, secure cookie, CSRF defense | `FUN-031`, `NFR-007`, `NFR-014` |
| Authorization | Server-side actor/object/action/field checks; no cross-customer reservation/document/welcome access | `FUN-032`–`FUN-035`, `ACC-003`, `RSK-004` |
| Owner | One explicitly provisioned owner; MFA and fresh proof for high-impact actions; safe recovery | `CON-010`, `FUN-053`, `FUN-058`, `RSK-004` |
| Traveler grant | Exact subject/email, reservation-scoped, expiring, single-use, revocable, least privilege | `FUN-033`, `EDG-010` |
| Sensitive welcome data | Server omission before release, immediate revocation checks, no leakage through auth/session/log/cache | `FUN-043`–`FUN-045`, `RSK-008`, `QAF-006` |
| Email continuity | Observable delivery/failure, bounded retry, portal/support fallback; no claim of guaranteed delivery | `NFR-010`, `EDG-012`, `RSK-005`, `QAF-007` |
| Privacy/security | Minimal data, approved retention/deletion, secret redaction, threat/dependency/authorization review | `NFR-007`–`NFR-009`, `NFR-014`, `QAF-010`, `ACC-007` |
| Recovery/operations | Auth records and keys included in tested recovery; alerts/runbooks and sustainable owner/operator duty | `NFR-005`–`NFR-006`, `RSK-010`, `QAF-002`, `QAF-009`, `ACC-008` |
| Experience | Keyboard/screen-reader compatible, trilingual French/English/Spanish parity and non-enumerating understandable recovery | `FUN-008`–`FUN-009`, `NFR-001`–`NFR-002`, `ACC-006` |

## Replacement for managed-provider evidence

The former WorkOS/Supabase staging gate is replaced by a **real local implementation spike**, not by the existing in-memory policy harness. The spike must use the selected production-candidate relational datastore locally, an actual HTTP boundary on an HTTPS test origin, real browser cookies, a non-delivering SMTP sink, maintained security libraries and synthetic identities only.

### Local M0-SPK-04 exit criteria

1. **OTP storage and lifecycle:** CSPRNG-generated challenge/code; keyed verifier with independent pepper; no plaintext code at rest/log; separately sealed and purpose-bound mail-outbox payload removed after terminal delivery/expiry; correct code, wrong-attempt ceiling, expiry, single use, replay denial, resend supersession, delayed/duplicate email and concurrent consume produce exactly one authenticated session.
2. **Non-enumeration and abuse:** known, unknown, closed and throttled starts have the same status/schema and measured timing envelope; durable per-email/per-IP/global limits, resend bounds and safe reset/recovery; security telemetry is useful but contains no raw email/code/token.
3. **Session implementation:** actual `Set-Cookie` proves `__Host-`, `Secure`, `HttpOnly`, host-only, `Path=/` and tested `SameSite`; login/privilege/fresh-auth rotation; idle/absolute expiry; list/revoke; browser restart; revoked/expired use denied immediately; no credentials in storage/URL/log/cache.
4. **CSRF and request security:** Origin/Fetch-Metadata plus CSRF token reject cross-site unsafe requests; XSS-safe rendering, security headers and `no-store` verified; safe proxy/IP handling is documented and tested.
5. **Authorization:** two customers, owner and traveler exercise negative IDOR across reservation, document, request, invite and welcome projections; concealed not-found behavior; grant forwarding/expiry/revoke; unreleased welcome fields are absent from server output.
6. **Owner MFA:** out-of-band single owner; actual TOTP enrollment/verification/replay-window rules; encrypted seed; one-time recovery codes; stale versus fresh five-minute proof; factor replacement/recovery revokes sessions, alerts and audits; no email-only bypass.
7. **Email change and account recovery:** current-session proof plus new-email verification; collision/mistype outcomes generic; no unverified merge; owner-assisted historical claim retains the local harness's dual-evidence/fresh-MFA/reason/audit boundary.
8. **Persistence/concurrency/migration:** schema constraints and transactions cover challenge consumption, session rotation/revoke, email uniqueness/history, MFA/recovery codes and audit/outbox; ambiguous result/idempotent retry; forward and rollback-compatible migration rehearsal.
9. **Keys and recovery:** secrets are injected outside repository/database; key identifiers and rotation overlap tested; old/new verification behavior explicit; backup/restore preserves customer mappings/audit while uncertain sessions/challenges fail closed; lost-key procedure is rehearsed without exposing keys.
10. **Observability and failure:** injected database, clock, SMTP-sink, outbox/job and key-access failures fail safely; alerts cover brute force, lockout, owner recovery, unusual session/revoke failure and email backlog; no authentication bypass.
11. **Accessibility/localization:** actual French, English and Spanish OTP, error, resend, session, recovery and owner-MFA states pass keyboard, focus, screen-reader announcement, zoom/reflow, autofill/paste and locale-completeness checks.
12. **Dependency/security evidence:** libraries are maintained/pinned; dependency, secret and static scans; focused threat model; test vectors for constant-time verifier comparison and TOTP; no critical/high finding; license/update/incident owner recorded.

Required local command after the disposable implementation exists:

```sh
cd spikes/m0/identity-local && npm run check:self-hosted
```

That command now exists and passes the current 17-test component slice with an explicit partial/no-closure banner. It does not yet include every criterion above and therefore does not close the gate. Existing `spikes/m0/identity` tests remain the provider-neutral policy baseline.

### Evidence classification

Passing the local implementation spike is real local engine/browser evidence, not production hosting, SMTP delivery, Internet abuse resistance, managed secret storage, production recovery or security-review evidence. M0-SPK-04 may close only when QA accepts the local spike as the revised architecture-feasibility target and the Product Owner records the human change; M0 as a whole remains open on its other blockers.

## M1 walking-skeleton acceptance

The walking skeleton must use the real self-hosted adapter or clearly identify any remaining disposable seam. It must demonstrate, with synthetic data:

- discovery/booking before sign-in, confirmed-reservation linking, customer OTP and protected account access;
- actual secure-cookie/CSRF behavior through the deployed private preview;
- customer session list/revoke and cross-customer denial;
- one owner TOTP enrollment/fresh-auth boundary and manual recovery tabletop;
- traveler restricted projection and welcome locked/released/revoked states;
- durable outbox to a controlled mail sink or authorized sandbox, delayed/failure state and portal fallback;
- French, English and Spanish accessible UX under the approved M1 browser/device/AT matrix;
- redacted correlated logging, abuse/manual-review alert and rollback/key-rotation rehearsal;
- explicit labels for non-production mail, synthetic identities, document specimen and any disposable adapter.

No real guest identity, email, access instruction or production credential is permitted in M1. Human walking-skeleton approval confirms direction/usability only.

## Conditions before production

Self-hosted authentication cannot enter production until all of the following pass:

- independent or suitably qualified security review of threat model, code, configuration, dependencies, authorization, abuse/rate limits, recovery and owner MFA; no unresolved critical/high issue;
- production-candidate hosting/database/secret storage with least privilege, encryption/key rotation, monitoring, backup/restore and `QAF-002` recovery rehearsal;
- approved `QAF-010` data inventory/lawful basis/retention/export/deletion behavior and processor/data-location record;
- authenticated transactional email domain, controlled production SMTP/API, bounce/complaint/backlog monitoring, retry/escalation/runbook and owner support commitment under `QAF-007`;
- production-like load and abuse testing, edge/proxy IP trust review, clock synchronization, alert routing/acknowledgement and incident/session-revocation rehearsal under `QAF-009`;
- owner MFA enrollment and sealed recovery material, named recovery approvers, factor-loss/compromise rehearsal and no hidden bypass;
- current browser/device/AT, trilingual, IDOR, CSRF, XSS/cache/log leakage, session fixation/revoke and sensitive welcome tests;
- tested migration/export path to a managed identity provider or replacement local implementation without changing internal customer/reservation identifiers;
- named technical operator, dependency-update cadence, vulnerability-response SLA, key/SMTP/backup ownership, continuity coverage and total-cost acceptance;
- explicit production/go-live authorization at the later gate.

## Technical objections and disposition

| Objection | Disposition |
|---|---|
| Subscription saving may be outweighed by engineering/security operations | Accepted as an open cost risk; measure implementation and operating burden before production and retain managed migration path |
| Short email codes are vulnerable to offline guessing if stored as ordinary hashes | Require keyed verifier with independent pepper, strict TTL/attempt/rate limits and no plaintext retention |
| Email OTP alone does not satisfy owner security | Customer OTP remains separate; owner requires TOTP MFA, fresh proof and controlled recovery |
| Local sessions increase CSRF/fixation/revocation responsibility | Require host-only HttpOnly cookie, rotation, CSRF/origin controls, server-side state and browser evidence |
| Self-hosted email delivery would be fragile | Do not build an SMTP server; use a transactional delivery boundary with local sink/staging/production evidence |
| Database restore can resurrect revoked sessions/challenges | Fail closed after restore until integrity/revocation checks; include sessions/keys in recovery rehearsal |
| Local implementation may create lock-in | Preserve provider-neutral adapter/internal IDs and prove export/migration to a managed provider |
| One owner can become an availability/recovery bottleneck | Name technical/recovery operators and rehearse sealed recovery; no insecure bypass |

## Required follow-up

1. Product Owner reconciles the stale identity wording listed above and updates M0 status without altering historical evidence.
2. Lead/Backend Developers plan the disposable `check:self-hosted` spike; QA reviews test design before implementation.
3. Product Owner names the technical operator and owner-recovery approvers and confirms tolerance for SMTP/hosting/operations cost.
4. QA records whether the revised local evidence target is sufficient for M0-SPK-04 architecture feasibility; production gates remain separate.
5. After the local spike, Lead Developer reports measured complexity, residual risk and total-cost comparison; the human confirms or reconsiders the direction.

M0 is **not complete** and production implementation remains prohibited.
