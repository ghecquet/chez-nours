# Chez Nours — frontend feasibility review

Date: 2026-10-28  
Role: Frontend Developer  
Gate: M0 cross-functional feasibility review  
Status: feasible with architectural replacement and prerequisite decisions  
Authority: `requirements.md`; existing `app/` and `docs/design-mvp.md` are exploratory evidence only

## 1. Verdict

The approved product is feasible as a responsive web experience, but the current `app/` is not a production foundation for the required surface area. It is a useful disposable interaction and contract prototype. Production frontend work should begin from the approved design artifacts and executable walking skeleton, not by incrementally expanding the current single-file hash application.

The recommended frontend shape is:

- statically rendered or pre-rendered localized public discovery routes for fast first load, crawlable French/English/Spanish URLs, metadata, canonical/hreflang output, and graceful content availability;
- progressively enhanced booking interactions that fail closed independently of public content;
- componentized customer and owner applications with real route handling, authenticated server boundaries, recoverable application state, and explicit authorization-aware views;
- a shared typed contract and fixture package spanning frontend, backend, mocks, and tests;
- a shared locale, design-token, form, status, calendar, document-link, and error-state component layer without coupling public and owner navigation.

This is an architectural capability recommendation, not a framework selection. The Lead Developer should select a framework/build/runtime only after comparing static output, direct-route hosting, localization, security, accessibility testing, content preview, operational cost, and deployment/rollback needs (`ASM-005`, `NFR-011`, `NFR-015`).

Production implementation remains blocked by `CON-016` until the walking skeleton is reviewed and approved.

## 2. Evidence from the exploratory frontend

### Reusable concepts

The following ideas are worth carrying into the walking skeleton, with new production implementations:

- safe booking closure through `bookingConfigured` and API revalidation (`FUN-014`, `FUN-017`–`FUN-019`);
- property identifiers loaded from server state rather than assumed client constants (`CON-001`);
- amounts represented in currency minor units and formatted through `Intl` (`CON-004`, `FUN-017`);
- stay dates kept as date-only values and rendered away from midnight conversion (`NFR-012`, `EDG-016`);
- idempotency keys on mutating booking and owner requests (`NFR-013`);
- stable API problem codes and correlation identifiers as the basis of recoverable errors (`ACC-002`);
- unavailable nights disabled and identified by text rather than color alone (`FUN-015`, `NFR-001`);
- restored search criteria, polling termination rules, explicit payment verification, and no confirmation from the browser return (`FUN-024`–`FUN-025`);
- masked iCal secrets, labeled calendar origins, owner authentication boundaries, and fail-closed mock states (`FUN-013`, `FUN-052`, `NFR-014`);
- skip link, visible focus, 44-pixel controls, reduced-motion behavior, and a 320-pixel responsive baseline (`NFR-001`–`NFR-002`);
- deterministic API mocks and domain-focused tests as an early contract-testing pattern.

### Disposable or obsolete elements

The following must not be promoted to production:

- hash routing and a single French document cannot satisfy localized routes, direct navigation, canonical/hreflang metadata, or robust account flows (`FUN-008`–`FUN-010`);
- `app/js/app.js` combines routing, rendering, state, API orchestration, authentication, and event delegation in one mutable global application;
- HTML-string rendering through broad `innerHTML` replacement makes focus restoration, partial loading, component isolation, and safe rich content unnecessarily fragile;
- nearly all user-visible strings and date formatting are hard-coded French, with no translation ownership, completeness gate, or route-preserving locale switch (`CON-003`, `FUN-008`–`FUN-009`);
- demo owner bearer tokens in `sessionStorage` are not an acceptable owner or customer session design (`FUN-030`–`FUN-031`, `FUN-058`, `NFR-007`);
- the secure-link traveler page conflicts with the approved passwordless customer account, history, sharing, and request model (`CON-008`–`CON-011`, `FUN-029`–`FUN-037`);
- client state is lost on refresh between quote, hold, and payment steps and cannot safely resume or reconcile a booking journey;
- the mock exposes only a small subset of required payment, account, document, welcome, publishing, incident, and recovery states (`ACC-002`–`ACC-004`);
- remote font CSS imports create avoidable privacy, availability, and performance dependencies and need a deliberate self-hosting or system-font decision (`NFR-003`, `NFR-008`);
- Node syntax/unit checks alone do not validate browser interactions, accessibility, routing, responsive behavior, or real API integration.

The root landing page and its existing deployment should remain untouched during private development as required by `CON-016`.

## 3. Feasibility by experience area

