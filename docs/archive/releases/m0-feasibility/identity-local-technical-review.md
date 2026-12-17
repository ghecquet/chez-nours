# Lead Developer technical review — local identity spike

Date: 2026-10-29
Reviewer: Lead Developer
Scope: `spikes/m0/identity-local/`
Authority: `docs/architecture/adr-004-identity-session.md`, `milestones/m0-feasibility/change-identity-self-hosted.md`, `requirements.md`, `prd.md`, and the M0 QA disposition/test plan
Verdict: **Not ready for M0 identity acceptance; useful partial evidence and walking-skeleton seam**

## Executive assessment

The spike is well-bounded disposable evidence. Root independently reproduced `npm run check` at 15/15 and the loopback demo; the code and tests support those results. The implementation proves a meaningful narrow slice: SQLite-backed OTP lifecycle, persistent rate counters, immutable customer UUIDs, relationship-scoped reservation reads, opaque local sessions, rotation/revocation/expiry, Origin/Fetch-Metadata/CSRF checks, owner allowlist plus TOTP elevation/fresh-auth gating, append-only audit rows, and a production/non-loopback refusal.

It does **not** satisfy the revised M0-SPK-04 exit contract. Several omissions are explicitly acknowledged by the spike's threat model, but the change record made them local M0 evidence—not merely production follow-up. In particular, no HTTPS/real-browser cookie evidence, timing-envelope evidence, global abuse control, sealed durable mail outbox, email change/recovery, traveler/welcome/document authorization, owner enrollment/recovery codes, key rotation/restore, accessibility/localization, or maintained security-library path exists. The TOTP/key/session transitions also contain concurrency and key-separation concerns that must be corrected before this becomes the M1 identity seam.

There is no Critical finding in the reviewed loopback-only, synthetic-data scope. The High findings below are blocking missing evidence or security-boundary defects under `QAF-012`; therefore M0-SPK-04 must remain open. This review makes no production-readiness claim.

## Evidence accepted

| Area | Accepted local evidence | Boundary |
|---|---|---|
| Disposal/isolation | Runtime refuses `NODE_ENV=production`, `AUTH_MODE=production`, and non-loopback hosts (`src/runtime.mjs:5-11`); fixtures are `example.com`; `.tmp/` is ignored | Environment-variable refusal is a spike guard, not a production deployment control |
| OTP primitive | OS `randomInt` six-digit code, challenge-bound HMAC verifier, expiry, supersession, attempts and transactionally single consumed row (`src/service.mjs:103-191`) | No timing equalization, global limit, durable sealed delivery, recovery or distributed proof |
| Identity model | Random immutable customer UUID and customer-scoped reservation query (`migrations/001_initial.sql:8-35`; `src/service.mjs:278-290`) | Only primary-customer reservation projection exists |
| Sessions | Random opaque token/CSRF, digest-only persistence, idle/absolute expiry, rotation, list/revoke/logout (`src/service.mjs:194-276`) | HTTP local cookie exception, no real browser/TLS evidence, unkeyed digests differ from ADR |
| HTTP/CSRF | Bounded JSON body, exact Origin, rejection of cross-site Fetch Metadata, CSRF token, `no-store` (`src/server.mjs:6-33`, `61-92`) | Missing broader security headers, HTTPS and proxy/browser matrix |
| Owner step-up | Separate owner allowlist, AAL2 session rotation, last TOTP step, five-minute action gate (`src/service.mjs:293-320`) | Custom TOTP, shared encryption/pepper key, non-atomic elevation and no recovery ceremony |
| Audit/redaction | Append-only triggers and current call sites avoid raw OTP/session values (`migrations/001_initial.sql:80-99`) | No centralized metadata policy, correlation contract or comprehensive secret-shaped scan |
| Documentation | README and threat model clearly label the artifact disposable and enumerate production gaps (`README.md:1-54`; `THREAT-MODEL.md:16-29`) | Honest limitation does not close an M0 criterion that explicitly requires the missing evidence |

## Findings

### High — H1: the implemented surface is materially smaller than the approved local M0 exit contract

The database and service implement customers, reservations, OTP challenges/rates, sessions, owner allowlist and audit only (`migrations/001_initial.sql:8-99`). The threat model explicitly defers verified email change, customer/owner recovery, enrollment/factor replacement, one-time recovery codes, traveler grants and complete field/action authorization (`THREAT-MODEL.md:24-25`). No document, request, invitation, welcome locked/released/revoked, verified-email history, recovery-proof, recovery-code, factor lifecycle, or auth outbox schema/API/test exists.

This fails local exit criteria 5–10 in `change-identity-self-hosted.md` and leaves `FUN-031`–`FUN-035`, `FUN-058`, `EDG-009`–`EDG-010`, `RSK-004`, and the representative `QAF-006` boundary unproven.

