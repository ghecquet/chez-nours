# Chez Nours — Frontend Designer feasibility review

Date: 2026-10-29  
Role: Frontend Designer  
Gate: M0 cross-functional feasibility review  
Status: feasible, conditional on authoritative content, real media, and contract-backed state coverage  
Authority: `requirements.md`; existing `docs/design-mvp.md` and `app/` are exploratory evidence only

## 1. Verdict

The approved product is design-feasible across public discovery, direct booking, passwordless customer access, personalized stay support, and owner operations. The design risk is not the number of screens by itself. It is maintaining one coherent and trustworthy experience while the product moves between four different modes:

1. emotional property discovery;
2. precise inventory, price, terms, and payment decisions;
3. protected personal stay information;
4. dense owner operations and exception recovery.

These modes should share tokens, language principles, state semantics, and interaction behavior without being forced into one visual density. Public pages may be atmospheric; booking must become progressively quieter and more explicit; the customer portal should organize the stay by time; the owner workspace should prioritize operational risk over brand theatre.

No approved requirement is incompatible with a premium experience. M1 design should proceed only with representative real property facts and photography, a contract-faithful state vocabulary, and French/English/Spanish content long enough to expose layout risk. Final production implementation remains prohibited until the walking-skeleton approval gate (`CON-016`, `DEP-008`).

## 2. Subject, audience, and primary design job

**Subject:** a warm independent duplex in Cauterets, represented by a protective family-of-bears mark under a three-peak roofline.

**Audience:** couples, families, and small groups choosing a trusted mountain base; returning bookers preparing for a stay; and one owner-administrator operating the service (`STK-001`–`STK-004`).

**Primary design job:** turn the feeling of a cared-for private mountain home into enough factual confidence that a guest can choose, pay, arrive, and recover from problems without losing trust (`GOL-001`–`GOL-005`).

The identity should communicate protection, togetherness, place, and preparedness. It should not make the site childish, turn the bear motif into decorative mascots, imitate hotel formality, or use generic “luxury” signals in place of property evidence (`CON-002`, `FUN-002`, `EXC-010`).

## 3. Frontend-design two-pass direction

### 3.1 Pass one — initial plan

#### Initial palette

| Token idea | Value | Intended role |
|---|---:|---|
| Warm paper | `#F4F0E7` | Main public canvas |
| Deep cocoa | `#3F2C24` | Type and primary actions |
| Bear chestnut | `#93613F` | Brand accent |
| Soft caramel | `#C79B77` | Secondary brand tone |
| Snow | `#FCFBF7` | Raised reading surfaces |
| Forest | `#345548` | Positive/available state |

#### Initial type and layout

- a high-contrast editorial serif for public headings;
- a neutral sans serif for forms and applications;
- cream canvas, large property image, rounded booking panel, and three-card content sections;
- serif headline with a short emotional phrase and a chestnut call-to-action.

```text
┌──────────────────────────────────────────────────────────┐
│ Logo       Property  Cauterets  Practical   [Book]       │
├──────────────────────────────┬───────────────────────────┤
│ Large serif promise          │ Rounded property image    │
│ Supporting copy              │                           │
│ [Dates] [Guests] [Search]    │                           │
├──────────────────────────────┴───────────────────────────┤
│ [Card]              [Card]              [Card]           │
└──────────────────────────────────────────────────────────┘
```

### 3.2 Critique against the brief and skill

The initial plan is legible but insufficiently specific. It reproduces a common generated hospitality pattern: warm cream, high-contrast serif, brown/terracotta accent, rounded floating panel, and equal promotional cards. It could advertise a vineyard, skincare brand, restaurant, or any boutique rental. It also uses the existing exploratory prototype's most generic decisions rather than learning from them.

Specific corrections:

- **Remove the fashion-luxury serif assumption.** The property is warm and independent, not a perfume or palace. Explore a text-informed, low-contrast literary face for public narrative and a humanist interface face, both with complete French/English/Spanish glyphs, rather than an exaggerated editorial contrast.
- **Do not make cream the entire identity.** Preserve the real brand palette, but add a restrained mineral blue derived from Cauterets sky, water, and winter shadow. Use cream as material, not as a universal background wash.
- **Replace the card grid with spatial evidence.** Rooms, sleeping arrangements, restrictions, and location should use photography, captions, plans, and factual bands. Cards remain only where they encode discrete objects or actions.
- **Spend the memorable gesture once.** Derive the home hero's crop/alignment from the logo's three-peak roofline. Do not repeat bear silhouettes, peaks, contour lines, or chalet motifs throughout the interface.
- **Separate atmosphere from operations.** Customer and owner tools retain the system but use quieter surfaces, stronger hierarchy, and fewer decorative treatments.
- **Remove template chrome.** Avoid tracked all-caps eyebrows, decorative numbering, gratuitous arrows, pill-shaped buttons everywhere, soft shadows on every surface, and scroll-reveal choreography.

### 3.3 Revised direction — “The mountain threshold”

The selected feasibility direction treats the website as a threshold between planning and being cared for at the property. The public hero is a large, honest property photograph framed once by a three-peak upper edge derived from the real mark. Below it, the availability entry reads as a solid architectural sill rather than a floating SaaS card. Subsequent sections move from atmosphere to evidence: spaces, sleeping, restrictions, place, then the total-price decision.

```text
Desktop public entry
┌──────────────────────────────────────────────────────────────────┐
│ Chez Nours      The duplex  Cauterets  Practical  FR EN ES Book │
├───────────────────────────────────────────╱╲────╱╲───────────────┤
│ A precise, property-specific statement   │ honest property photo │
│ Short factual support                    │ with one peak-cut edge │
│                                          │ and useful caption     │
├───────────────────────────────────────────┴───────────────────────┤
│ Arrival          Departure        Guests          Check dates     │
├──────────────────────────────────────────────────────────────────┤
│ Photo + room facts     sleeping plan     restrictions + access   │
│ Full-width narrative/evidence sequences; not identical cards     │
└──────────────────────────────────────────────────────────────────┘

Mobile public entry
┌──────────────────────────────┐
│ Chez Nours       FR ▾  Menu │
├───────────╱╲────╱╲──────────┤
│ honest property photograph  │
├──────────────────────────────┤
│ Property-specific statement │
│ factual support             │
│ Arrival                     │
│ Departure                   │
│ Guests                      │
│ [Check availability]        │
└──────────────────────────────┘
```

The peak cut is progressive enhancement: the photograph remains rectangular and meaningful if masking is unsupported or reduced for performance. It must never crop away room evidence or become a repeated decoration.

### 3.4 Revised token starting point

These are feasibility tokens for mock exploration, not an approved final design system.

| Token | Value | Use and constraint |
|---|---:|---|
| `snow-paper` | `#F7F5EF` | Quiet public reading surfaces, not every page |
| `pine-ink` | `#26322F` | Primary text and dark public sections; less reddish than the logo brown |
| `bear-chestnut` | `#87583D` | Brand/action accent; must pass contrast in actual pairings |
| `warm-caramel` | `#C69A76` | Illustration/supporting detail, not small text |
| `mineral-blue` | `#456773` | Place-specific counterpoint, focus/selected states after contrast testing |
| `clean-snow` | `#FFFDF8` | Forms, calendars, and protected reading surfaces |

Status colors require a separate accessible semantic scale and cannot be inferred from the brand palette. Source, status, urgency, and availability must always have text or icon labels (`FUN-052`, `NFR-001`).

Typography exploration should compare one low-contrast literary family for public narrative with one compact humanist interface family. Candidate evaluation—not selection—must cover:

- French and Spanish diacritics, punctuation, numerals, and currency;
- clarity at small sizes and zoom;
- variable/font-file cost and self-hosting rights;
- tabular figures for price/calendar operations;
- differentiation from the geometric wordmark without competing with it.

No mock should depend on a font whose license, glyph coverage, or performance delivery is unresolved (`NFR-001`, `NFR-003`, `NFR-015`).

