# Chez Nours — QA feasibility and testability review

Date: 2026-10-28  
Reviewer: QA  
Milestone: M0 — feasibility and PRD baseline  
Status: feasible with blocking decisions and evidence requirements

## 1. Verdict

The requirements baseline is testable enough to proceed to PRD and walking-skeleton planning. It provides stable IDs, observable acceptance evidence, explicit edge cases, and release gates. The proposed product is nevertheless a high-risk transactional service: inventory, money, identity, financial documents, and time-gated access information must remain consistent across asynchronous providers.

QA does not accept the exploratory MVP as production evidence. Its automated checks prove useful domain concepts only. Production approval requires deployed-environment evidence using the selected database, Stripe test mode, identity and email providers, real channel fixtures, PDF generation, monitoring, backup/restore, and representative trilingual content.

The requirements have no current contradiction that makes the product untestable. The unresolved numeric and operational thresholds below must be decided before their affected milestone can be accepted.

## 2. Evidence inspected

- Authoritative `requirements.md`, especially `JRN-*`, `FUN-*`, `NFR-*`, `EDG-*`, `RSK-*`, and `ACC-*`.
- `docs/project-status.md` and the production-implementation hold at the walking-skeleton gate.
- Exploratory `docs/qa-mvp.md`, `docs/openapi.yaml`, `app/`, and `backend/`.
- Re-executed on 2026-10-28:
  - frontend: 15/15 Node tests passed; syntax/check command passed;
  - backend: 13/13 Node tests passed; syntax/check command passed.

These tests provide reusable examples for strict dates, atomic in-memory allocation, hold expiry, idempotency, payment-event ordering, fail-closed configuration, basic calendar accessibility modeling, and iCal secret redaction. They do **not** validate a real transactional store, real Stripe signatures and APIs, passwordless accounts, customer authorization, invoices, trilingual parity, a real channel connection, production email, WCAG conformance, performance, restoration, observability, or the new end-to-end journeys.

## 3. Testability decisions required

| QA ID | Requirement trace | Decision or specification needed | Must be fixed by |
|---|---|---|---|
| QAF-001 | `NFR-003`, `GOL-002` | Numeric mobile performance budgets, measurement profile, pages/steps covered, and regression tolerance. | PRD baseline for target intent; final values before M1 acceptance. |
| QAF-002 | `NFR-005`, `ACC-008`, `RSK-010` | RPO, RTO, backup cadence/retention, restore scope, and maximum reconciliation delay. | Provider/architecture decision before M1 skeleton. |
| QAF-003 | `FUN-012`–`FUN-015`, `RSK-001` | Channel mechanism, synchronization cadence, freshness threshold, safe-close behavior, and owner reconciliation SLA. | Channel feasibility decision before M2. |
| QAF-004 | `NFR-002`, `ACC-006` | A dated browser/device matrix with concrete versions/devices, assistive-technology pairings, and ownership for refresh. | M1 test plan. |
| QAF-005 | `FUN-038`–`FUN-041`, `DEP-001` | Professionally validated invoice types, numbering, taxes, mandatory fields, correction chain, retention, and locale rules. | Before invoice implementation or acceptance. |
| QAF-006 | `FUN-043`–`FUN-045`, `RSK-008` | Exact sensitive-field classification, unlock conditions, revocation propagation expectations, and offline-artifact expiry warning. | Before M4 design acceptance. |
| QAF-007 | `FUN-046`–`FUN-048`, `NFR-010` | Supported delivery-status semantics, retry ceilings, escalation timing, and actual owner support expectations. | Before M3 communication acceptance. |
| QAF-008 | `FUN-008`–`FUN-010`, `ASM-007`, `RSK-011` | Named French, English, and Spanish reviewers; glossary; acceptable fallback behavior; and whether untranslated critical content blocks publishing (QA recommends yes). | Before high-fidelity review. |
| QAF-009 | `NFR-006`, `ACC-008` | Alert severities, routing, acknowledgement/closure targets, on-call ownership, and synthetic-check cadence. | Before M5 acceptance. |
| QAF-010 | `NFR-008`–`NFR-009`, `FUN-037`, `DEP-001` | Approved data inventory, lawful basis/consent decisions, retention schedule, export scope, and deletion/anonymization rules. | Before personal-data implementation is accepted. |
| QAF-011 | `ACC-012` | Duration, participants, review time, exit criteria, and rollback/escalation rules for heightened monitoring. | Go/no-go plan. |
| QAF-012 | `ACC-011` | Defect severity rubric and who may accept medium/low residual risk. | PRD / QA governance baseline. |

Until these values are approved, tests may demonstrate behavior but cannot prove acceptance against a stable target.

## 4. Risk-based quality strategy

### 4.1 Priority 0 — inventory and money integrity

