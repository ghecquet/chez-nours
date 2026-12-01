# Chez Nours — product requirements

Status: requirements discovery complete; shared understanding confirmed 2026-10-28  
Owner: Business Analyst  
Approver: Product Owner / human sponsor  
Product state: `proposed`, awaiting cross-functional feasibility review  
Launch property: Chez Nours duplex, Cauterets, France

## 1. Authority and scope

This document is the authoritative requirements baseline for replacing the temporary Chez Nours website with a premium discovery, direct-booking, customer-account, stay-support, and owner-operations experience.

The existing `docs/*-mvp.*`, `app/`, and `backend/` artifacts are exploratory evidence only. They may inform feasibility, especially around date allocation, payment events, iCal synchronization, and failure handling, but they do not override this document. In particular, their no-customer-account assumption is obsolete.

Requirements use these stable prefixes:

- `GOL`: product goals and success measurement;
- `STK`: stakeholders;
- `JRN`: end-to-end journeys;
- `FUN`: functional requirements;
- `NFR`: non-functional requirements;
- `CON`: constraints and confirmed decisions;
- `ASM`: assumptions requiring validation;
- `INP`: authoritative inputs still required;
- `DEP`: external dependencies;
- `EDG`: edge cases;
- `EXC`: explicit exclusions;
- `RSK`: risks;
- `ACC`: cross-cutting acceptance and release gates.

## 2. Product goals and success

| ID | Goal | Measurable outcome |
|---|---|---|
| GOL-001 | Increase trustworthy, profitable direct bookings. | The full discovery-to-confirmation funnel is instrumented; completed direct bookings, stage abandonment, and payment failures are measurable without advertising trackers. Numerical targets are set after a reliable production baseline exists. |
| GOL-002 | Deliver a five-star digital experience consistent with a refined independent mountain home. | Critical journeys pass the product, accessibility, performance, recovery, and content acceptance gates in `ACC-001` through `ACC-012`. |
| GOL-003 | Reduce routine guest uncertainty and owner support load. | Guests can independently find property facts, restrictions, availability, total price, reservation status, invoices, arrival information, and help; support contacts and their reasons are measurable. |
| GOL-004 | Operate direct and external-channel inventory safely. | No confirmed stay is silently overwritten; questionable inventory fails closed; synchronization freshness and conflicts are visible and actionable. |
| GOL-005 | Build repeat trust without forcing account creation before booking. | A verified customer can access current and previous direct reservations, documents, and stay information through passwordless access after booking. |
| GOL-006 | Establish an evidence-led improvement loop. | Funnel, account, document, support, repeat-booking, channel, and operational-exception baselines are reviewed during the heightened post-launch period before new speculative scope is added. |

## 3. Stakeholders

| ID | Stakeholder | Need / responsibility |
|---|---|---|
| STK-001 | Prospective guest | Understand the property and destination, assess suitability, see trustworthy availability and total price, and obtain help before booking. |
| STK-002 | Primary booker / customer | Book and pay securely, access reservations and documents, manage safe contact details, request changes, and prepare for the stay. |
| STK-003 | Invited fellow traveler | Access only the shared itinerary and released welcome information needed for the stay. |
| STK-004 | Owner-administrator | Operate inventory, pricing, bookings, customers, content, communications, payments, invoices, channel health, incidents, and launch readiness. |
| STK-005 | Housekeeping / turnover provider | Receive only the owner-controlled preparation information or export needed for a turnover; no dedicated staff portal at launch. |
| STK-006 | Accountant / professional adviser | Receive authorized accounting exports and validate tax, invoice, retention, legal, and insurance rules. |
| STK-007 | External providers | Stripe, authentication, email, hosting/database, monitoring, document generation, and channel integrations must satisfy their defined security and reliability boundaries. |
| STK-008 | Product delivery team | Produce traceable design, implementation, QA evidence, operational documentation, and milestone handoffs without silently changing confirmed scope. |

## 4. Confirmed product constraints and decisions

| ID | Decision / constraint |
|---|---|
| CON-001 | Launch focuses on one Cauterets duplex. The underlying domain may be extensible, but guests must not see speculative multi-property complexity. |
| CON-002 | The premium position is warm, refined, local, and effortless: an independent alpine home, not a hotel, bargain rental, formal ultra-luxury chalet, or rustic cliché. |
| CON-003 | Launch localization has full French, English, and Spanish parity. French is the editorial source language. Runtime raw machine translation is prohibited. |
| CON-004 | All prices and charges are in euros. Stay-date authority is the property timezone `Europe/Paris`. |
| CON-005 | Stripe is the required payment provider. Chez Nours never stores raw card details and never treats a browser redirect as proof of payment. |
| CON-006 | The launch payment schedule is the full stay amount at booking. Deposits and scheduled balances are future-capable but not active until fully specified. |
| CON-007 | A payment attempt holds selected inventory for 30 minutes. Expiration never silently extends and a retry requires fresh price and availability. |
| CON-008 | Guests may browse, check availability, and book without prior sign-in. Confirmed direct bookings link to a verified passwordless customer account. |
| CON-009 | Email one-time codes are the primary customer sign-in mechanism. Magic links are optional only when protected against scanner consumption and replay. |
| CON-010 | Launch supports one fully privileged owner-administrator with a dedicated owner subdomain, password sign-in, and TOTP MFA. The customer experience remains passwordless on its own host. Complex staff roles are deferred. |
| CON-011 | Customer accounts and owner-issued invoices are automatic only for direct bookings. OTA guests require an explicit verified owner invitation. |
| CON-012 | Date availability and quote are based on dates only. Booking details collect traveller count and the booker's nationality, with France and Spain prioritized in the selector. For any non-French booker, names of all travellers are required and must match the count. Published capacity and key restrictions are checked or easy to review before payment. No separate personal-circumstance eligibility questionnaire is shown. |
| CON-013 | General welcome content is available after confirmation. Exact address and sensitive arrival information normally unlock 48 hours before check-in, subject to configurable conditions. |
| CON-014 | Self-check-in is the dependable default journey, with configurable in-person handover or assistance only when supported by approved real procedures. |
| CON-015 | Public location information is approximate. Exact address and access instructions remain protected until their configured release. |
| CON-016 | The temporary landing page remains live during private development. Production implementation pauses at the walking-skeleton approval gate. |
| CON-017 | Booking safety, legal readiness, and the agreed quality bar take priority over an arbitrary launch date or silent quality reduction. |