## 4. Experience architecture

### 4.1 Public discovery and booking

Recommended public information architecture:

- Home: proposition, availability entry, strongest property evidence, stay fit, destination cue, genuine proof, direct-booking value.
- The duplex: spaces, room/sleeping plan, capacity, equipment, factual physical access, restrictions.
- Gallery: room-ordered, captioned, keyboard-operable media; destination imagery explicitly separated.
- Cauterets: seasonal activity and travel context tied to practical stay decisions.
- Practical information: approximate location, parking/travel, check-in/out, restrictions, FAQ, support expectations.
- Reviews: attributable evidence or a truthful empty state.
- Availability/booking: date range and quote; collect traveller count and booker nationality during booking validation, prioritizing France and Spain and conditionally requiring the traveller roster for non-French bookers.
- Contact, account access, and locale-specific legal pages.

This satisfies `FUN-001`, `FUN-003`–`FUN-010` without turning the header into a directory. Desktop navigation should expose the highest-value destinations and group the rest; mobile navigation must keep availability, account, locale, and help easy to reach.

Booking should feel like one continuous decision, not unrelated forms:

```text
Dates and guests → transparent quote → booker and terms → Stripe → verification → confirmed
         ↘ unavailable/contact       ↘ changed quote     ↘ recovery/manual review
```

The step indicator encodes real progress only. It must not imply that Stripe completion equals reservation confirmation (`FUN-017`–`FUN-025`, `EDG-003`–`EDG-007`). A persistent trip summary may be sticky on wide screens; on mobile it becomes a clearly labeled expandable summary, never a bottom overlay that obscures errors or keyboard focus.

### 4.2 Customer account and stay experience

The customer portal should organize information by the guest's stay phase rather than by backend nouns:

- **Before the stay:** actions, payment/document state, planning content, request status.
- **Arrival:** released access, arrival window, backup/help, offline essentials.
- **During the stay:** equipment, Wi-Fi, safety, local essentials, urgent help.
- **Departure:** checkout actions and instructions.
- **After the stay:** safe summary, financial documents, optional review, book again.

Upcoming, active, canceled, and past reservations remain available as explicit statuses (`FUN-032`, `FUN-042`–`FUN-050`). The time-based structure must not hide financial or contractual facts: reservation detail always provides a stable summary, terms, documents, communication history, and supported requests.

Sensitive content should be absent before release, not represented by blurred codes or enticing locked previews. The locked state explains when and under what general condition information becomes available without revealing the exact address or code (`FUN-043`, `RSK-008`). Downloaded essentials must display generated time, applicable stay, and staleness guidance because a download cannot be remotely revoked (`FUN-044`, `EDG-011`).

### 4.3 Owner workspace

The owner workspace should be visually related but intentionally more utilitarian:

- alert-first dashboard, arrivals/departures, active holds, preparation, and channel freshness;
- unified calendar/list switch with labeled sources and conflict states;
- reservation search and detail with protected customer context;
- exception queues for payment, invoices, communications, channel conflicts, and access incidents;
- rate/rule/policy configuration;
- trilingual content publication and translation completeness;
- exports, audit, and system health.

The dashboard is not a row of generic KPI cards. Start with actionable exceptions and today's stay operations; use counts only when they lead to the underlying work. On mobile, urgent tasks, reservation lookup, guest contact, owner blocks, and incident actions lead. Dense rate/content configuration may explicitly recommend a larger screen while remaining readable (`FUN-051`–`FUN-058`, `NFR-002`).

## 5. Required state coverage

M1 design artifacts must show or specify every applicable state below. A happy-path mock alone is not reviewable.

