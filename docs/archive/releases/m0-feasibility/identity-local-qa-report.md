# M0 self-hosted identity QA report

Date: 2026-10-29  
QA owner: QA  
Implementation reviewed: `spikes/m0/identity-local/`  
Evidence contract: `milestones/m0-feasibility/identity-local-qa-plan.md`  
Decision: **Conditional / blocked — do not close the M0 identity architecture gate**

## 1. Decision and evidence boundary

The spike is useful executable evidence for a narrow, disposable, loopback-only slice. With loopback permission, its developer suite passes 15/15 and its demo completes OTP login, a customer-scoped reservation read, and CSRF-protected logout. Independent code, schema, database, and negative-path review also confirms several sound primitives.

It does **not** satisfy the binding M0 evidence contract. There are unresolved High defects and missing M0-blocking evidence for failure-safe delivery/enumeration resistance, local HTTPS/cookies, the complete authorization surface, owner MFA controls, lifecycle/recovery operations, concurrency, full-process restart, backup/restore mechanics, and the mandatory manual review. The passing suite covers what it asserts; it does not cover all of the acceptance plan.

This verdict is not a production rejection of self-hosted identity. It is a refusal to relabel a partial local spike as complete M0 evidence. No production TLS, SMTP, Internet abuse resistance, privacy/security review, operational recovery, accessibility, or go-live claim is made.

Trace: `CON-008`–`CON-011`, `FUN-029`–`FUN-035`, `FUN-053`, `FUN-057`–`FUN-058`, `NFR-005`–`NFR-015`, `EDG-008`–`EDG-010`, `RSK-004`, `RSK-005`, `RSK-008`, `ACC-003`, `ACC-007`–`ACC-008`.

## 2. Evidence executed

Environment: macOS, Node 22.14.0-compatible runtime, `node:sqlite`, schema migration 1, synthetic `example.com` fixtures only. The first sandboxed run produced 11 passes and four `listen EPERM` failures; these were runner restrictions, not product failures. The same exact suite was rerun with permission to bind an ephemeral `127.0.0.1` port.

| Check | Result | Evidence |
|---|---|---|
| Syntax plus automated suite | Pass for tested scope | `cd spikes/m0/identity-local && npm run check`: 15 tests, 15 pass, 0 fail after loopback permission |
| Executable journey | Pass for tested scope | `npm run demo`: `PASS generic OTP -> protected reservation -> CSRF-protected logout` |
| Schema integrity | Pass | `PRAGMA integrity_check` returned `ok`; `PRAGMA foreign_key_check` returned no rows; migration version `1` |
| Persisted credential shape | Pass for sampled local database | Three OTP rows had 64-character verifiers; three session rows had 64-character token and CSRF digests; sampled audit/storage scan found no email, cookie name, or CSRF field marker in credential/audit columns |
| Local secret file boundary | Pass for local spike | `.tmp` is mode `0700`; pepper, owner seed, and sink key are mode `0600`; database is inside the non-traversable directory |
| OTP attempt ceiling diagnostic | Fail | With `otpMaxAttempts: 2`, two wrong attempts followed by another consume left `attempts: 3`, `maxAttempts: 2`, `consumed: false` |
| Delivery-failure equivalence diagnostic | Fail | A throwing mail adapter made a known active address throw `smtp unavailable`; an unknown address returned the generic response |
| Repository secret-pattern scan | Pass with scope limitation | No private-key/live-provider token pattern found; matches were source variable names only. This is not a dependency, build-output, source-map, or secret-manager review |

No real customer data, live email, external account, production credential, or production deployment was used.

## 3. Controls that passed for the demonstrated scope