Trace: `FUN-011`–`FUN-027`, `EDG-001`–`EDG-007`, `RSK-001`–`RSK-003`, `ACC-001`–`ACC-002`, `ACC-005`, `ACC-010`.

Required evidence:

- model/state-transition tests for quote, hold, allocation, reservation, payment, refund, and manual-review states;
- transactional concurrency tests against the selected production-equivalent database, including overlapping and multi-night requests;
- property-based or generated date/rate tests around rule boundaries, leap years, invalid dates, and `Europe/Paris` DST;
- Stripe test-mode end-to-end tests with cryptographic webhook verification, retries, replay, duplicates, out-of-order events, delayed completion, refund, and browser return before webhook;
- fault injection between charge, allocation, reservation confirmation, outbox, and reconciliation steps;
- channel import/export contract tests and controlled malformed, duplicated, stale, looping, missing, and conflicting fixtures;
- ledger and Stripe reconciliation assertions that detect rather than hide divergence.

No mocked-only proof can close these risks.

### 4.2 Priority 0 — authorization and sensitive information

Trace: `FUN-029`–`FUN-045`, `FUN-053`, `FUN-057`–`FUN-058`, `NFR-007`–`NFR-009`, `NFR-014`, `EDG-008`–`EDG-015`, `RSK-004`, `RSK-008`, `ACC-003`, `ACC-007`.

Required evidence:

- role/object/action authorization matrix covering anonymous guest, verified booker, invited traveler, closed/revoked user, owner, background worker, and provider callback;
- negative object-reference tests across reservations, invoices, requests, invites, welcome content, exports, audit records, and owner actions;
- passwordless brute-force, enumeration, replay, expiration, link-scanner, rate-limit, recovery, session revocation, email-change, and MFA tests;
- fresh-authentication tests for high-impact owner/customer actions;
- cache, client payload, logs, analytics, errors, email, generated PDF, offline download, and search-index leakage tests for address/access codes, tokens, calendar URLs, invoice/guest data, and secrets;
- time-travel tests before unlock, at unlock, after replacement/revocation, after checkout, and with stale offline artifacts;
- threat-model review and security regression before every milestone that expands identity, money, or sensitive-content scope.

### 4.3 Priority 1 — customer comprehension and recovery

Trace: `FUN-001`–`FUN-010`, `FUN-017`–`FUN-021`, `FUN-025`, `FUN-032`, `FUN-036`, `FUN-041`–`FUN-050`, `NFR-001`–`NFR-004`, `ACC-001`–`ACC-003`, `ACC-006`, `ACC-009`.

Required evidence:

- coherent end-to-end scenarios, not isolated pages, in French, English, and Spanish;
- usability checks that guests find capacity/restrictions, total price, quote validity, terms, payment verification, request status, invoice type, and help without owner explanation;
- loading, empty, partial, disabled, stale, offline, error, retry, expired, success, and manual-review states;
- keyboard-only and screen-reader operation of date selection, quote, checkout, OTP, account, document, request, invite, and welcome flows;
- human review of terminology and message meaning in all three locales, including pluralization, dates, currency, policy links, PDFs, and email subjects/content;
- browser/device execution under the agreed matrix and ordinary-4G network shaping.

### 4.4 Priority 1 — owner operability and continuity

Trace: `FUN-051`–`FUN-058`, `JRN-011`–`JRN-015`, `NFR-005`–`NFR-006`, `NFR-010`–`NFR-015`, `RSK-005`–`RSK-006`, `RSK-010`–`RSK-011`, `ACC-004`, `ACC-008`, `ACC-012`.

Required evidence:

- realistic daily-operation rehearsal on desktop and mobile;
- calendar conflict, stale sync, payment mismatch, failed invoice, bounced email, and compromised-access queues with actionable status and audit evidence;
- configuration validation, preview, effective dating, duplicate submission, concurrent edit, rollback, and trilingual publication-block tests;
- CSV/PDF export schema, data minimization, authorization, locale/timezone, injection-safe content, and spreadsheet compatibility checks;
- timed backup restoration, Stripe reconciliation, channel outage, email outage, arrival-instruction failure, rollback, and manual-continuity exercises;
- alert delivery and runbook execution by the actual responsible person, not only the delivery team.

## 5. Environments, fixtures, and test data

### 5.1 Required environments

1. **Local/component:** deterministic unit, component, schema, contract, state-machine, and accessibility checks; no real guest data.
2. **Ephemeral integration:** production-like database and jobs; fake/provider sandboxes; isolated per change; deterministic clocks and event replay.
3. **Private staging:** selected real providers in test/sandbox modes, controlled email inboxes, Stripe test mode, controlled channel calendars/accounts, production-like caching/CDN/security headers, monitoring, and backup/restore.
4. **Production smoke:** non-destructive content, security-header, synthetic availability, monitoring, and provider-health checks; test charges or inventory mutations only through an explicitly approved operational procedure.