## 5. End-to-end journeys

| ID | Journey | Successful end state |
|---|---|---|
| JRN-001 | Discover Chez Nours | A prospective guest understands the flat, sleeping arrangements, amenities, restrictions, physical access, approximate location, destination, social proof, and direct-booking value in French, English, or Spanish. |
| JRN-002 | Check availability and obtain a quote | The guest selects stay dates and receives live availability and an itemized, time-bounded euro quote, or a safe, explained unavailable state. |
| JRN-003 | Book and pay | The primary booker supplies minimum required data, accepts versioned terms/rules, enters a 30-minute hold, pays through Stripe, and sees confirmation only after trusted server-side payment processing. |
| JRN-004 | Recover from booking/payment failure | Declined, abandoned, expired, delayed, duplicate, late, or mismatched payment/inventory states are explained without false confirmation and enter the correct recovery workflow. |
| JRN-005 | Access customer account | The verified booker signs in passwordlessly, sees upcoming and past direct reservations, and safely recovers or claims an older unlinked reservation. |
| JRN-006 | Use financial documents | The customer downloads the correct receipt, invoice, credit note, or refund evidence; issued legal documents remain immutable. |
| JRN-007 | Prepare for and complete the stay | The customer receives localized communications and a personalized, time-gated welcome package with resilient arrival, safety, help, and departure information. |
| JRN-008 | Share trip information | The booker invites and revokes fellow travelers, who see only the restricted itinerary and released stay information. |
| JRN-009 | Request a modification or cancellation | The customer submits a structured request, sees its status, and explicitly accepts any owner-approved price or contractual change before inventory or money changes. |
| JRN-010 | Contact and service recovery | A guest reaches the appropriate pre-booking, active-stay, or exceptional-support path and receives an honest response expectation. |
| JRN-011 | Operate daily business | The owner reviews alerts, calendar, arrivals/departures, reservations, holds, payments, invoices, communications, channel freshness, and preparation needs from desktop or mobile. |
| JRN-012 | Configure and publish | The owner safely changes rates, availability rules, policies, operational content, and trilingual editorial/welcome content through previewable, versioned workflows. |
| JRN-013 | Reconcile external channels | Direct inventory, owner blocks, and Airbnb/Booking.com occupancy remain visible, freshness-aware, conflict-safe, and manually reconcilable. |
| JRN-014 | Close the customer lifecycle | After checkout, sensitive access expires, safe history and financial documents remain, review consent is handled correctly, and account export/deletion can be requested. |
| JRN-015 | Recover operations | The owner and technical operator follow documented procedures for channel, payment, email, access, backup, or platform incidents and reconcile manual actions. |

## 6. Functional requirements

### 6.1 Public discovery, brand, content, and localization

| ID | Requirement | Acceptance evidence |
|---|---|---|
| FUN-001 | Provide public content for home, duplex, gallery, amenities, sleeping arrangements, Cauterets and seasonal activities, practical information, verified reviews, FAQ, contact, availability/booking, account access, and required legal pages. | Each page has an approved purpose, owner, route, trilingual content state, responsive mock, and testable empty/error behavior. |
| FUN-002 | Evolve the existing cream/caramel/chestnut/dark-brown bear-and-mountain identity into a restrained alpine-editorial design system. | Design review shows selective logo use, refined typography, natural/tactile cues, calm interaction, and no generic hotel luxury or novelty-bear treatment. |
| FUN-003 | Use honest, rights-cleared, professionally art-directed property photography and clearly contextualized destination media. | Every published asset has provenance, responsive variants, caption where useful, and appropriate text alternative; no stock image is presented as the flat and no misleading distortion is used. |
| FUN-004 | Describe factual physical access characteristics and sleeping layouts without unsupported generic accessibility labels. | Approved property facts cover stairs, floor access, relevant doorway/bathroom constraints, and other material limitations; a contact route is present. |
| FUN-005 | Publish occupancy and stay restrictions prominently in discovery and booking content without a separate eligibility questionnaire. | Usability tests find capacity, adult-booker, children/infants, pets, smoking, parties, and material restrictions from property and booking entry points. |
| FUN-006 | Display only genuine, attributable reviews from completed stays or identified platforms. | Every review has source/date and permission or permitted source basis; private feedback is not published without consent; fabricated ratings and claims are absent. |
| FUN-007 | Explain genuine direct-booking benefits without an unenforceable lowest-price, parity, scarcity, discount, or availability claim. | Content review traces every comparative or urgency claim to current evidence and an operational owner. |
| FUN-008 | Provide French, English, and Spanish parity across public content, booking, account, applicable legal/terms presentation, invoices/financial documents, transactional messages, owner-relevant localized guest communications, and the welcome package. | A locale coverage test reports no launch-critical missing strings/content in any of the three languages; language switching preserves route and safe journey state. |
| FUN-009 | Use French as the controlled editorial source and reviewed human-quality translations for English and Spanish. | Publishing blocks incomplete required locale variants; translation status, reviewer, version, and fallback behavior are visible. |
| FUN-010 | Support localized URLs, metadata, social previews, canonical/hreflang behavior, and structured accommodation data. | Search/metadata validation passes for all public localized routes; account, booking secrets, private preview, and non-production environments are not indexed. |