| Surface | Required states |
|---|---|
| Public content/media | default, image loading, missing/unpublished section, no genuine reviews, media failure with facts retained, locale incomplete in preview, public dependency partial outage |
| Availability | initial prompt, loading, available, partially available, unavailable with server reason, over-capacity, rule-restricted, stale/unsafe closed, dependency error, retry/contact path, selected range, range invalidated |
| Quote | calculating, complete itemized, expired, price/rule/terms changed, availability lost, booking disabled by missing configuration, retry while preserving safe input |
| Hold and Stripe transition | creating hold, active with calm expiry, redirecting, hold expired, checkout abandoned, browser returned, payment processing, declined, succeeded/confirming, confirmed, duplicate/late event, manual review |
| Passwordless access | email entry, code sent, resend wait, invalid, expired, rate limited, generic non-enumerating recovery, session list/revoke, fresh verification |
| Customer reservations | upcoming, active, canceled, past, empty history, loading, partial communication/document failure, structured request draft/submitted/approved/rejected/expired/awaiting acceptance |
| Financial documents | confirmation/receipt/specimen/invoice/credit/refund distinctions, generating, available, generation failed, corrected chain, unavailable pending professional configuration |
| Welcome/access | planning available, sensitive locked, prerequisites outstanding, released, delayed, replaced, revoked/compromised, offline artifact generated/stale, post-stay redacted |
| Shared trip | invitation sent, accepted, expired, revoked, forwarded/invalid, restricted view, no financial/action controls |
| Owner dashboard/calendar | loading, no events, current operations, active hold, source freshness, stale source, conflict, partial provider failure, manual review alert, duplicate action prevented |
| Owner configuration/publishing | draft, validation error, incomplete locale, preview, scheduled, published, concurrent edit, effective-date conflict, rollback, audited success |
| Global/system | offline or interrupted network where recoverable, unauthorized, forbidden object, maintenance/degraded mode, not found without data disclosure, reduced motion, zoom/reflow |

Status copy must name what happened, what remains true, and the next safe action. It must not use vague apologies or expose provider/technical vocabulary to guests. Owner views may use precise operational language where it supports resolution.

## 6. Responsive and trilingual feasibility

Full French, English, and Spanish parity is feasible if layouts are content-driven rather than label-width driven (`CON-003`, `FUN-008`–`FUN-010`). M1 must use representative long strings in all three languages, not translated after pixel-perfect French layouts.

Design rules:

- permit navigation and action labels to wrap or reflow; do not use equal-width tabs for translated prose;
- reserve at least 35% expansion in compact controls and test longer legal/payment/status messages directly;
- use locale-correct dates and unambiguous date ranges while retaining `Europe/Paris` stay authority;
- format euros consistently while keeping price line-item meaning translated;
- preserve current route and safe entered state on locale change; never switch locale mid-Stripe session by guessing;
- avoid text embedded in images and avoid uppercase transformations that mishandle language or become decorative chrome;
- verify line breaking, accents, screen-reader names, email/PDF rendering, metadata, and downloadable welcome content in every locale;
- allow the owner publishing view to compare locale completeness without placing three full editors permanently side by side on small screens.

Breakpoints should follow content failure, not device labels. Required review widths include 320px, a representative mobile, tablet/narrow desktop, standard desktop, and a wide display (`NFR-002`). The date range, quote summary, owner calendar/list, long translated error, document table, and welcome access panel are the breakpoint-defining components.

## 7. Accessibility expectations

WCAG 2.2 AA is feasible only if interaction models are chosen before visual polish (`NFR-001`, `ACC-006`). M1 specifications must include:

- visible, high-contrast focus that is not clipped by sticky regions;
- semantic landmarks, heading order, skip paths, and predictable focus after navigation/validation;
- calendar keyboard model plus an equally complete linear/list or direct-date alternative; no drag/swipe requirement;
- status, availability, source, and urgency conveyed through text/icon/shape, never color alone;
- error summary with linked fields, inline explanation, retained safe values, and live-region use limited to meaningful changes;
- hold timing announced at start, a useful warning point, and expiration—not every second;
- OTP paste/autofill support without forcing separated inaccessible inputs;
- payment verification that announces state changes without endless polling noise;
- sensitive locked/released changes communicated without exposing secrets in accessibility metadata;
- dialogs and drawers used sparingly with correct focus return; core flows must not depend on nested overlays;
- 200% zoom and 320px reflow without horizontal page scrolling; data-heavy owner surfaces provide a list alternative rather than shrinking unreadably;
- reduced motion, no autoplay dependency, controllable galleries, useful alt/captions, and decorative brand art excluded from the accessibility tree;
- accessible HTML as the primary account/welcome/financial representation, with PDFs as complementary artifacts.