Required repair:

- implement and test verified email change plus generic collision/mistype behavior;
- implement the approved owner-assisted historical claim boundary;
- implement traveler grant create/consume/forward/expiry/revoke and restricted itinerary/welcome projection;
- add negative IDOR coverage for documents, requests, invitations and welcome data, not only reservations;
- implement owner enrollment/factor replacement/manual recovery with one-time recovery codes, alerts, session revocation and audit;
- add injected failure/manual-review behavior and schema support for those flows.

Owner: Backend + Frontend Developers; Lead Developer reviews; QA controls evidence. Blocking for M0-SPK-04.

### High — H2: the required HTTPS/real-browser cookie and HTTP security evidence is absent

The executable uses `node:http` (`src/server.mjs:1`) and deliberately emits `cn_session` without `Secure` in local mode (`src/cookies.mjs:1-5`; `README.md:14`). The test asserts only the serialized production-cookie string; HTTP tests use Node `fetch`, manually carry the cookie header, and do not exercise browser cookie acceptance, restart, storage inspection or cross-site behavior. Response headers include content type and `no-store` only (`src/server.mjs:22-25`); CSP, frame protection, content-type sniffing protection, HSTS on an HTTPS origin and proxy/header trust are not evidenced.

The revised M0 contract explicitly requires an HTTPS test origin, actual `__Host-` cookie behavior, security headers and real browser checks. A serializer unit test cannot substitute.

Required repair:

- run the local/private-preview seam on an HTTPS test origin and use the actual `__Host-cn_session` cookie;
- add real-browser tests for cookie persistence/restart, HttpOnly/no-Web-Storage/no-URL exposure, SameSite behavior, logout/revoke and CSRF/cross-site rejection;
- add and test the agreed security headers and explicit trusted-proxy/client-IP policy;
- retain the loopback guard for the disposable CLI, but do not use the insecure local cookie as M1 evidence.

Owner: Backend + Frontend Developers; QA browser/security review. Blocking for M0-SPK-04.

### High — H3: non-enumeration and abuse evidence stops at response shape

Known and unknown starts return the same status/body, which is useful. However, the threat model states observable timing is not equalized (`THREAT-MODEL.md:7`), and no timing distribution test exists. Known active addresses take a delivery branch after the database transaction (`src/service.mjs:151-155`), while unknown/closed addresses do not. The implementation has per-email and per-IP start limits only (`src/service.mjs:111-125`); it has no global limiter, verify-IP limiter, distributed/process-shared proof, or bounded handling of repeated already-rate-limited events. Every rejected start still inserts an event row, allowing unnecessary in-window growth.

The local exit contract requires a measured timing envelope plus durable per-email, per-IP and global controls. This is an account-enumeration and resource-exhaustion gap, not a cosmetic test omission.

Required repair:

- define and measure an acceptable timing envelope across known, unknown, closed, malformed and throttled requests with delivery work decoupled from the response path;
- add global and verification abuse ceilings, bounded rate-event aggregation/retention and concurrency tests;
- test restart/multiple-connection behavior and ensure telemetry remains useful without raw identifiers;
- document the production edge/distributed limiter as still separate from the local database proof.

Owner: Backend Developer + QA/security review. Blocking for M0-SPK-04.

### High — H4: owner MFA uses a custom primitive, lacks key separation, and is not transactionally replay-safe

The spike implements TOTP directly with HMAC-SHA1 and dynamic truncation (`src/security.mjs:43-62`) despite ADR-004 requiring a maintained reviewed TOTP library and rejecting home-grown cryptographic formats. The AES-GCM key for the owner seed is derived from the same `pepper` used for OTP/email/IP verifiers (`src/security.mjs:25-40`; `src/main.mjs:12-16`), contrary to the separate-key boundary. There is no key identifier, rotation overlap, recovery or lost-key evidence.

`verifyOwnerMfa` reads `totp_last_step`, updates it, revokes the AAL1 session, creates AAL2 and audits without a surrounding transaction (`src/service.mjs:293-309`). Two processes/connections can race on the same TOTP step, and failure between operations can leave partial state. `ownerHighImpactAction` relies on the previously loaded session snapshot rather than atomically rechecking revocation and owner state with the action (`src/service.mjs:312-320`).

Required repair:

- replace the hand-coded TOTP implementation with a pinned, maintained library and standard test vectors;
- use a separately injected/versioned MFA encryption key with authenticated context and rotation tests;
- make TOTP step claim, old-session revocation, AAL2 creation and audit one transaction with a database uniqueness/compare-and-set invariant;
- revalidate active session, allowlist, assurance and authentication age at the high-impact command boundary;
- add two-connection concurrent same-step tests, factor replacement/recovery and emergency revocation tests.