- OTP codes use `crypto.randomInt(0, 1_000_000)`, six-digit formatting, a challenge-bound HMAC verifier, expiry, supersession, sequential single use, and normalized-address keyed rate identifiers (`src/service.mjs:103-155`, `158-191`).
- Sessions use 32 random bytes, persist only token/CSRF digests, enforce idle and absolute expiry, rotate, list minimized metadata, revoke one, and log out (`src/service.mjs:194-275`). Database reopen retained a valid session and later revocation.
- The loopback HTTP boundary requires exact Origin on unsafe methods, rejects cross-site Fetch Metadata when present, checks CSRF after authentication, and emits `Cache-Control: no-store` (`src/server.mjs:22-33`, `61-97`).
- The implemented primary-customer reservation query constrains by reservation ID and authenticated customer ID. Foreign and absent IDs have the same HTTP 404 projection (`src/service.mjs:278-291`).
- The implemented owner slice combines an allowlist row, first-factor customer OTP, TOTP elevation, sequential accepted-step replay prevention, AAL2, and a five-minute fresh-auth gate (`src/service.mjs:293-320`).
- Audit rows are append-only through database triggers, and the sampled tests/database inspection found no raw OTP, session token, CSRF token, or email in audit payloads (`migrations/001_initial.sql:80-99`).
- The executable refuses production mode and non-loopback binding. The cookie serializer unit test emits the requested production attributes, while the running HTTP spike uses a distinct host-only development cookie as documented.

These are component-level passes only. They do not close broader lifecycle, concurrency, browser, recovery, or operational controls.

## 4. Blocking findings

### IDL-QA-001 — High — delivery failure creates an account-enumeration oracle

Trace: `FUN-030`, `NFR-007`, `NFR-010`, `EDG-008`, `RSK-004`, `RSK-005`, `ACC-007`.

`startOtp` commits the challenge, then calls the process-local adapter only for an active customer (`src/service.mjs:151-155`). If delivery throws, a known active address reaches HTTP 500 while an unknown/closed address still receives the generic 202. The independent injected-failure diagnostic reproduced this exact difference. The sink is in memory (`src/mail-sink.mjs:1-18`); there is no durable sealed outbox, retry state, terminal-failure state, or failure-injection suite.

Required repair: introduce the reviewed durable, sealed, purpose-bound outbox transaction/order; keep the public response identical for enqueue/delay/temporary failure/permanent failure/unknown/throttled cases; add bounded idempotent retry and delayed-supersession tests; inspect storage to prove no plaintext OTP. This must pass before M0 identity acceptance.

### IDL-QA-002 — High — the mandatory local-HTTPS cookie/browser gate is absent

Trace: `FUN-031`, `FUN-058`, `NFR-007`, `NFR-014`, `ACC-007`.

The only running server is plain HTTP and always serializes `cn_session` without `Secure` (`src/main.mjs:21-25`; `src/server.mjs:51,67,83`). A unit test of a production serializer string is not a local-HTTPS browser/HTTP test. There is no evidence for actual `__Host-cn_session` handling, duplicate-cookie behavior, browser storage/referrer inspection, cookie rotation/deletion over HTTPS, or Stripe/email-return interaction. This is explicitly non-deferrable in the QA plan.

Required repair: add a reproducible local TLS harness and automated plus browser evidence for the complete cookie/storage/CSRF matrix. Keep the HTTP loopback exception visibly development-only and prove it cannot be accepted in production configuration.

### IDL-QA-003 — High — owner MFA does not meet the approved primitive or lifecycle

Trace: `CON-010`, `FUN-053`, `FUN-058`, `NFR-007`, `RSK-004`, `ACC-007`.

TOTP is a handwritten implementation (`src/security.mjs:43-63`), while ADR-004 requires a maintained reviewed library and excludes home-grown cryptographic formats. Verification has no owner-specific attempt/rate limit; verify/read/update/elevate is not one transaction, so parallel accepted-step replay was not tested; the schema does not enforce a single allowlist row; encryption derives an unversioned key from the OTP pepper (`src/security.mjs:25-40`); and there is no controlled enrollment, factor replacement, documented manual recovery procedure/rehearsal, alert, or offline singleton bootstrap evidence. The threat model itself lists these gaps (`THREAT-MODEL.md:12,23-27`).

Required repair: use a pinned maintained TOTP library, a separately managed versioned encryption key, transactional replay protection, bounded MFA attempts/rates, enforced singleton provisioning, and the documented fail-closed manual recovery ceremony with session revocation and audit. Add parallel replay and clock-boundary tests.

### IDL-QA-004 — High — required customer/session lifecycles and authorization matrix are not implemented or tested

Trace: `FUN-029`–`FUN-035`, `FUN-053`, `EDG-008`–`EDG-010`, `RSK-004`, `ACC-003`, `ACC-007`.