Environment isolation tests must prove `NFR-011`, not merely document it.

### 5.2 Canonical fixture set

- one property in `Europe/Paris` with versioned facts, rates, taxes, terms, restrictions, and content in all three locales;
- one complete approved season and boundary dates covering leap year and DST transitions;
- available, occupied, blocked, held, preparation-buffered, stale-channel, conflict, and booking-disabled dates;
- new and returning bookers, email typo/recovery, closed account, invited/revoked/expired fellow traveler, and unauthorized cross-customer actor;
- quotes with mandatory fees, discount, changed rate/tax/terms, expiry, and arithmetic boundaries;
- all Stripe/payment states in `FUN-025` plus duplicated, replayed, delayed, out-of-order, late-after-expiry, refund, and charge-without-allocation cases;
- compliant receipt/invoice/credit-note/refund chains after professional rules exist, plus generation failure and sequence contention;
- welcome content before release, released, delayed, revoked, replaced, compromised, downloaded, and post-checkout;
- valid, stale, malformed, looping, duplicated, and conflicting Airbnb/Booking.com feeds or sandbox events;
- queued/sent/delivered-if-known/bounced/complained/failed email states;
- malicious and boundary data: oversized input, Unicode/accents, RTL-isolation characters, formula injection, HTML/script, path/URL injection, and secret-shaped values.

All fixtures must use synthetic identities and addresses. No production personal data may be copied into non-production.

### 5.3 Trilingual coverage model

Automated locale completeness must cover routes, UI keys, validation/errors, state names, provider return/recovery, emails, PDFs, metadata, structured data, welcome downloads, and owner-generated guest communications. Pseudo-localization should expose clipping and hard-coded text, but does not replace reviewed French/English/Spanish content. At least one full critical journey runs per locale on every release candidate; pairwise coverage can distribute secondary browsers/states without reducing the three full critical runs.

## 6. Walking-skeleton QA baseline

The smallest acceptable executable skeleton must demonstrate traceability and the risky seams without pretending production readiness.

1. One representative property and one end-to-end journey in French, English, and Spanish: discovery → availability → quote → terms acknowledgement → atomic hold → Stripe test-mode checkout → browser verification → verified webhook → reservation → OTP account access → reservation detail → representative financial document state → time-gated welcome state.
2. One owner view showing the same reservation, active/expired hold, source-labeled calendar, sync freshness, and a payment/manual-review alert.
3. A real production-candidate database adapter or an explicitly marked disposable adapter plus a mandatory replacement gate. In-memory allocation alone is insufficient evidence.
4. Versioned API/schema contracts, stable error codes, correlation IDs, deterministic clocks, provider adapters, and fixtures shared across frontend/backend tests.
5. Automated developer checks for unit/domain, contract, component, accessibility smoke, IDOR/authorization smoke, locale completeness, idempotency, and the happy-path end-to-end test.
6. Negative demonstrations for overlapping allocation, stale channel fail-closed, browser return before webhook, duplicate webhook, expired OTP, unauthorized reservation access, and unreleased welcome secret.
7. Manual QA evidence for keyboard/focus, one screen-reader path, 320px reflow, ordinary-4G behavior, and message comprehension in all locales.
8. Explicit labels for mocks, unavailable provider behavior, disposable code, forbidden production shortcuts, and which `ACC-*` gates remain open.

Human approval of the walking skeleton should confirm usability and product direction, not be represented as production QA acceptance.

## 7. Milestone QA sequencing

| Milestone | QA entry evidence | QA emphasis | Exit evidence |
|---|---|---|---|
| M0 — feasibility/PRD | Approved requirements and role reviews | Resolve `QAF-*`; risk/test architecture; environment and provider testability | PRD acceptance mapping, risk owners, test environment plan, severity rubric, and no unowned blocking gap. |
| M1 — direction/skeleton | Approved representative design states and versioned draft contracts | Risky seam skeleton; trilingual and accessibility smoke; explicit mock/debt labels | Reproducible skeleton evidence and QA report; human usability gate remains distinct. |
| M2 — discovery/availability | Approved real content/rules and channel test mechanism | Content truth, locale parity, search, media, calendar/rate boundaries, concurrency, stale/fail-closed | `FUN-001`–`FUN-019`, relevant `NFR-*`, `ACC-001`, `ACC-005`–`ACC-006` evidence. |
| M3 — booking/payment | Stable Stripe test configuration and payment-state contract | Holds, terms, Stripe/webhook, reconciliation, refund, email, negative/recovery and security | `FUN-020`–`FUN-028`, `EDG-001`–`EDG-007`, no critical/high defect. |
| M4 — customer stay | Stable identity, invoice rules, welcome/access classification | Account lifecycle, IDOR, documents, sharing, requests, time gating, offline artifacts, post-stay/privacy | `FUN-029`–`FUN-050`, `EDG-008`–`EDG-016`, `ACC-003`, security/accessibility evidence. |
| M5 — owner/channel | Owner auth and real/sandbox channel mechanism | Operations, configuration/publishing, sync/conflict, audit, exports, alerts, mobile urgent tasks, continuity | `FUN-051`–`FUN-058`, `ACC-004`–`ACC-005`, runbook rehearsals. |
| M6 — hardening/launch | Production-like release candidate and authoritative inputs | Full regression, browser/AT, performance, security/privacy, restore, reconciliation, monitoring, email, migration, rollback | `ACC-006`–`ACC-012`, no critical/high defects, accepted medium/low disposition. |