Owner: Backend Developer; Lead Developer/security review; QA concurrency evidence. Blocking for M0-SPK-04.

### High — H5: the delivery boundary does not implement the required sealed durable outbox

`LocalMailSink` retains the OTP plaintext in a process-local array (`src/mail-sink.mjs:1-18`), and `startOtp` delivers only after the challenge transaction commits (`src/service.mjs:151-155`). That is acceptable as a deliberately simple test hook, but it does not prove the approved separately sealed, purpose-bound durable outbox, terminal deletion/expiry, retry, delay, duplicate, backlog or job-failure behavior. The threat model correctly lists that work as missing (`THREAT-MODEL.md:21`).

The change record made sealed outbox and delayed/duplicate delivery part of local M0 criterion 1/10, not merely a production SMTP concern. A process-local sink also cannot demonstrate restart recovery.

Required repair:

- persist challenge plus sealed delivery work atomically, using a key distinct from OTP verifier and MFA encryption keys;
- prove the database/outbox never contains plaintext OTP, only the mail worker can open the payload, and terminal delivery/expiry removes it;
- test crash after commit, retry, duplicate delivery, delayed delivery beyond expiry, restart, poison/failure/manual review and backlog alert;
- keep actual Internet SMTP, domain authentication, bounce/complaint behavior and production provider selection correctly deferred to `QAF-007`.

Owner: Backend Developer; QA verifies storage/failure evidence. Blocking for M0-SPK-04.

### Medium — M1: OTP success is split across transactions and has an ambiguous partial-success state

The challenge is consumed transactionally (`src/service.mjs:166-186`), but session creation and success audit happen afterward (`188-190`). A crash or database error after consumption can leave a valid code consumed with no session or success audit; a lost HTTP response can leave an undiscoverable live session. The change record requires ambiguous-result/idempotent-retry evidence.

Repair by creating the session, consuming the challenge and recording the security audit in one transaction, with a durable command/result identity that safely returns the same outcome or revokes an unreturned session. Add failure injection at every boundary.

### Medium — M2: schema invariants do not enforce the single-owner and identity lifecycle boundaries

The schema permits multiple owner-role customers and multiple allowlist rows (`migrations/001_initial.sql:8-21`); only the fixture creates one. Role/status/TOTP fields are generally mutable, while only customer ID has an immutability trigger (`23-27`). There is no verified-email history, factor table, key version, recovery state or provider-subject mapping.

Repair with explicit owner provisioning constraints/policy, append-only email/factor lifecycle records, key IDs and a provider-subject mapping table or tested export/import transformation. Authorization must not depend on direct ad hoc writes to mutable role columns.

### Medium — M3: session credential storage differs from the accepted keyed-digest boundary

Sessions and CSRF tokens are stored as plain SHA-256 digests (`src/service.mjs:194-217`), whereas ADR-004 requires a keyed digest/identifier. The tokens have adequate random entropy for this local spike, so this is not an immediate offline-guessing vulnerability comparable to a six-digit OTP, but it is an architectural variance and complicates key-based incident response/rotation.

Repair with separately keyed/versioned session and CSRF verifiers or record and approve a deliberate high-entropy-token design change. Add key rotation/overlap and restore behavior.

### Medium — M4: audit redaction and correlation are call-site conventions, not a boundary

`audit()` accepts arbitrary metadata and serializes it without an allowlist/redactor (`src/service.mjs:97-101`). Current call sites appear careful, and one test checks a single email/session token, but no structural policy prevents a later OTP, CSRF, MFA seed or excessive PII from entering audit metadata. There is no correlation/request/causation identifier contract.

Repair with typed event schemas and field allowlists, centralized secret-shaped redaction/rejection, correlation IDs, negative tests for every credential class and bounded subject/metadata sizes. Keep append-only triggers.

### Medium — M5: concurrency and migration claims exceed executed evidence

The 15 tests are deterministic and valuable, but they do not run simultaneous connections/processes for OTP consume, throttle accounting, TOTP replay, session revoke/action races or migration/rollback compatibility. `DatabaseSync` on one connection serializes most test execution. Only one initial migration exists, and there is no forward/rollback-compatible migration rehearsal or restore/key-loss exercise.

Repair with synchronized two-connection/process tests, ambiguous-result injection, an additive second migration plus prior-version compatibility check, logical restore with fail-closed sessions/challenges, and key-availability failure scenarios.

### Medium — M6: trilingual accessibility and real browser evidence are absent