The implementation covers only primary-customer reservation detail and revoke-one/logout. It has no verified email change/recovery, revoke-others/security-wide revoke, booking-to-account reconciliation, older reservation claiming, reservation list/status projections, financial documents, contact-field mutation policy, change/cancellation requests, traveler grant issue/redeem/revoke, welcome-release fields, communication history, background-worker/provider-callback roles, owner action matrix, or over-posting checks. `THREAT-MODEL.md:24-26` acknowledges these omissions.

Required repair: implement or provide actual-database authorization tests for every subject/object/action in QA plan section 3.5, including indistinguishable absent/unauthorized behavior and field-level denial. Narrow reservation-detail evidence cannot close `ACC-003`.

### IDL-QA-005 — High — abuse/enumeration evidence is incomplete and the attempt counter exceeds its configured ceiling

Trace: `FUN-030`, `NFR-007`, `NFR-013`–`NFR-014`, `EDG-008`–`EDG-009`, `RSK-004`.

There is no controlled 200-request-per-class known/unknown/closed timing result, content-length/cache/localization comparison, resend cooldown, global limit, or concurrency evidence for rate buckets. The independent diagnostic showed `attempts = 3` with `max_attempts = 2`; `verifyOtp` increments first and rejects only when `attempts > max_attempts` (`src/service.mjs:174-180`). The current suite proves eventual rejection, not that the durable counter cannot exceed its ceiling under sequential or concurrent pressure.

Required repair: make the attempt transition atomic and capped, add per-email/per-IP/global/cooldown concurrency tests, and capture the binding median/p95 timing evidence for known, unknown, closed, throttled, and recently challenged classes. Rate-limit response headers/body must remain non-enumerating.

### IDL-QA-006 — High — database concurrency, transactional consistency, restart, cleanup, and recovery evidence is insufficient

Trace: `NFR-005`, `NFR-006`, `NFR-011`, `NFR-013`, `EDG-008`–`EDG-010`, `ACC-007`–`ACC-008`.

Tests are sequential. They do not exercise parallel OTP issue/consume/attempt, session rotate/revoke/use, TOTP replay, traveler grants, or email change. OTP consumption commits before session creation and success audit (`src/service.mjs:166-191`), and several security state changes and audit writes are separate operations, so injected failure can leave incomplete state/evidence. The restart test closes and reopens a database object in one process; it is not a kill/restart-at-boundary test. No logical backup/restore or key-coupled restore check exists. Cleanup has only a happy-path row-count assertion.

Required repair: add real-database parallel clients, transaction/failure injection, process kill/restart at commit boundaries, idempotent reconciliation, cleanup-race tests, and local logical backup/restore with the authorized key material. Prove committed state has its durable event and rolled-back state cannot emit success.

### IDL-QA-007 — High — session security/lifecycle contract remains partial

Trace: `FUN-029`–`FUN-031`, `NFR-007`, `NFR-013`–`NFR-014`, `EDG-008`–`EDG-010`.

Only an unkeyed SHA-256 token digest is stored (`src/service.mjs:205-207`), contrary to ADR-004's keyed digest/identifier direction. There is no revoke-others, security-wide revoke, verified-email-change rotation, account-deletion path, recovery rotation, parallel revoke/use test, or explicit session-fixation test across every privilege transition. The suite proves one rotation and one revoke path, not the complete lifecycle.

Required repair: align token storage with the accepted ADR, implement every binding lifecycle operation, and add next-request/fail-closed race evidence plus raw-token scans of database, logs, audit, responses, URLs, and built client artifacts.

### IDL-QA-008 — High evidence gap — mandatory M0 manual, trilingual, and browser evidence was not supplied

Trace: `FUN-029`–`FUN-031`, `NFR-008`–`NFR-009`, `NFR-014`, `ACC-003`, `ACC-007`.

There is no two-profile browser recording, local-HTTPS storage/network/referrer inspection, owner recovery-limitation walkthrough, failure-state operator review, or French/English/Spanish message-key review. Public API messages are hard-coded in English (`src/service.mjs:14-20`), and error codes have no demonstrated trilingual mapping. There is no OTP UI, so keyboard, paste/autofill, focus, announcement, resend, and 320 px behavior cannot be evaluated. Integrated UI/browser/assistive-technology breadth remains a valid M1 deferral, but the narrower M0 manual evidence and message-key review are still required.