### 6.2 Availability, channel integrity, and quoting

| ID | Requirement | Acceptance evidence |
|---|---|---|
| FUN-011 | Maintain an authoritative availability ledger covering confirmed direct reservations, unexpired holds, owner blocks, and external-channel occupancy. | Concurrency tests prove an occupied night cannot be allocated twice and every calendar entry has a source. |
| FUN-012 | Synchronize Airbnb and Booking.com through the most reliable feasible connection, preferring an API-capable channel manager when justified and treating iCal as a risk-controlled fallback. | Feasibility decision records provider/cadence/cost; integration tests cover import, export if used, duplicates, loops, missing events, and recovery. |
| FUN-013 | Expose synchronization last attempt, last success, health, retry, and actionable conflict states to the owner. | Stale and failed fixtures render correct status and alerts; secrets such as private calendar URLs never appear in client responses or logs. |
| FUN-014 | Fail closed when availability or price authority is stale, unavailable, or conflicting beyond the configured risk threshold. | Fault injection prevents instant booking of questionable inventory while preserving public content and an honest contact/request path. |
| FUN-015 | Make booking horizon, same-day cutoff, advance notice, arrival/departure days, minimum/maximum stay, gap handling, preparation buffers, and owner blocks configurable and consistent. | Contract, UI, and domain tests return the same decision and reason for representative boundary dates in all locales. |
| FUN-016 | During booking details validation, collect traveller count and booker nationality; require the names of all travellers when the booker is not French, then validate the party against published capacity before creating a hold. | France and Spain are prioritized in the nationality selector; a French booker can continue without a name roster; a Spanish or other non-French booker must supply exactly one name per traveller; over-capacity cannot be held; no eligibility questionnaire is shown during date search or quote. |
| FUN-017 | Produce an itemized euro quote covering accommodation, cleaning, taxes, mandatory fees, discounts, and total, with validity duration. | Quote fixtures reconcile arithmetically; no mandatory charge appears for the first time after checkout begins. |
| FUN-018 | Support effective-dated seasonal and weekday/weekend rates, minimum stays, mandatory fees, taxes, and explicit discounts; detect conflicting configuration before publication. | Rule-preview tests cover boundaries, overlaps, DST-adjacent stays, and representative seasons; every result identifies its applied rule version. |
| FUN-019 | Require explicit reacceptance when price, availability, or applicable terms change before payment. | Simulated change preserves safe input, explains the delta, invalidates the old acceptance, and prevents charging until accepted. |

### 6.3 Booking, terms, Stripe, and payment recovery

| ID | Requirement | Acceptance evidence |
|---|---|---|
| FUN-020 | At booking validation, require the primary booker's first name, last name, email, nationality, traveller count, required billing information, and versioned policy acceptance; phone is optional. Require every traveller's name when the booker is not French. Defer arrival preferences. | Field inventory maps every field to a purpose and retention rule; the non-French roster exactly matches traveller count; no birth date, trip purpose, or marketing profile is collected without a confirmed obligation. |
| FUN-021 | Present a concise checkout summary of occupancy and key restrictions and require one unchecked acceptance of linked, versioned booking terms and house rules. | Keyboard/screen-reader tests verify understandable summary and explicit consent; the reservation stores accepted document versions and timestamp. |
| FUN-022 | Create a 30-minute atomic inventory hold before Stripe payment. | Concurrent tests show all-or-nothing night allocation; expiration releases inventory; retry creates a fresh hold after revalidation. |
| FUN-023 | Create Stripe payment sessions server-side for the frozen quote and support Stripe-supported euro cards and wallets with SCA. | End-to-end Stripe test-mode evidence reconciles session, amount, currency, hold, customer, and reservation references. |
| FUN-024 | Confirm payment and reservation only from verified, idempotent Stripe server events, never browser return alone. | Tests cover signature failure, replay, duplicated/out-of-order events, delayed methods, and browser return before webhook. |
| FUN-025 | Provide an accessible payment-verification return state and accurate declined, abandoned, expired, processing, succeeded, duplicate, refunded, and manual-review outcomes. | Each fixture reaches a terminal or actionable state without false confirmation or infinite polling. |
| FUN-026 | Route payment/inventory mismatches, late confirmations, duplicate charges, disputes, and failed asynchronous events to an auditable owner work queue. | Each scenario preserves evidence, avoids duplicate side effects, tells the guest a safe status, and has a documented resolution action. |
| FUN-027 | Execute refunds through authorized, idempotent Stripe operations with required reason, reservation reconciliation, guest communication, and financial document. | Test-mode refund evidence matches Stripe and local states and cannot be created by changing only a local status. |
| FUN-028 | Keep payment deposits/installments, gift cards, loyalty, public coupons, referral rewards, and flash-sale mechanics inactive at launch. | Production configuration and UI expose none of these behaviors. |