## 8. Reusable design-system capabilities

The shared system should be organized by behavior, not a catalogue of identical cards.

### Foundations

- color and semantic status tokens, typography, spacing, layout grid, elevation only where hierarchy needs it;
- focus, motion, icon, media ratio/crop, responsive image, and content-width rules;
- localized number, money, date, date-range, time, duration, and relative-freshness formats.

### Public and content

- `PublicHeader`, `LocaleControl`, `AvailabilityEntry`, `PropertyEvidenceSection`, `RoomFactBand`, `SleepingPlan`, `MediaGallery`, `ReviewEvidence`, `RestrictionSummary`, `ApproximateLocation`, `ContactPath`, `SiteFooter`.

### Booking and customer

- `DateRangeControl`, `AvailabilityReason`, `GuestCount`, `QuoteBreakdown`, `QuoteChangeNotice`, `BookingProgress`, `HoldExpiry`, `TermsAcceptance`, `PaymentVerification`, `OtpChallenge`, `ReservationHeader`, `StayPhaseNavigation`, `DocumentList`, `RequestTimeline`, `InviteAccess`, `WelcomeSection`, `SensitiveReleaseNotice`, `OfflineArtifactStatus`.

### Owner

- `OperationalAlertQueue`, `TodayTimeline`, `SourceLabeledCalendar`, `CalendarList`, `SyncHealth`, `WorkItem`, `ReservationSearch`, `ConfigurationRevision`, `RuleConflict`, `LocaleCompleteness`, `PublicationHistory`, `AuditReference`, `TurnoverChecklist`.

### Cross-cutting

- `InlineStatus`, `Alert`, `ErrorSummary`, `LoadingPlaceholder`, `EmptyState`, `PartialDataNotice`, `Confirmation`, `RetryAction`, `FreshnessStamp`, `ProtectedContent`, and destructive-action confirmation with fresh-auth state.

Component specifications must define content anatomy, states, responsive behavior, keyboard/focus behavior, accessible name/status behavior, backend fields/reason codes, and what must never appear in client data.

## 9. Backend and data assumptions required by design

The design does not invent backend behavior. It requires the versioned contract to expose enough truth for approved states:

- stable localized-client reason codes for date, capacity, price, policy, freshness, and booking-configuration decisions (`FUN-014`–`FUN-019`);
- explicit quote line items, currency, validity, applied terms/rules, and change delta (`FUN-017`–`FUN-019`);
- hold expiry, server time or safe derived duration, payment observation, reservation state, and manual-review actionability (`FUN-022`–`FUN-026`);
- non-enumerating identity outcomes, resend timing, session/fresh-auth state, and server-filtered actor projections (`FUN-029`–`FUN-037`);
- precise financial-document type, status, chain, locale, generation failure, and authorization (`FUN-038`–`FUN-041`);
- welcome sections filtered server-side by authorization/release, release explanation, content version, download status, and revocation/replacement state (`FUN-042`–`FUN-045`);
- message intent and delivery facts without falsely claiming receipt (`FUN-046`–`FUN-047`);
- calendar source, allocation kind, sync last attempt/success, freshness, conflict, and allowed owner actions (`FUN-011`–`FUN-015`, `FUN-051`–`FUN-053`);
- content revision, translation completeness, publication/effective state, validation conflict, and audit reference (`FUN-054`–`FUN-057`).

Sensitive data must be omitted by the server before authorization/release; client hiding is not a design solution. The selected API error model must provide safe interpolation parameters so the UI can use reviewed trilingual language rather than backend prose.

## 10. Content and media critical path