| Area | Feasibility | Frontend implications | Requirement trace |
|---|---|---|---|
| Public discovery and SEO | Feasible; requires routable pre-rendered locale pages and content/media pipeline | Locale-prefixed route map, per-locale metadata, structured data, responsive image sources, consent-independent core content, noindex preview | `FUN-001`–`FUN-010`, `NFR-003`, `NFR-009`, `NFR-011` |
| Availability and quotes | Feasible; custom calendar is high-risk for accessibility and date-rule clarity | Server-authored availability/rule reasons, keyboard and list alternatives, loading/partial/stale states, preserved safe search state | `FUN-011`–`FUN-019`, `NFR-001`, `NFR-004`, `EDG-001`, `EDG-006`–`EDG-007` |
| Stripe booking | Feasible with server-owned sessions and resumable verification | Persist opaque quote/hold identifiers only; accessible countdown; redirect/embedded boundary; finite polling or equivalent status refresh; no optimistic confirmation | `FUN-020`–`FUN-027`, `EDG-002`–`EDG-005` |
| Passwordless account | Feasible; requires a new session and authorization architecture | Code entry, resend/cooldown, generic failure, recovery, device/session management, fresh verification, route guards that do not reveal record existence | `FUN-029`–`FUN-037`, `EDG-008`–`EDG-010` |
| Financial documents | Feasible; PDF generation/accessibility is cross-stack | Correct labels/actions by financial state and locale; authorized download URLs; HTML summary; PDF failure/retry state | `FUN-038`–`FUN-041`, `EDG-013` |
| Welcome and shared trip | Feasible; sensitive release is server-authoritative | Render only released sections; distinguish stale offline artifacts; revocation/replacement notice; print/download surface; restricted invite view | `FUN-034`, `FUN-042`–`FUN-050`, `EDG-010`–`EDG-012` |
| Owner workspace | Feasible but broad; split into milestone slices | Alert-first mobile dashboard, accessible unified calendar plus list view, versioned editors, optimistic-conflict handling, audited actions, reauthentication | `FUN-051`–`FUN-058`, `EDG-018`, `ACC-004` |
| Trilingual parity | Feasible only with controlled content and review ownership | Message catalogs plus content locales; compile/publish completeness checks; locale-aware dates/numbers; longer-text and missing-translation fixtures | `CON-003`, `FUN-008`–`FUN-010`, `ASM-007`, `RSK-011` |

## 4. Required versioned contracts

Frontend and Backend Developers must agree on versioned contracts, generated/shared types where practical, stable error codes, and fixtures before parallel production implementation.

### Common conventions

- dates are property-local ISO dates; instants include offsets or are UTC; currency amounts are integers in minor units (`CON-004`, `NFR-012`);
- stable status enums and transition metadata are normative; the frontend never infers payment, reservation, invoice, invite, request, publishing, or synchronization state from prose;
- errors provide stable code, field pointers where safe, correlation ID, retryability, and safe interpolation parameters. Server prose is not the translation source;
- sensitive mutations accept idempotency keys; versioned owner edits expose revision/ETag or equivalent optimistic-concurrency data (`NFR-013`, `EDG-018`);
- responses distinguish `loading`, no data, intentionally unpublished, unavailable dependency, stale-but-viewable, forbidden, and terminal failure where applicable;
- authorization filters fields at the server. Hidden UI is never the authorization control.

### Contract surfaces required before walking-skeleton approval

1. Property/content/media/review manifests by locale, including publication/version status and safe public location (`FUN-001`–`FUN-010`).
2. Availability with per-night/selectable-range state, rule reason codes, source freshness, authoritative generation time, and fail-closed state (`FUN-011`–`FUN-016`).
3. Quote, line items, expiry, applied rule versions, terms versions, and reacceptance reason (`FUN-017`–`FUN-021`).
4. Hold and Stripe-session creation plus resumable verification statuses and manual-review information safe for guests (`FUN-022`–`FUN-027`).
5. Passwordless challenge/session lifecycle, resend/rate-limit state, session listing/revocation, fresh verification, and non-enumerating recovery (`FUN-029`–`FUN-033`).
6. Reservation summary/detail/actions, request state machine, revised offer acceptance, invite state, and customer data operations (`FUN-032`–`FUN-037`).
7. Financial-document metadata, kind, lifecycle, locale, accessible download, failure, and document chain (`FUN-038`–`FUN-041`).
8. Welcome section release/expiry/revocation metadata, approved arrival method, offline artifact status, and restricted fellow-traveler projection (`FUN-034`, `FUN-042`–`FUN-050`).
9. Owner alerts, calendar entries, reservation/payment/invoice exceptions, configuration revisions, content workflow, communication delivery, audit, exports, and reauthentication challenges (`FUN-051`–`FUN-058`).
10. Consent and analytics event taxonomy that works identically across locales without transmitting secrets or excessive personal data (`GOL-001`, `GOL-006`, `NFR-008`–`NFR-009`, `NFR-014`).