### 6.4 Customer identity, account, sharing, and requests

| ID | Requirement | Acceptance evidence |
|---|---|---|
| FUN-029 | Automatically link each confirmed direct booking to the verified-email customer account, safely merging with an existing profile. | Tests cover new/existing accounts, email case/normalization, duplicate events, and no link by unverified email alone. |
| FUN-030 | Authenticate customers primarily with short-lived, single-use, rate-limited email codes; protect any optional magic link from replay and scanner consumption. | Security tests cover brute force, replay, expiration, enumeration, link scanners, revoked sessions, and generic failure messaging. |
| FUN-031 | Provide sign-out, session revocation/visibility, verified email change, secure recovery, and fresh verification for sensitive actions. | Account tests demonstrate each lifecycle action and record relevant audit events without exposing secrets. |
| FUN-032 | Show upcoming, active, canceled, and past direct reservations with status, dates, guests, commercial snapshot, applicable terms, communications, documents, and available actions. | Customer can distinguish every status in trilingual responsive views; unauthorized reservation access is denied. |
| FUN-033 | Permit owner-assisted claiming of an older unlinked reservation only after fresh verification and non-enumerating checks. | Recovery tests cover legitimate typo correction, attacker guesses, expired proof, and audited owner intervention. |
| FUN-034 | Let the primary booker invite and revoke a fellow traveler to a restricted reservation-scoped view. | Invite expiry/revocation tests show invitees see itinerary and released welcome content only—never billing, profile, payment, cancellation, or change controls. |
| FUN-035 | Allow the customer to update only safe contact data directly; sensitive identity or reservation changes require the appropriate verified workflow. | Authorization tests list allowed fields and reject over-posting or price/inventory-impacting direct edits. |
| FUN-036 | Support structured modification and cancellation requests with visible status, owner decision, revised quote/refund outcome, and explicit customer acceptance before applying changes. | Tests cover rejection, expiry, changed inventory, repricing, refund, no-op, concurrency, and complete history preservation. |
| FUN-037 | Allow account export, closure, and deletion requests while explaining and enforcing restricted legal retention. | Request workflow is traceable; exported scope is documented; closed accounts lose access; retained statutory records remain protected. |

### 6.5 Invoices and financial documents

| ID | Requirement | Acceptance evidence |
|---|---|---|
| FUN-038 | Generate legally labeled invoices only after operator identity, tax treatment, wording, numbering, correction, and retention rules are professionally validated and configured. | Booking stays disabled or provides only correctly labeled receipt/confirmation behavior when invoice configuration is incomplete; no generic receipt is called an invoice. |
| FUN-039 | Issue an immutable, sequential invoice after successful payment when compliant configuration is active. | Sequence uniqueness, amount/tax reconciliation, booking/payment linkage, locale rendering, PDF accessibility, email delivery, and authorization tests pass. |
| FUN-040 | Correct issued invoices through credit notes or replacement documents, never silent overwrite. | The full document chain remains downloadable, auditable, arithmetically consistent, and linked to Stripe refund events where applicable. |
| FUN-041 | Distinguish booking confirmation, payment receipt, invoice, credit note, and refund evidence in UI and communications. | Terminology and available actions are correct in French, English, and Spanish fixtures for every financial state. |

### 6.6 Welcome package, arrival, communications, and reviews

| ID | Requirement | Acceptance evidence |
|---|---|---|
| FUN-042 | Provide a structured personalized welcome experience covering before travel, arrival, access, Wi-Fi/equipment, safety, local essentials, curated recommendations, departure, and help. | Content schema, trilingual coverage, responsive views, and representative stay personalization are accepted in design and end-to-end tests. |
| FUN-043 | Release general planning after confirmation and sensitive address/access content at the configurable pre-arrival time, normally 48 hours, only when required conditions are satisfied. | Time-travel tests cover early, on-time, delayed, revoked, replaced, and post-checkout access without leaking sensitive content. |
| FUN-044 | Provide printable/downloadable offline essentials while keeping the portal authoritative. | Generated artifact contains released essential information only, is accessible, localized, dated/versioned, and excludes revoked or unreleased secrets. |
| FUN-045 | Support approved self-check-in, configurable handover/assistance, backup access, arrival window, prerequisites, accessibility considerations, and emergency recovery. | Arrival fixtures show only approved methods and provide a tested recovery path for inaccessible or compromised instructions. |
| FUN-046 | Send localized transactional communications for payment/booking confirmation, account access, configurable pre-arrival reminders, access unlock, request changes, cancellation/refund, and one optional post-stay review request. | Template coverage exists in three languages; duplicate-event tests send once; suppression/timing/delivery status are observable; critical content remains in portal. |
| FUN-047 | Use transactional email as the mandatory channel and optional consent-based SMS only for configured time-sensitive arrival/disruption messages. | Marketing consent is separate; SMS absence does not block the journey; every message has purpose, trigger, locale, and retry behavior. |
| FUN-048 | Provide a structured web form and monitored email; display phone/messaging only for supported audiences/times; do not promise live chat or 24/7 concierge. | Contact routes show honest response expectations and distinguish routine, urgent active-stay, and emergency guidance. |
| FUN-049 | Request a review once at an owner-configurable post-stay time and separate private feedback from testimonial publication consent. | Negative feedback is not suppressed from the private channel; no private text is publicly published without explicit permission. |
| FUN-050 | After checkout, expire sensitive access while retaining a safe stay summary, reservation history, and authorized financial documents. | Post-stay tests prove access codes/address instructions designated sensitive are removed or redacted while legitimate history remains. |