Required repair: capture the M0 manual record defined in QA plan section 4. If UI remains absent, explicitly mark UI checks not applicable to the spike and supply the trilingual message contract that M1 will consume; do not count absence as a pass.

### IDL-QA-009 — Medium — audit structure and atomicity are below the binding contract

Trace: `FUN-057`–`FUN-058`, `NFR-006`–`NFR-008`, `NFR-014`.

The schema records time, type, actor, subject, and free-form metadata, but does not require a result, correlation ID, source class, or stable safe reason (`migrations/001_initial.sql:80-87`). Coverage is partial, and state/audit writes are often not one transaction. The scan covers sampled audit rows only; exception, retry, concurrency-conflict, and debug log paths were not exercised.

Required repair: make the required event fields structural, couple state/event/outbox transitions transactionally, add the missing event types, and run redaction scans on success and every representative failure path.

## 5. Evidence disposition

| Area | Disposition | Gate |
|---|---|---|
| CSPRNG OTP, HMAC verifier, expiry/supersession/sequential replay | Passed for local demonstrated slice | Retain as regression evidence; concurrency and delivery findings remain |
| Session entropy, digest-only sampled storage, expiry, one rotation/revoke/logout | Passed for local demonstrated slice | Does not close full `FUN-031` lifecycle |
| Origin/Fetch-Metadata/CSRF/no-store over loopback HTTP | Passed for tested requests | Does not close local-HTTPS/browser gate |
| Primary-customer reservation IDOR concealment | Passed for one query | Does not close complete authorization matrix or `ACC-003` |
| Owner AAL2/freshness/sequential TOTP replay | Passed only as a policy demonstration | Approved primitive, rate, lifecycle, singleton, and concurrency remain blocked |
| Append-only sampled audit and local secret file modes | Passed for sampled local state | Structured coverage, transactionality, rotation, and centralized logs remain open |
| Enumeration, outbox/SMTP failure, timing | Failed/missing M0 evidence | M0 blocker |
| Local HTTPS/cookie/browser storage | Missing M0 evidence | M0 blocker, not an M1 deferral |
| Full authorization/session/recovery lifecycle | Missing M0 evidence | M0 blocker |
| Concurrency/full restart/backup-restore mechanics | Missing M0 evidence | M0 blocker |
| Narrow M0 manual/trilingual review | Missing M0 evidence | M0 blocker |

## 6. Legitimately deferred evidence

The following remain due after this M0 local gate and are **not** failures of the disposable spike by themselves:

- M1: integrated trilingual OTP/account/session UI; the dated browser/device/assistive-technology matrix; production-like reverse-proxy TLS behavior in the walking skeleton; selected SMTP sandbox templates/delay/failure; operational alert subset; backup/restore in the M1 production-candidate environment.
- Production: qualified privacy/security and penetration review; real TLS/domain/cookie configuration; SMTP domain authentication/deliverability/bounce/complaint operations; Internet-facing abuse controls; production backup/PITR and key recovery; operator recovery rehearsal; secret rotation/escrow; monitoring/on-call/incident response; full WCAG 2.2 AA manual evidence and human-reviewed French/English/Spanish content.

These deferrals do not include the M0-local equivalents explicitly required by the QA plan: local TLS proof, deterministic mail-failure behavior, actual-database concurrency, process restart, local logical restore mechanics, narrow manual review, and complete local authorization contracts.

## 7. Release gate and requested action

M0 identity remains **blocked** with eight High findings/evidence gaps and one Medium finding. Under `NFR-007` and `ACC-007`, no Critical/High identity security defect may remain for release; this report therefore cannot be converted into an acceptance by Product Owner risk acknowledgement alone.

Backend Developer / Lead Developer should repair `IDL-QA-001` through `IDL-QA-007` and provide the exact automated evidence package; Frontend/Content should provide the M0 message contract and later M1 UI evidence for `IDL-QA-008`; Lead Developer should address `IDL-QA-009`. QA then needs a focused retest plus regression of all 15 existing tests. Product Owner should keep `M0-SPK-04`, the identity-related QAF items, and M0 exit open until QA issues a replacement **Pass for M0 identity architecture**.

