# Chez Nours — M1 component behavior

Status: low-fidelity review baseline

## Specification rule

Each component must define anatomy, default/loading/empty/error/disabled/success states, responsive behavior, keyboard and focus behavior, accessible name/status behavior, required contract fields, and prohibited client data.

## Public/content

| Component | Responsibility | Critical behavior |
|---|---|---|
| `PublicHeader` | Primary navigation, account, booking, locale | Reflows without hiding booking/account; menu is keyboard operable; current route exposed |
| `LocaleControl` | FR/EN/ES route/state preservation | Full names available to assistive tech; no guessed change inside live Stripe session |
| `ThresholdHero` | One-time identity gesture and property evidence | Shot placeholder now; final real image keeps meaningful crop; peak mask is progressive enhancement |
| `AvailabilityEntry` | Arrival and departure dates | Calendar selection; quote beside the calendar; traveller count and booker nationality at booking validation, with names required for non-French bookers |
| `PropertyEvidence` | Rooms, sleeping, equipment, access facts | Separates verified facts from missing facts; no decorative card grid requirement |
| `ShotFrame` | Media requirement placeholder | Labels required shot/aspect/caption; never mistaken for real property image |
| `RestrictionSummary` | Capacity and key restrictions | Prominent, plain language, contact path; not a personal questionnaire |

## Booking/customer

| Component | Responsibility | Critical behavior |
|---|---|---|
| `DateRangeControl` | Date selection and reasons | Keyboard grid plus list/direct-date alternative; unavailable reasons from server |
| `QuoteBreakdown` | Itemized total and validity | Line items reconcile; changed/expired states explicit; no late mandatory fee |
| `BookingProgress` | Real progress only | Never treats Stripe return as confirmation; labels remain meaningful in three locales |
| `HoldExpiry` | Calm 30-minute status | Announces start, useful warning, expiry; not every second; retry revalidates |
| `TermsAcceptance` | Explicit versioned acceptance | Unchecked by default; linked terms/rules; errors associated and summarized |
| `PaymentVerification` | Returned/processing/confirmed/recovery | Live changes are restrained; terminal next action; no false success |
| `OtpChallenge` | Passwordless access | Supports paste/autofill; non-enumerating; resend/expiry clear; no forced split inputs |
| `ReservationHeader` | Stable stay/status summary | Remains available across chronology, documents, requests, and welcome |
| `StayPhaseNavigation` | Before/arrival/during/departure/after | Current phase clear; does not hide stable financial/contractual information |
| `DocumentList` | Typed financial artifacts | Confirmation, receipt, specimen, invoice, credit, refund labels never conflated |
| `RequestTimeline` | Modification/cancellation workflow | Request does not imply applied change; revised terms require acceptance |
| `SensitiveReleaseNotice` | Explain locked access | Server omits secret; UI explains general timing/condition without teasing hidden values |
| `OfflineArtifactStatus` | Download freshness | Shows generated time/version/staleness and that portal is authoritative |

## Owner

| Component | Responsibility | Critical behavior |
|---|---|---|
| `OperationalAlertQueue` | Prioritized actionable work | Alerts before vanity metrics; severity plus next action; mobile usable |
| `TodayTimeline` | Arrivals/departures/preparation/holds | Source/status labels and factual times; no color-only meaning |
| `SourceCalendar` | Unified month view | Keyboard operable; direct/external/block/hold/buffer/conflict distinguished by label/shape |
| `CalendarList` | Accessible responsive alternative | Same authoritative events and actions as month view |
| `SyncHealth` | Last attempt/success/freshness | Never claims real-time; stale state fails closed and links to reconciliation |
| `WorkItem` | Payment/inventory/document/access exception | Evidence, status, owner action, reason, audit; duplicate action disabled |
| `LocaleCompleteness` | Trilingual publication gate | Missing critical locale blocks publish; compact comparison on mobile |
| `AuditReference` | Explain sensitive mutation history | Actor/time/reason/reference, secrets redacted |

## Cross-cutting

- `Alert`: contextual state with heading, explanation, optional action; not a decorative banner.
- `ErrorSummary`: linked field errors, programmatically focused after failed submit.
- `LoadingPlaceholder`: preserves layout and has one useful accessible status.
- `EmptyState`: explains why empty and offers the next available action.
- `PartialDataNotice`: names unavailable portion and freshness; never presents stale as live.
- `FreshnessStamp`: absolute last-success information with locale-aware display.
- `ProtectedContent`: server-filtered projection; no secret in DOM, CSS, accessibility tree, or preload.
- `ReviewFixture`: permanent visual and accessible label for synthetic values.

## Focus and responsive rules

- Focus ring must remain visible against every semantic state and not be clipped.
- Overlays are avoided for core journeys; any dialog traps focus and restores it correctly.
- At 320px, content reflows in one column; owner calendar uses list view rather than horizontal page scrolling.
- Touch targets are at least 44×44 CSS pixels where controls permit.
- Reduced motion disables non-essential transitions and smooth scrolling.