### 6.7 Owner operations, content, and audit

| ID | Requirement | Acceptance evidence |
|---|---|---|
| FUN-051 | Provide an owner dashboard prioritized around arrivals, departures, alerts, holds, payments, synchronization, communications, and preparation. | Desktop and mobile tests show urgent information and actions without requiring a separate native application. |
| FUN-052 | Provide a unified calendar distinguishing direct bookings, external occupancy, owner blocks, holds, preparation buffers, and conflicts by more than color alone. | Calendar is keyboard-accessible, responsive, source-labeled, and consistent with authoritative availability. |
| FUN-053 | Provide reservation search/detail, customer context, payment/invoice exceptions, communication history, and permitted owner actions. | Authorization and audit tests cover every sensitive action; secrets and excessive personal data are absent from default list views. |
| FUN-054 | Let the owner configure availability rules, pricing rules, fees/taxes, approved policies, and operational content without deployment. | Validation, preview, effective-date, conflict, rollback where safe, and audit evidence exist before configuration can affect booking. |
| FUN-055 | Provide draft, preview, trilingual completeness, scheduled activation, publish, version history, and rollback for marketing and welcome content. | Publishing cannot silently create missing critical English or Spanish content; content affecting booked terms/instructions remains traceable to delivered version. |
| FUN-056 | Provide exportable operational/accounting data and owner-facing arrival/departure and turnover checklists without a workforce-management portal. | Authorized CSV/document exports have defined schemas, locale/timezone, data minimization, and no cross-customer leakage. |
| FUN-057 | Record actor, action, target, time, reason where required, and safe before/after reference for changes to inventory, rates, policies, content, refunds, invoices, access instructions, guest data, and security. | Audit records are append-only to ordinary users, searchable, retained per policy, and redact secrets/sensitive payloads. |
| FUN-058 | Require owner MFA and fresh reauthentication for high-impact actions. | Security tests cover stolen session, MFA enforcement, recovery, rate limiting, and reauthentication boundaries. |

## 7. Non-functional requirements

| ID | Requirement | Acceptance evidence |
|---|---|---|
| NFR-001 | Meet WCAG 2.2 AA across critical public, booking, account, invoice, welcome, and owner journeys. | Automated checks plus manual keyboard, focus, zoom/reflow, reduced-motion, contrast, error, calendar, screen-reader, and accessible-PDF evidence; critical/high defects block release. |
| NFR-002 | Support current and previous major Safari, Chrome, Firefox, and Edge versions, including iOS Safari and Android Chrome, from 320px mobile through large desktop. | Browser/device matrix passes critical journeys with no required hover, precision pointer, orientation, or app installation. |
| NFR-003 | Meet approved mobile performance budgets on ordinary 4G, with responsive media, stable layout, responsive inputs, and minimal third-party scripts. | Automated performance checks run in CI/preview; Product and Lead Developer approve numeric budgets during feasibility; material discovery/checkout regression blocks release. |
| NFR-004 | Degrade public content gracefully but fail booking closed when authoritative inventory or price is unavailable. | Dependency fault tests preserve safe browsing/contact and prevent quotes, holds, or charges based on untrusted data. |
| NFR-005 | Treat confirmed reservations, payment events, invoices, accepted terms, and allocations as zero-silent-loss records. | Backups, event replay/reconciliation, integrity checks, and tested restoration meet Lead Developer-approved RPO/RTO before launch. |
| NFR-006 | Monitor booking failures, stale sync, Stripe/webhook mismatches, email, auth abuse, jobs, invoices, backups, and client errors with actionable severity. | Alert routing, runbooks, evidence capture, guest communication, and closure tests pass without uncontrolled alert noise. |
| NFR-007 | Complete threat modeling, dependency/secret scanning, secure configuration review, authorization/rate-limit tests, webhook verification, and privacy review. | No unresolved critical/high security finding at release; threats include takeover, admin compromise, IDOR, price manipulation, replay, invoice exposure, malicious content, and access-instruction leakage. |
| NFR-008 | Minimize personal data and keep raw payment data with Stripe. | Data inventory maps category to purpose, access, processor, location, retention, deletion behavior, and lawful basis/consent decision. |
| NFR-009 | Make necessary booking/security/language/session storage independent of marketing consent; disable non-essential analytics until appropriate revocable consent. | Consent tests show reject/withdraw does not degrade browsing, booking, account, documents, or support; advertising trackers are absent at launch. |
| NFR-010 | Authenticate transactional email domains and operate bounce, complaint, retry, rendering, and delivery observability. | Production-readiness evidence distinguishes queued, sent, delivered where known, bounced, and failed; portal contains critical information. |
| NFR-011 | Separate development, private staging, and production credentials, data, Stripe modes, channel connections, email behavior, and analytics. | Environment tests prove non-production cannot charge, message real guests, mutate production inventory, expose production secrets, or be indexed. |
| NFR-012 | Use locale-aware display and property-timezone stay rules while storing unambiguous system timestamps. | DST, browser-timezone, arrival/departure, invoice, communication scheduling, and audit fixtures pass in French, English, and Spanish. |
| NFR-013 | Preserve API/job idempotence and auditable correlation for every sensitive or externally retried operation. | Duplicate/reordered request and event suites produce one intended business effect with traceable correlation. |
| NFR-014 | Prevent secrets, raw access codes, private calendar URLs, payment data, authentication codes, and excessive guest data from logs or client exposure. | Automated secret/log checks and manual review pass representative success and failure paths. |
| NFR-015 | Make content, provider data, and operational records portable enough to avoid irrecoverable vendor lock-in. | Feasibility review documents export, exit, backup, retention, and cost implications for each material provider. |