## 5. Mandatory fixture matrix

Mocks cannot cover only happy paths. Shared deterministic fixtures must include:

- French, English, and Spanish; missing/stale translation; long text; accents and punctuation; locale switch mid-journey;
- 320-pixel mobile, large desktop, zoom/reflow, reduced motion, keyboard-only, and representative screen-reader announcements;
- empty/unpublished content, missing media, failed image, zero reviews, and partial public dependency failure;
- available, unavailable, minimum-stay, capacity, gap, buffer, stale sync, sync failure, conflict, and closed-booking calendar states;
- quote expiry/change, hold active/near-expiry/expired, and all `FUN-025` payment states;
- new/existing/unlinked/closed customer, valid/expired/replayed code, rate limit, revoked session, email typo recovery;
- upcoming/active/canceled/past reservation, invite pending/expired/revoked, and request pending/accepted/rejected/expired/conflicted;
- receipt/invoice/credit note/refund evidence plus document generation failure;
- welcome locked/released/delayed/revoked/replaced/post-stay and stale offline copy;
- owner empty/normal/alert-heavy dashboard, payment/inventory incident, stale channel, content draft/incomplete/scheduled/conflict, reauthentication, and export failure.

This fixture matrix traces primarily to `ACC-001`–`ACC-005`, `EDG-001`–`EDG-018`, and `FUN-008`.

## 6. Walking-skeleton frontend boundary

The executable walking skeleton should demonstrate the smallest coherent, disposable-or-evolvable path through the riskiest seams without claiming production readiness:

1. pre-rendered home/property shell with route-preserving French/English/Spanish switch and localized metadata;
2. server-fed representative availability and itemized quote with closed/stale/error fixtures;
3. minimum-data checkout, versioned terms acknowledgement, 30-minute hold, Stripe test-mode transition, and server-confirmed success plus delayed/expired/manual-review outcomes;
4. email-code test authentication leading to one customer reservation, one financial-document link, and locked/released welcome sections;
5. owner sign-in test boundary, unified calendar slice, sync-health alert, and one payment/inventory exception;
6. automated contract, browser happy-path, negative-state, locale-completeness, basic accessibility, and performance-smoke evidence.

Mocks, fake content, fake identity/email delivery, and simulated channel events must be visibly labeled and listed. The skeleton must not use a client-only owner token, trust Stripe redirect parameters, expose access details early, or bypass server authorization. Human usability approval is required before production work (`CON-016`, `ACC-001`–`ACC-005`).

## 7. Quality baseline and validation strategy

### Developer-owned automated checks

- strict typed compilation and lint/static checks;
- unit tests for locale/date/money/status/error/permission presentation logic;
- component and interaction tests for every mandatory state, including focus and announcement behavior;
- schema/contract tests generated from or checked against the versioned API specification;
- browser tests for critical public, booking, payment-return, customer, welcome, and owner slices in all three locales;
- automated accessibility checks as a floor, supplemented by the manual QA evidence required by `NFR-001`;
- visual-regression checks for approved key states and 320-pixel/desktop layouts after design approval;
- locale key/content completeness and untranslated-source detection;
- dependency, bundle, client-secret/log, CSP, and unsafe-rendering checks;
- performance smoke/budget checks on public discovery and booking entry in preview.

### Proposed feasibility spikes

| Spike | Question answered | Exit evidence |
|---|---|---|
| FE-SPK-01 localized route shell | Can the selected build/hosting model pre-render locale URLs, support direct navigation, preserve route state, emit metadata, and keep previews private? | Deployed private fixture with `/fr`, `/en`, `/es`, direct refresh, canonical/hreflang, noindex preview, rollback artifact |
| FE-SPK-02 accessible date range | Can the chosen calendar approach meet keyboard, screen-reader, touch, 320px, rule-reason, and list-alternative needs without excessive bundle cost? | Manual + automated evidence for select/change/error/unavailable/minimum-stay flows |
| FE-SPK-03 resumable Stripe return | Can refresh/back/duplicate tabs and delayed webhook states resume from opaque server IDs without false confirmation? | Stripe test-mode scenario evidence for success, delayed, expired, and manual-review paths |
| FE-SPK-04 passwordless session | Can secure cookies/session boundaries, code entry, resend, expiry, enumeration resistance, and fresh verification work across supported browsers? | Integrated auth-provider test evidence; no token in web storage or URL history |
| FE-SPK-05 sensitive welcome content | Can server-controlled release, revocation, caching policy, print/download status, and invite projection avoid early or stale secret exposure? | Locked/released/revoked tests plus cache/history inspection |
| FE-SPK-06 app-shell scale | Can the selected component architecture split public/customer/owner bundles and keep public pages within approved budgets? | Representative production build and ordinary-4G measurements |