Future-milestone automation may begin early only when it does not hide an unresolved current-milestone acceptance gap.

## 8. Manual evidence that cannot be replaced by automation

- Human-quality French, English, and Spanish review, including legal/accounting terminology by qualified reviewers where applicable.
- Keyboard, screen-reader, zoom/reflow, reduced-motion, contrast, error recovery, calendar comprehension, and accessible PDF review (`NFR-001`).
- Usability and trust review of property discovery, price transparency, restrictions, payment verification, manual-review messaging, account recovery, and support routes.
- Visual inspection of responsive photography, distortion, captions/alternatives, and layout at target breakpoints.
- Real-device iOS Safari and Android Chrome booking/account/welcome flows.
- Owner operational rehearsal, alert comprehension, manual continuity, restore, reconciliation, and rollback exercises.
- Professional acceptance of invoice, tax, privacy, tourism, insurance, and contractual rules; QA can verify implementation only after those rules are authoritative.

## 9. Defect and release policy recommendation

- **Critical:** unsafe/destructive behavior, double booking, incorrect charge/refund, cross-customer or sensitive-access exposure, lost confirmed record, or unusable core booking/arrival path. Blocks every affected gate.
- **High:** failed acceptance criterion or major journey, serious accessibility/security/privacy gap, incorrect legal/financial document, or no workable recovery. Blocks milestone/release.
- **Medium:** material degradation with a safe workaround. Requires Product Owner disposition, owner, and target date; cannot mask a critical/high aggregate effect.
- **Low:** limited cosmetic or low-impact issue. Requires recording and Product Owner disposition when deferred.

QA reports defects to the Lead Developer with requirement IDs, environment/build, prerequisites, exact reproduction, expected/actual result, evidence, severity, and regression scope. Developers own automated repair tests; QA retests the repair and relevant regression areas.

## 10. Objections and blockers

1. **Frontend design branch unavailable:** `FUN-001`–`FUN-010`, `FUN-042`, `NFR-001`, and M1 cannot receive design-state acceptance until the required `frontend-design` workflow is available or the human explicitly resolves that team-process blocker. QA can review feasibility but cannot manufacture design evidence.
2. **Existing contract is obsolete for new scope:** `docs/openapi.yaml` models a single traveler token, not passwordless accounts, reservation history, invites, requests, documents, content/versioning, or the full owner workflow. It must be versioned/replaced before contract tests can be authoritative.
3. **Existing tests are in-memory/mock evidence:** they are useful regression seeds but cannot satisfy `FUN-011`, `FUN-023`–`FUN-027`, `NFR-005`–`NFR-011`, or `ACC-007`–`ACC-010`.
4. **Authoritative inputs remain blocking:** `INP-001`–`INP-008` and professional validation cannot be replaced with invented fixtures at production acceptance.
5. **Provider testability is a selection criterion:** authentication, email, PDF, database/hosting, monitoring, and channel providers must offer sandbox/test hooks, export, observable failure states, and controlled replay or the requirements become materially harder to validate.

## 11. QA handoff

### Completed

- Confirmed the approved baseline is broadly testable.
- Defined risk priorities, test environments, canonical fixtures, trilingual coverage, walking-skeleton QA scope, milestone sequencing, manual evidence, and release severity.
- Separated reusable exploratory evidence from production validation.
- Identified twelve decisions/specifications needed for objective acceptance.

### Assumptions

- Lead Developer will select testable providers and propose numeric performance/recovery targets.
- Product Owner will name trilingual content reviewers and operational owners.
- Qualified advisers will supply authoritative legal, invoice, tax, privacy, tourism, and insurance rules.

### Remaining work / requested action

Product Owner should reconcile `QAF-001`–`QAF-012` with Lead Developer, design, and business inputs in the PRD. Lead Developer should ensure the walking-skeleton plan contains the risky-seam and negative evidence above. QA should then create the milestone QA report template and requirement-to-test matrix from the approved PRD and versioned contracts.