## 8. Edge cases and required recovery behavior

| ID | Edge case | Required outcome |
|---|---|---|
| EDG-001 | Two guests attempt overlapping dates. | Exactly one atomic allocation succeeds; the other receives fresh availability without a partial hold or charge. |
| EDG-002 | Hold expires during or before payment completion. | Inventory releases; late Stripe success is reconciled without double booking and may enter manual review rather than false confirmation. |
| EDG-003 | Stripe redirects before webhook processing. | Return page shows verification/processing until trusted server state becomes terminal. |
| EDG-004 | Duplicate, replayed, delayed, or out-of-order Stripe events. | Idempotent processing produces one monetary/reservation effect and preserves an auditable event history. |
| EDG-005 | Guest is charged but inventory confirmation fails. | Guest sees a safe pending/manual-review state; owner receives urgent work; refund or recovery follows documented procedure. |
| EDG-006 | Channel sync is stale, down, malformed, duplicated, or loops an exported event. | Questionable inventory closes; owner is alerted; last good state is labeled; retry and reconciliation do not create duplicates. |
| EDG-007 | Rate, fee, tax, availability, or terms change during booking. | Old quote/acceptance cannot be charged; input is preserved where safe; delta is explained and explicitly reaccepted. |
| EDG-008 | Invalid, expired, replayed, or brute-forced login/invite code. | Access fails generically without account/reservation enumeration; rate limits and security evidence apply. |
| EDG-009 | Customer books with a mistyped email or later changes email. | No unverified automatic linking; verified recovery and audited owner assistance are available. |
| EDG-010 | Fellow-traveler invite is forwarded, expired, or revoked. | Restricted access is denied or limited correctly and never exposes financial/account controls. |
| EDG-011 | Arrival instruction is compromised or changed near arrival. | Owner can revoke/replace immediately, affected guests are notified, portal updates, and old/offline artifacts are visibly stale where possible. |
| EDG-012 | Email is delayed, bounced, or permanently fails. | Delivery state is visible, retry/runbook applies, and critical information remains accessible in the portal or supported recovery channel. |
| EDG-013 | Invoice generation fails after payment. | Reservation/payment remain accurate; document work is queued and alerted; numbering integrity is not skipped or duplicated. |
| EDG-014 | Customer requests modification while dates or price change. | Request does not mutate confirmed inventory until owner decision and explicit customer acceptance; concurrency is rechecked. |
| EDG-015 | Customer closes account while invoices must be retained. | Account access ends; deletable data is removed/anonymized; statutory records remain restricted and explained. |
| EDG-016 | DST or browser timezone crosses stay dates or scheduled messages. | Nights remain based on `Europe/Paris` local dates; timestamps and message schedules remain unambiguous. |
| EDG-017 | Public content loads while booking dependencies fail. | Property/destination/legal/contact content remains usable; booking clearly fails closed without stale-free implication. |
| EDG-018 | Owner attempts a conflicting block, rule, content version, or refund twice. | Validation/idempotence prevents silent overwrite or duplicate effect and presents a resolvable conflict. |

## 9. Assumptions requiring feasibility validation

| ID | Assumption | Validation owner / evidence |
|---|---|---|
| ASM-001 | Airbnb and Booking.com are the external channels requiring coexistence. | Product Owner confirms channel inventory; owner supplies accounts/configuration. |
| ASM-002 | A viable channel integration can meet acceptable freshness, cost, and operational effort. | Lead Developer feasibility comparison; Product Owner/human approves product impact and material spend. |
| ASM-003 | Stripe supports the required branded flow, euro methods, refunds, reconciliation, and operator account. | Lead Developer spike in Stripe test mode plus operator onboarding evidence. |
| ASM-004 | One owner-administrator can meet published support and operational responsibilities. | Product Owner reviews workload, runbooks, and rehearsal results before launch. |
| ASM-005 | Selected auth, email, hosting/database, monitoring, PDF, and channel providers can meet security, recovery, data-location, portability, and cost needs. | Architecture/feasibility review and vendor decision records. |
| ASM-006 | No unverifiable legacy customer, payment, or invoice dataset needs migration. | Owner signs migration inventory; authoritative future bookings/blocks are reconciled separately. |
| ASM-007 | Full trilingual editorial and operational review capacity is available for launch and ongoing changes. | Product Owner names reviewers and publishing ownership for French, English, and Spanish. |

## 10. Required authoritative inputs