The current brand JPEG is adequate to establish palette, protective family narrative, and the three-peak form. It is not adequate as a responsive production logo suite or as property evidence.

M1 needs, at minimum:

- vector or high-resolution transparent brand mark, wordmark, monochrome variants, safe area, and usage approval;
- authoritative capacity, room, bed, equipment, restriction, physical-access, parking, location, check-in/out, and support facts (`INP-001`, `INP-007`);
- a representative rights-cleared photo set: exterior/context where truthful, primary living space, kitchen/dining, every sleeping arrangement, bathroom, storage/equipment, relevant stairs/access constraints, view, and one seasonal Cauterets context (`INP-002`);
- captions and factual alt-text source notes; decorative media decisions are made in design, not by omitting source descriptions;
- representative approved French copy and human-reviewed English/Spanish variants for the homepage, one property section, booking restrictions, one error/recovery path, one customer reservation, and one welcome section (`INP-003`);
- representative rate/fee/term fixtures clearly marked as review data until authoritative (`INP-004`, `INP-005`);
- a genuine review fixture only if publication basis is confirmed; otherwise design the truthful empty state (`INP-009`).

Before photography, low-fidelity layouts may use neutral aspect-ratio frames labeled by required shot. High-fidelity direction and walking-skeleton approval must not use AI-generated or unrelated stock interiors as if they were Chez Nours. Such material would make the premium direction impossible to judge and conflict with `FUN-003`, `ACC-009`, and `RSK-007`.

## 11. M1 design artifacts and human review sets

### 11.1 Foundation artifacts under `design/`

After PRD baseline, the Frontend Designer should produce:

- `design/direction.md`: revised tokens, typography proof, logo/media behavior, voice, motion, anti-patterns;
- `design/information-architecture.md`: public/customer/owner maps and navigation rules;
- `design/state-matrix.md`: requirement-to-state coverage and fixture dependencies;
- `design/components.md`: behavior, anatomy, accessibility, and responsive rules;
- `design/content-media-checklist.md`: authoritative input ownership and shot/copy list;
- flow and mock artifacts using the repository's selected design format, with review decisions recorded durably.

### 11.2 Low-fidelity review gate

Use one coherent scenario in French with English/Spanish expansion samples. Review:

1. desktop and mobile home/discovery with availability entry;
2. property evidence, sleeping/restriction/access facts, and gallery behavior;
3. date/guest selection, unavailable reason, quote, changed quote, and terms acceptance;
4. Stripe transition and verification outcomes: processing, confirmed, expired, manual review;
5. OTP sign-in and reservation history/detail;
6. welcome planning, sensitive locked/released, emergency help, and offline state;
7. owner alert dashboard, unified calendar/list, stale sync, and payment/inventory exception;
8. navigation/locale behavior and representative loading, empty, partial, disabled, error, and retry states.

The low-fidelity human decision is about information hierarchy, flow, trust, state clarity, and responsive structure—not colors or decorative finish.

### 11.3 High-fidelity review gate

Use representative approved real photography and content. Review the same end-to-end scenario at fewer but decisive screens:

- home/discovery at desktop and mobile;
- property/room evidence and gallery;
- availability plus itemized quote;
- booker/terms and Stripe transition;
- processing, confirmed, and manual-review recovery;
- customer reservation and welcome locked/released;
- owner dashboard/calendar/exception detail;
- OTP, error summary, empty history, locale expansion, focus, reduced-motion, and high-zoom examples.

High-fidelity approval covers the unique visual direction, typography, media treatment, component hierarchy, content voice, responsive behavior, accessibility annotations, and all three locales. It does not approve invented facts or simulated integrations as production-ready.

## 12. Design decisions, objections, and blockers

### 12.1 Recommendations for Product Owner disposition

