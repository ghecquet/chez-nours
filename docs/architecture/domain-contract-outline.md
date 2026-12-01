# Normative domain and replacement-contract outline

Status: **M0 normative outline; M1 must produce executable schemas**
Date: 2026-10-29
Supersedes as authority: exploratory `docs/openapi.yaml` and MVP token/domain assumptions
Authority: `requirements.md`, `prd.md`, ADR-001 through ADR-005

## Contract principles

1. One property is exposed at launch, but every authoritative record carries `propertyId` so the domain does not depend on a global singleton.
2. Stay nights are ISO local dates interpreted in `Europe/Paris`; events are ISO instants in UTC. The API never infers a stay date from a browser timezone.
3. Money is integer minor units plus ISO currency; launch currency is `EUR`. Floating point is forbidden for financial calculation.
4. Every externally retried command carries an opaque `commandId`/idempotency key and canonical request fingerprint. Reusing a key with a different fingerprint is a conflict.
5. Every response uses stable machine codes and structured data. French, English and Spanish prose is client/content-owned; provider prose is never the contract.
6. Public/client projections contain only necessary fields. Internal/provider payloads, secrets, private calendar URLs, OTPs, access codes and excessive PII never cross the boundary.
7. Contract schemas and events are versioned. Unknown enum values fail safely; additive evolution is preferred. Breaking changes require a new version and dual-read/transition plan.
8. Provider adapters are replaceable boundaries. Domain state never stores a provider response as the sole authoritative representation.

## Core aggregates and invariants

| Aggregate | Required records | Binding invariants |
|---|---|---|
| Property/content | property facts, localized version, media reference, publication | French source plus complete reviewed English/Spanish variants for critical publication; versioned and effective-dated |
| Inventory | allocation, external occupancy, owner block, preparation buffer | at most one active allocation per property/local night; every entry has kind/source; questionable authority closes booking |
| Quote | input, line items, total, rate/rule/tax/terms versions, expiry | deterministic arithmetic; all mandatory charges present; immutable once issued; expired/changed quote cannot be charged |
| Hold | quote reference, nights, expiry, status, provider-block state | all nights atomically allocated; fixed 30-minute expiry; no silent extension; retry creates a fresh revalidated hold |
| Reservation | customer link, stay, party count, quote/terms snapshots, state, source | confirmed only after verified server payment state and safe inventory; provider/channel records cannot overwrite it |
| Payment | Stripe session/payment/refund references, expected snapshot, state | browser return never confirms; provider events idempotent; mismatch becomes auditable manual review |
| Customer identity | internal customer ID, provider-subject mapping, verified emails, sessions projection | email is not primary key; no auto-link from unverified input; object authorization is local |
| Traveler grant | hashed token, intended verified subject/email, reservation, scope, expiry/revocation | single-use, exact binding, restricted fields/actions; provider invitation is not authorization |
| Document | reservation, type, immutable sequence/version, object digest/reference | issued legal artifacts immutable; correction uses linked successor/credit path; M1 specimens visibly non-legal |
| Welcome/access | content version, release/revocation policy, protected fields | evaluated at request time; sensitive fields absent before release and after revoke; cache/download boundaries explicit |
| Provider connection | provider/property mapping, cursor, health, last attempt/success, conflict | credentials server-only; cursor gaps/conflicts close affected booking; export/disconnect supported |
| Inbox/outbox/job | identity, schema, aggregate, attempts, lease, status, correlation | at-least-once safe; state + outbox atomic; duplicate business effects prohibited; exhausted work visible |
| Audit/manual review | actor, action/reason, object, before/after references, correlation, resolution | append-only evidence with minimized/redacted data; high-impact actions require current authorization/fresh proof |

## Required state models

Concrete M1 schemas must encode and test at least these transitions:

- Quote: `VALID → EXPIRED | SUPERSEDED`; changed price/availability/terms requires a new quote and acceptance.
- Hold: `CREATING → HELD → CHECKOUT_OPEN → EXPIRED | RELEASE_PENDING | CONFIRMED | MANUAL_REVIEW`; provider block ambiguity cannot reach Checkout.
- Payment: `NOT_STARTED → SESSION_CREATED → PROCESSING → SUCCEEDED | FAILED | EXPIRED | MANUAL_REVIEW`; refund is `REQUESTED → PENDING → SUCCEEDED | FAILED`.
- Reservation: `PENDING_PAYMENT → CONFIRMED → CHANGE_REQUESTED | CANCELLATION_REQUESTED → CANCELLED | COMPLETED`; owner requests do not mutate money/inventory without the required acceptance/provider outcome.
- Provider block: `REQUESTED → ACKNOWLEDGED → CANCEL_REQUESTED → CANCELLED`, with `AMBIGUOUS`/`CONFLICT` requiring reconciliation.
- Provider connection: `HEALTHY | STALE | DISCONNECTED | GAP | CONFLICT | RECONCILING`; only measured healthy/reconciled state can authorize instant booking.
- Identity/session: `CHALLENGE_ISSUED → VERIFIED | EXPIRED | LOCKED`; session `ACTIVE → REVOKED | EXPIRED`; owner action additionally requires current `aal2` and fresh authentication.
- Job: `PENDING → LEASED → SUCCEEDED | RETRY_WAIT | MANUAL_REVIEW | DEAD`; lease expiry permits safe reclaim.

Illegal transitions return stable conflict codes and never mutate partial state.

## Versioned HTTP/API surface for M1

M1 should materialize `/api/v1` JSON schemas for this minimum vertical slice. Names are normative intent, not an instruction to preserve exploratory paths.

### Public and booking

- `GET /api/v1/public/property?locale=` — published property/content projection and version.
- `GET /api/v1/availability?from=&to=&guests=` — local-night states, authority timestamp, booking-enabled decision and reason codes; no private source identifiers.
- `POST /api/v1/quotes` — validated stay/guest input to immutable itemized quote.
- `POST /api/v1/holds` — quote/acceptance/command to atomic local hold; may remain `CREATING` while provider block is established.
- `POST /api/v1/holds/{holdRef}/checkout` — server-created Stripe Checkout only when hold/provider/freshness gates pass.
- `GET /api/v1/booking-status/{opaqueRef}` — safe verification projection, polling bounds and next action.

### Customer/account

- `POST /api/v1/auth/customer/otp/start` and `/complete` — generic non-enumerating result; no account-existence field.
- `GET /api/v1/me/sessions`; `DELETE /api/v1/me/sessions/{sessionId}`.
- `GET /api/v1/me/reservations`; `GET /api/v1/me/reservations/{id}` — server relationship authorization.
- `GET /api/v1/me/reservations/{id}/documents/{documentId}` — authorized no-store download.
- `GET /api/v1/me/reservations/{id}/welcome` — release-policy projection, never merely client-hidden fields.
- invitation/request/email-change endpoints are specified before their M4 implementation, using the same authorization/error conventions.

### Owner

- `GET /api/v1/owner/operations` — alerts, arrivals/departures, holds, channel health and manual-review counts.
- `GET /api/v1/owner/calendar`; `GET /api/v1/owner/connections` — source-aware internal projections with secrets removed.
- `POST /api/v1/owner/reconciliation/{kind}` — fresh-auth, reasoned, idempotent command; never synchronous trust in provider completion.
- every high-impact mutation requires owner role, `aal2`, `authTime` within five minutes, CSRF/origin checks, command ID and audit reason.

### Provider callbacks and internal workers

- `/api/v1/webhooks/stripe`, `/identity`, `/channel/{provider}` accept raw authenticated provider requests only, persist an inbox identity, and return a minimal acknowledgement.
- Internal workers consume versioned inbox/outbox/job envelopes; they are not public browser APIs.

## Standard envelopes and codes

Every response includes `requestId`; command responses include `commandId`; asynchronous projections include a safe opaque reference and `updatedAt`. Errors use:

```json
{
  "error": {
    "code": "INVENTORY_AUTHORITY_STALE",
    "requestId": "opaque",
    "fieldErrors": [],
    "safeRetry": false
  }
}
```

Minimum stable codes:

- validation: `INVALID_LOCAL_DATE`, `INVALID_DATE_RANGE`, `GUEST_CAPACITY_EXCEEDED`, `STAY_RULE_NOT_MET`;
- quote/terms: `QUOTE_EXPIRED`, `QUOTE_SUPERSEDED`, `TERMS_REACCEPTANCE_REQUIRED`, `PRICE_CHANGED`;
- inventory/channel: `DATES_UNAVAILABLE`, `HOLD_CONFLICT`, `INVENTORY_AUTHORITY_STALE`, `CHANNEL_DISCONNECTED`, `CHANNEL_CONFLICT`, `BOOKING_TEMPORARILY_CLOSED`;
- payment: `PAYMENT_VERIFYING`, `PAYMENT_FAILED`, `PAYMENT_MISMATCH`, `PAYMENT_MANUAL_REVIEW`, `REFUND_PENDING`;
- identity/authorization: `AUTHENTICATION_REQUIRED`, `AUTHENTICATION_FAILED` (generic), `FRESH_AUTH_REQUIRED`, `NOT_FOUND` (including concealed unauthorized object), `RATE_LIMITED`;
- command/provider: `IDEMPOTENCY_CONFLICT`, `PROVIDER_RESULT_AMBIGUOUS`, `RECONCILIATION_REQUIRED`, `DEPENDENCY_UNAVAILABLE`.

Codes map to reviewed locale messages outside the domain. They must not reveal account/reservation existence or provider secrets.

## Event and job envelope

```text
eventId | eventType | schemaVersion | occurredAt | receivedAt
aggregateType | aggregateId | causationId | correlationId
provider + providerObjectId (server-only when applicable)
payload (minimal, typed, redacted)
```

Required normalized events include hold created/expired, provider block acknowledged/ambiguous/cancelled, Checkout created, Stripe event received, payment succeeded/mismatched/refunded, reservation confirmed, identity/session security event, message/document requested/completed/failed, channel reservation created/modified/cancelled, reconciliation mismatch/resolved, welcome release/revoke and audit alert opened/closed.

Provider payloads are retained only according to an approved data/retention policy; normalized state is never reconstructed from logs.

## Authorization matrix baseline

| Projection/action | Anonymous | Verified customer | Invited traveler | Owner | Provider/worker |
|---|---:|---:|---:|---:|---:|
| Public content/availability/quote | Yes | Yes | Yes | Yes | No |
| Create hold/Checkout | Yes with validated flow | Yes | No | Only explicit owner workflow | No |
| Own reservation/documents/profile | No | Relationship-scoped | No | Reasoned/audited support scope | Worker only by job capability |
| Itinerary/released welcome | No | Own reservation | Grant-scoped | Yes | Worker only by job capability |
| Billing, refunds, protected welcome config | No | Own read where allowed | No | Fresh-auth required for mutation | Narrow callback/job capability |
| Owner calendar/config/audit/reconciliation | No | No | No | Role + fresh auth where high impact | Narrow service capability |

Each endpoint must add field-level rules and negative IDOR tests. UI hiding is never authorization.

## Canonical fixture package

M1 must consolidate shared synthetic fixtures rather than import production data. At minimum:

- `Europe/Paris` one-property facts, representative French source plus English/Spanish variants;
- ordinary, leap-year and DST-adjacent stays; available/held/occupied/blocked/buffered/stale/conflicting nights;
- exact capacity and over-capacity, quote arithmetic, changed price/tax/terms and expiry;
- overlapping holds, ambiguous commit, provider block timeout/cancel ambiguity;
- all Stripe states including browser-before-webhook, duplicate/reordered/late/mismatch/refund;
- new/returning/closed customers, cross-customer access, OTP expiry/replay, revoked session, owner stale/fresh `aal2`, forwarded/revoked traveler grant;
- welcome locked/released/revoked and non-legal document specimen states;
- valid, duplicate, stale, malformed, looping, missing and conflicting channel events;
- secret-shaped, Unicode, oversized and injection-shaped values to prove redaction/escaping.

Every fixture declares schema version, clock, expected domain result and requirement IDs. M0 harness fixtures may be adapted only after review; they are not automatically normative.

## M1 contract exit

Before the executable skeleton is admitted to QA, this outline must become machine-validated request/response/event schemas with:

- compatibility and generated-type checks;
- one server and one client consumer using the same version;
- deterministic domain/contract fixtures across French, English and Spanish projections;
- authorization and redaction tests;
- explicit mock/provider adapter labels;
- a migration note from the exploratory contract;
- traceability from every skeleton endpoint/state to stable requirement IDs.