| ID | Input | Blocks |
|---|---|---|
| INP-001 | Capacity, rooms, beds, layouts, amenities, physical access, parking, travel, and restrictions. | Accurate content, suitability, availability validation, and high-fidelity approval. |
| INP-002 | Rights-cleared professional photography, captions, brand source files, and media approvals. | Premium high-fidelity and production public experience. |
| INP-003 | Approved French source copy plus reviewed English and Spanish translations. | Trilingual content acceptance and production launch. |
| INP-004 | Rates, fees, taxes, discounts, stay limits, horizon, lead time, arrival/departure rules, and buffers. | Quote, availability, booking, and commercial tests. |
| INP-005 | Cancellation, refund, no-show, modification, damage-protection, house-rule, and access policies. | Terms, checkout, request/refund workflow, and launch. |
| INP-006 | Operator identity, registration, tax/invoice details, required wording/numbering, retention, insurance, and tourism obligations. | Legal pages, invoicing, payment readiness, and launch. |
| INP-007 | Owner contact channels, realistic response commitments, support escalation, arrival, self-check-in, backup access, safety, and emergency procedures. | Contact, communications, welcome package, and operational acceptance. |
| INP-008 | Airbnb/Booking.com configuration, channel credentials/feeds, authoritative future reservations/blocks, and opening-calendar sign-off. | Channel integration, migration, and go-live. |
| INP-009 | Genuine review sources and publication permissions. | Social proof; absence does not block booking if a truthful empty state is accepted. |
| INP-010 | Budget, desired timeline, and approval thresholds for recurring provider spend/lock-in. | Feasibility tradeoffs, roadmap, and vendor selection. |

## 11. External dependencies

| ID | Dependency |
|---|---|
| DEP-001 | Qualified French legal, tax, accounting, privacy, tourism, and insurance review. |
| DEP-002 | Approved production Stripe account, webhook configuration, keys/secrets, and successful test-mode rehearsal. |
| DEP-003 | Feasibility and procurement of authentication, email, hosting/database, monitoring, PDF, and channel-integration services. |
| DEP-004 | Trilingual content and professional property photography. |
| DEP-005 | Reconciled production inventory and verified channel connections. |
| DEP-006 | Domain/DNS, email-domain authentication, secret management, monitoring, backup/restore, incident, and rollback readiness. |
| DEP-007 | Named ongoing owners for commercial configuration, content/localization, guest support, channel reconciliation, accounting, and technical operations. |
| DEP-008 | Human approval at low-fidelity, high-fidelity, executable walking-skeleton, and go-live gates. |

## 12. Explicit exclusions

| ID | Excluded from launch |
|---|---|
| EXC-001 | Multi-property guest UX. |
| EXC-002 | Native guest or owner mobile applications. |
| EXC-003 | Loyalty points, gift cards, public coupons, referral rewards, and flash-sale mechanics. |
| EXC-004 | Opaque demand-based dynamic pricing. |
| EXC-005 | Live chat and unsupported 24/7 concierge claims. |
| EXC-006 | Complex staff permissions, housekeeping staff portal, task marketplace, or workforce management. |
| EXC-007 | Autonomous price-affecting reservation changes or refunds. |
| EXC-008 | Automatic customer-account creation from bare OTA calendar events. |
| EXC-009 | Runtime machine translation or partial launch localization. |
| EXC-010 | Fabricated reviews, scarcity, discount, accessibility, parity, or lowest-price claims. |
| EXC-011 | Separate pre-payment eligibility/personal-circumstance questionnaire. |
| EXC-012 | Deposits, installments, or scheduled balance collection until separately specified and accepted. |
| EXC-013 | Broad marketing blog/content-farm obligation; only useful owned destination content is required. |

## 13. Risks and required mitigations

| ID | Risk | Required mitigation / decision owner |
|---|---|---|
| RSK-001 | iCal latency or failed synchronization causes double booking. | Prefer better channel integration; freshness threshold, fail-closed sales, conflict alerts, buffers where approved, and manual reconciliation. Lead Developer + Product Owner. |
| RSK-002 | Stripe money and local inventory diverge. | Atomic holds, verified idempotent webhooks, reconciliation jobs/work queue, urgent alert, tested refund/recovery. Lead Developer. |
| RSK-003 | Missing or incorrect rates, policies, tax, invoice, or legal facts create misleading or unlawful booking. | Configuration completeness gate, professional review, effective dating, preview/tests, booking disabled until complete. Product Owner + owner/professional adviser. |
| RSK-004 | Account takeover or authorization flaw exposes reservations, invoices, or arrival instructions. | Passwordless controls, MFA for owner, fresh verification, rate limits, IDOR tests, session revocation, threat-model gate. Lead Developer + QA. |
| RSK-005 | Email failure prevents account or arrival access. | Domain authentication, delivery observability/retry, portal source of truth, supported recovery contact, offline essentials. Lead Developer + owner. |
| RSK-006 | Owner workload cannot sustain support, localization, reconciliation, or content freshness. | Named ownership/cadence, realistic response promise, rehearsal, alerts, operational dashboard, staged scope. Product Owner. |
| RSK-007 | Insufficient photography/content undermines premium trust. | Shot list and content inventory immediately; real approved assets before walking-skeleton approval and production. Product Owner + designer. |
| RSK-008 | Sensitive address/access information leaks through logs, caches, downloads, invites, or old messages. | Time-gating, authorization, redaction, revocation, safe logging/caching, expiry, security testing. Lead Developer + QA. |
| RSK-009 | Vendor lock-in or recurring costs exceed the project tolerance. | Feasibility comparison, export/exit plan, cost disclosure, human approval of material spend. Lead Developer + human. |
| RSK-010 | Recovery exists only on paper. | Timed restoration, Stripe reconciliation, channel outage, email failure, and access-instruction exercises block launch until passed. QA + Lead Developer + owner. |
| RSK-011 | Trilingual parity degrades after launch. | Publishing completeness gate, named reviewers, translation status/versioning, locale regression tests. Product Owner + content owner. |