The server returns English JSON messages only (`src/service.mjs:14-20`); there is no UI, locale contract, screen-reader/focus/zoom/autofill evidence or browser matrix execution. This does not invalidate the domain tests, but local M0 criterion 11 explicitly requires the actual French/English/Spanish OTP/session/recovery/MFA states.

Repair in the disposable M0 harness or earliest walking-skeleton seam with stable error codes, trilingual projections, a minimal accessible UI and the required keyboard/screen-reader/reflow/autofill/paste tests. QA must decide whether this evidence closes M0 or is admitted only under a recorded revised due gate; it cannot be silently treated as passed.

### Low — L1: the required evidence command and current package contract do not match

The approved change record names `npm run check:self-hosted`, while `package.json:5-10` provides only `check`. The 15/15 reproduction is still valid, but traceability tooling cannot invoke the agreed command.

Add `check:self-hosted` as the canonical aggregate command (it may call narrower scripts) and ensure it includes schema, service, HTTP, browser, timing/concurrency, migration, secret scan and evidence sanitation checks. Do not simply alias the current incomplete suite and mark the exit criterion passed.

## Cryptography and secret-handling disposition

- Good: OS CSPRNG for OTP/session/CSRF, challenge-bound HMAC for low-entropy OTP, constant-time candidate comparison, AES-GCM rather than unauthenticated encryption, ignored 0600 secret files within a 0700 directory, no committed credential values, no credential output from the demo.
- Conditional: unkeyed digest is reasonable for 256-bit opaque local tokens but conflicts with the accepted keyed/versioned boundary.
- Blocking: custom TOTP, shared pepper/encryption derivation, no key IDs/rotation/lost-key evidence, plaintext process-local delivery rather than the required sealed durable outbox.
- Deferred correctly: managed secret/KMS behavior, Internet SMTP, production TLS/proxy, qualified security/privacy review and penetration testing remain later production gates—but their local contract seams still need executable evidence.

## Disposable versus reusable assessment

The directory is appropriately isolated and explicitly refuses production mode. It should remain disposable; do not move these files wholesale into `app/` or `backend/`.

Reusable walking-skeleton assets after High repairs:

- stable adapter vocabulary and immutable internal customer UUID;
- OTP/session state-machine tests and synthetic fixtures;
- relationship-scoped query pattern and concealed 404 behavior;
- session list/revoke/rotation semantics;
- Origin/CSRF negative cases;
- owner allowlist/AAL2/fresh-auth policy;
- append-only audit intent and production-gap checklist.

Replace before M1 seam admission:

- direct crypto/TOTP/cookie implementations with reviewed libraries and injected key services;
- process-local mail sink with sealed durable outbox plus controlled sink adapter;
- incomplete schema with versioned identity/email/factor/grant/recovery/provider-mapping records;
- HTTP-only/manual-cookie tests with HTTPS real-browser evidence;
- call-site audit discipline with typed/redacted correlated events.

## Readiness decision

**Not technically ready for M0 identity acceptance.** The reproduced 15/15 result should be retained as partial real-local evidence, but H1–H5 are High blockers against the human-approved local M0 exit criteria. M0-SPK-04 remains open. The implementation is promising enough to repair rather than discard, and its provider-neutral policy/tests can become the walking-skeleton identity seam after the High findings close and QA accepts the revised evidence.

This decision does not block unrelated M0 work and does not claim production readiness.

## Required next actions

1. Backend Developer addresses H1–H5 and M1–M5 in the disposable spike, preserving loopback/synthetic isolation and adding the canonical `check:self-hosted` command.
2. Frontend Developer adds the minimal trilingual accessible browser surface/evidence for M6; QA explicitly dispositions whether completion is required inside M0 or at the M1 entry gate.
3. Lead Developer reviews key separation, maintained libraries, transactional invariants, concurrency/migration tests and provider-neutral mapping before re-admission.
4. QA reruns the full suite, witnesses HTTPS/browser/timing/concurrency/failure-injection evidence, performs secret/log scans, and severity-dispositions every finding under `QAF-012`.
5. Product Owner names the technical operator and owner-recovery approvers and retains the total-cost/reconsider-managed-provider checkpoint.
6. Only after High findings close may QA and the Product Owner record M0-SPK-04 identity acceptance. Production conditions in ADR-004 and the change record remain open regardless.

## Validation note

Review did not modify spike code. Root's permission-enabled 15/15 and demo reproduction is accepted as the execution record. A review-time sandbox rerun reported 11/15 because four tests that bind a loopback listener failed with `listen EPERM`; all non-listener tests passed, matching the documented environment restriction. Node counts the helper module as a fifteenth test item in addition to the fourteen named `test()` cases. This review inspected every spike source, migration, fixture, script, test and boundary document; ignored `.tmp/` secret values were not printed or treated as evidence.