1. Adopt “The mountain threshold” as the M1 exploration direction, not as final visual approval.
2. Use the three-peak crop/alignment once as the memorable public gesture; prohibit a repeated bear/topographic/chalet decoration system.
3. Use Stripe-hosted Checkout as the M1 default unless embedded Checkout proves a material, accessible benefit. The branded return and recovery experience matters more than visually disguising the payment provider (`CON-005`, `FUN-023`–`FUN-025`).
4. Treat the customer portal as a stay-phase chronology and the owner workspace as alert-first operations; do not force public editorial layouts onto either.
5. Block high-fidelity and walking-skeleton visual approval until representative real photography/property facts and reviewed trilingual content exist (`INP-001`–`INP-003`, `RSK-007`).
6. Require missing critical translations to block publication; no silent fallback is acceptable on booking, legal, account, document, communication, or welcome surfaces (`FUN-008`, `FUN-009`, `RSK-011`).

### 12.2 Material objections

- Do not extend the exploratory rounded-card/cream/serif visual language into production without the critique above; it reads as a generic generated hospitality template.
- Do not center the public homepage on the brand illustration when guests still need real property evidence. The mark should identify the host promise; photography proves the stay.
- Do not build the visual calendar before agreeing on accessible keyboard and list/direct-date behavior.
- Do not show “real-time” or reassuring green availability when channel freshness is uncertain.
- Do not make payment processing look like confirmed booking, and do not hide manual review behind a generic error.
- Do not blur, mask, or preload sensitive address/access content before release.
- Do not design only the French happy path and retrofit English/Spanish later.
- Do not use a decorative premium layer to hide missing rates, restrictions, access facts, support expectations, or recovery instructions.
- Do not use identical card components for editorial evidence, transactional status, and operational alerts; hierarchy and behavior differ.

### 12.3 Current blockers

- representative property facts and real photography (`INP-001`, `INP-002`);
- reviewed representative French, English, and Spanish content and named ongoing reviewers (`INP-003`, `ASM-007`);
- stable contract/state fixtures for availability, payment recovery, identity, document, welcome release, and owner exceptions;
- authoritative commercial/legal/support inputs for final copy and financial-document meaning (`INP-004`–`INP-007`);
- performance budgets and concrete browser/assistive-technology matrix for final acceptance (`QAF-001`, `QAF-004`).

These blockers do not prevent PRD publication or low-fidelity structure work. They prevent trustworthy high-fidelity approval or production implementation of the affected surfaces.

## 13. Validation and handoff

### Completed

- applied the installed `frontend-design` process and performed the required two-pass self-critique;
- inspected the real Chez Nours brand asset and separated its useful identity cues from generic hospitality defaults;
- reviewed public, booking, Stripe recovery, passwordless account, financial-document, welcome, sharing, owner, publishing, and incident surfaces;
- specified state coverage, trilingual/responsive behavior, accessibility expectations, reusable system capabilities, backend assumptions, content/media needs, and both design review gates;
- traced recommendations and objections to `CON-*`, `FUN-*`, `NFR-*`, `EDG-*`, `INP-*`, `RSK-*`, and `ACC-*`.

### Assumptions retained

- the final brand direction may evolve once real property photography and source brand files arrive;
- the backend will provide server-authoritative states, stable reason codes, actor-filtered projections, and protected-content omission;
- M1 may use clearly marked review fixtures but cannot invent publishable property, commercial, legal, or support facts;
- the design format for rendered mocks will be selected after the PRD baseline without changing the approved review gates.

### Validation performed

- compared this plan against the authoritative requirements and cross-functional feasibility summary;
- checked the exploratory design and frontend only for reusable state/accessibility evidence and obsolete assumptions;
- inspected the 896 × 1200 brand JPEG at original detail;
- confirmed no application code, final mock, invented property claim, or new backend requirement was introduced;
- `git diff --check -- docs/feasibility/frontend-designer.md` passes.

### Remaining work and requested next action

The Product Owner should reconcile these recommendations with Lead Developer, Frontend Developer, Backend Developer, and QA objections; disposition the six design recommendations in the PRD; and publish the M0/M1 state and acceptance mapping. After the PRD baseline, the Frontend Designer can create the low-fidelity direction and state artifacts under `design/` for the first human mock review. Production implementation remains stopped until the later walking-skeleton approval gate.
