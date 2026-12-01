# Chez Nours — M1 state matrix

Status: low-fidelity review baseline  
All prototype values are synthetic review fixtures.

| Surface | States required in M1 design | Prototype evidence | Contract/data dependency | Trace |
|---|---|---|---|---|
| Public content | default, media loading/failure, missing section, no reviews, partial outage | `#home`, `#property`, `#states` | locale/version, asset state, published sections | `FUN-001`–`FUN-010`, `NFR-004` |
| Availability | initial, loading, available, partially available, unavailable reason, capacity, rule restriction, stale fail-closed, dependency error, selected/invalidated range | `#availability`, `#states` | night state, reason code, freshness, safe next action | `FUN-011`–`FUN-016`, `EDG-001`, `EDG-006` |
| Quote | calculating, complete, expired, price/terms changed, availability lost, configuration incomplete | `#availability`, `#quote`, `#states` | line items, expiry, applied versions, delta | `FUN-017`–`FUN-019`, `EDG-007` |
| Hold | creating, active, warning, expired, released, retry | `#quote`, `#payment` | status, expiry, server time, opaque ID | `FUN-022`, `EDG-001`–`EDG-002` |
| Stripe/payment | redirecting, returned/processing, declined, abandoned, confirmed, duplicate/late, manual review, refunded | `#payment` state switcher | separate provider observation, hold, reservation, and work-item states | `FUN-023`–`FUN-027`, `EDG-003`–`EDG-005` |
| OTP/session | email entry, sent, resend wait, invalid, expired, rate limited, generic recovery, fresh verification | `#signin`, `#states` | challenge purpose, retry timing, non-enumerating result | `FUN-029`–`FUN-031`, `EDG-008`–`EDG-009` |
| Reservations | upcoming, active, canceled, past, empty, loading, partial documents/messages | `#account`, `#states` | actor-filtered reservation projection | `FUN-032`–`FUN-037` |
| Requests | draft, submitted, approved, rejected, expired, awaiting acceptance, changed inventory | `#account` | request status, revised quote/refund, acceptance expiry | `FUN-036`, `EDG-014` |
| Financial documents | specimen, receipt, invoice, credit note, refund evidence, generating, failed, corrected chain | `#account`, `#payment`, `#states` | legal type, immutable chain, locale, authorization | `FUN-038`–`FUN-041`, `EDG-013` |
| Welcome | planning available, sensitive locked, prerequisites, released, delayed, replaced, revoked, offline generated/stale, post-stay redacted | `#welcome` state switcher | server-filtered sections, release reason/time, version | `FUN-042`–`FUN-045`, `FUN-050`, `EDG-011` |
| Sharing | sent, accepted, expired, revoked, invalid, restricted projection | specified in `#account`; detailed in high fidelity | reservation-scoped grant, expiry, actor projection | `FUN-034`, `EDG-010` |
| Communications | queued, sent, delivered if known, bounced, failed, suppressed | `#account`, `#states` | honest delivery facts, template/locale | `FUN-046`–`FUN-048`, `EDG-012` |
| Owner dashboard | loading, no events, today, active/expired hold, urgent exception, partial provider failure | `#owner`, `#states` | alert priority, allowed action, freshness | `FUN-051`, `FUN-053` |
| Owner calendar | month/list, source labels, stale source, conflict, preparation buffer, duplicate action prevented | `#owner-calendar` | allocation kind/source, last attempt/success, conflict | `FUN-011`–`FUN-015`, `FUN-052` |
| Owner publishing | draft, incomplete locales, preview, scheduled, published, conflict, rollback | described in prototype owner navigation; detailed in high fidelity | revision, completeness, effective time, audit | `FUN-054`–`FUN-057` |
| Global | unauthorized, forbidden, not found without disclosure, degraded, offline/retry, reduced motion, 320px reflow | `#states`, responsive/reduced-motion CSS | safe problem code and retryability | `NFR-001`–`NFR-014` |

## State copy contract

Every state must answer, in this order:

1. What happened?
2. What remains true?
3. What can the person safely do next?

Guest messages do not expose provider codes, webhook terminology, database failures, or account existence. Owner messages may use operational terms when needed to resolve a work item.