## 14. Cross-cutting acceptance and release gates

| ID | Acceptance outcome |
|---|---|
| ACC-001 | In French, English, and Spanish, a guest can complete public discovery → live availability → transparent quote → checkout acceptance → Stripe payment → server-confirmed reservation without prior account creation. |
| ACC-002 | Unavailable, stale, conflicting, expired, declined, abandoned, delayed, duplicate, refunded, and recovery states are safe, understandable, accessible, and covered by automated or reproducible tests. |
| ACC-003 | A verified customer can securely use reservation history, correct financial documents, requests, restricted sharing, and correctly released welcome information without accessing another customer's data. |
| ACC-004 | The owner can operate calendar/inventory, channels, reservations, pricing/rules, content, communications, payments/invoices, incidents, audit, and urgent mobile tasks. |
| ACC-005 | External-channel failures do not silently expose questionable dates as available and cannot overwrite a confirmed stay. |
| ACC-006 | Critical journeys meet WCAG 2.2 AA with manual evidence and the defined browser/device matrix; no critical/high accessibility defect remains. |
| ACC-007 | Security/privacy release evidence is complete; no critical/high security defect remains; Stripe, identity, access instructions, invoices, and personal data meet their boundaries. |
| ACC-008 | Production monitoring, email, backups/restoration, event replay/reconciliation, incident response, manual continuity, and rollback are exercised successfully. |
| ACC-009 | All mandatory real content, photography, policies, commercial configuration, legal/accounting dependencies, and trilingual variants are approved; no publishable fact is invented. |
| ACC-010 | The production opening calendar is reconciled and signed off; end-to-end test bookings cover channel, quote, hold, Stripe, account, invoice/receipt, communications, and welcome access. |
| ACC-011 | Go-live has no unresolved critical/high defect. Accepted medium/low defects have Product Owner disposition, owner, target date, and no hidden launch-critical effect. |
| ACC-012 | Post-launch heightened monitoring reviews bookings, channel freshness, payments, email, account access, support, analytics integrity, and guest feedback daily for an agreed period before scope expansion. |

## 15. Proposed milestone mapping

The Product Owner owns final milestone scope after cross-functional feasibility review. The following is the Business Analyst recommendation.

| Milestone | Demonstrable outcome | Primary requirements |
|---|---|---|
| M0 — Feasibility and PRD baseline | Inputs/dependencies register, provider/channel decisions, architecture review, acceptance mapping, and approved PRD. | `ASM-*`, `INP-*`, `DEP-*`, `RSK-*`, `CON-*` |
| M1 — Experience direction and walking skeleton | Trilingual IA, low/high-fidelity reviews, representative real content, mocked end-to-end states, executable booking/account/channel skeleton, and human approval. | `FUN-001`–`FUN-010`, `FUN-017`, `FUN-020`–`FUN-025`, `FUN-029`, `FUN-042`, `FUN-051`, `ACC-001`–`ACC-003` |
| M2 — Trusted discovery and availability | Premium public experience, real content/media, live calendar, quotes, rule explanations, and safe channel freshness. | `FUN-001`–`FUN-019`, `NFR-001`–`NFR-004`, `ACC-001`, `ACC-005`, `ACC-006` |
| M3 — Direct booking and payment | Atomic holds, Stripe, confirmations, terms, communications, failures, reconciliation, refunds, and request foundations. | `FUN-020`–`FUN-028`, `FUN-036`, `FUN-046`–`FUN-048`, `EDG-001`–`EDG-007` |
| M4 — Customer stay experience | Passwordless account, history, documents, sharing, welcome, arrival, post-stay, privacy requests, and review collection. | `FUN-029`–`FUN-050`, `EDG-008`–`EDG-016`, `ACC-003` |
| M5 — Owner operations and channel integrity | Dashboard, calendar, reservations, rules/content, payments/invoices, channel health, audit, exports, and continuity. | `FUN-011`–`FUN-015`, `FUN-026`–`FUN-027`, `FUN-038`–`FUN-041`, `FUN-051`–`FUN-058`, `ACC-004`–`ACC-005` |
| M6 — Production hardening and launch | Migration/reconciliation, security, accessibility, performance, privacy, recovery, monitoring, operational rehearsal, go/no-go, rollback, and heightened monitoring. | `NFR-*`, `EDG-*`, `DEP-*`, `RSK-*`, `ACC-006`–`ACC-012` |

## 16. Traceability check

- Goals are mapped to measurable launch outcomes in `GOL-*` and `ACC-*`.
- Every stakeholder has at least one journey or operational responsibility in `JRN-*`.
- Every journey is covered by one or more `FUN-*` requirements.
- Functional requirements define observable acceptance evidence rather than implementation-only intent.
- Quality, security, privacy, performance, reliability, portability, accessibility, and localization are explicit in `NFR-*`.
- Known failure modes are explicit in `EDG-*` and risks in `RSK-*`.
- Unresolved facts are not silently assumed: they are listed in `ASM-*`, `INP-*`, and `DEP-*`.
- Confirmed launch exclusions are explicit in `EXC-*`.
- No requirement imports the obsolete no-customer-account MVP assumption.