Numeric performance budgets should be agreed by Product Owner and Lead Developer after FE-SPK-01/06 using representative imagery and a production-like build. Until then, Core Web Vitals thresholds and bundle sizes are proposals, not accepted commitments (`NFR-003`).

## 8. Complexity and sequencing

Relative frontend complexity:

- **Very high:** accessible availability/range selection; payment recovery; passwordless authorization/recovery; versioned trilingual content publishing; owner calendar and incident workflows.
- **High:** customer reservation/request portal; welcome release/revocation/offline behavior; financial-document lifecycle; localized SEO/media pipeline; test fixture breadth.
- **Medium:** public structured content pages once real assets exist; contact/review flows; owner exports and turnover views.

Recommended sequence follows risk, not visual completeness:

1. route/localization/content and typed-contract foundations;
2. walking-skeleton availability → quote → hold → Stripe verification;
3. passwordless customer/session boundary and reservation projection;
4. welcome sensitive-content boundary and document projection;
5. owner calendar/alerts/exception slice;
6. approved designs and production milestone implementation after the human gate.

Public discovery pages can progress against approved content schemas while backend integration spikes run, but production UI must not outrun approved designs or versioned contracts.

## 9. Blockers, objections, and decisions required

### Blocking before high-fidelity or production implementation

- the required `frontend-design` capability is unavailable, so no compliant design artifact currently authorizes implementation;
- real property facts, photography, French source copy, reviewed English/Spanish translations, commercial rules, legal text, and support/arrival procedures remain open (`INP-001`–`INP-007`);
- framework/build/hosting, secure session, content delivery/publishing, email, PDF, monitoring, and channel choices remain feasibility decisions (`ASM-002`–`ASM-005`);
- the API specification does not yet cover the approved account, document, welcome, publishing, owner-exception, localization, and consent surfaces;
- numeric performance budgets and the exact browser/device test set need Lead Developer and QA ratification beyond the requirements minimum.

### Material objections

1. **Do not extend the current vanilla hash SPA into production.** It would create avoidable SEO, localization, state-recovery, accessibility, and maintainability risk across `FUN-008`–`FUN-010`, `FUN-029`–`FUN-058`, and `NFR-001`–`NFR-003`.
2. **Do not place customer or owner bearer credentials in web storage.** Select a secure session pattern and prove it in the walking skeleton (`FUN-030`–`FUN-031`, `FUN-058`, `NFR-007`).
3. **Do not make a visually custom calendar the only date interface.** An accessible keyboard/list alternative and server-authored reasons are required (`FUN-015`, `NFR-001`).
4. **Do not ship translations as untyped ad-hoc string files.** Missing locale variants must block publication/build for launch-critical surfaces (`FUN-008`–`FUN-009`, `RSK-011`).
5. **Do not cache or pre-render protected welcome/access content into a public or shared application payload.** Release and authorization remain server decisions (`FUN-043`–`FUN-045`, `RSK-008`).
6. **Do not treat PDF-only information as sufficient.** Core reservation, financial status, and welcome essentials need accessible HTML, with PDF/download as a complement (`NFR-001`, `FUN-039`, `FUN-044`).

## 10. Handoff

### Completed

- reviewed the approved frontend surface and quality requirements;
- classified reusable concepts and obsolete prototype assumptions;
- identified required versioned contracts and shared fixture coverage;
- proposed bounded frontend spikes and walking-skeleton scope;
- recorded blockers, risks, relative complexity, and production prohibitions.

### Assumptions

- public localized pages can be statically rendered or pre-rendered under the eventual hosting choice;
- the backend will provide server-authoritative state, stable codes, field-level authorization, and optimistic revisions;
- the design review will define the final component behavior and visual system without changing confirmed product scope.

### Validation performed

- traced review findings to `CON-*`, `FUN-*`, `NFR-*`, `EDG-*`, and `ACC-*` requirements;
- inspected `app/` source, mock API, tests, styles, and the prior design document;
- confirmed this review adds no production code or substitute design artifact.

### Remaining work and next action

The Lead Developer should reconcile this review with backend, QA, and design feedback; select bounded M0 spikes; and record the frontend architecture decision in the PRD/architecture baseline. Frontend and Backend Developers must then agree on versioned contracts and fixtures before the walking skeleton. Product implementation must wait for approved design artifacts and the human walking-skeleton gate.
