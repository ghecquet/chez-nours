# Chez Nours — information architecture

Status: M1 low-fidelity review candidate

## Public

```text
Home
├── The duplex
│   ├── Spaces and room facts
│   ├── Sleeping arrangements
│   ├── Amenities
│   ├── Restrictions
│   └── Physical access facts
├── Gallery
├── Cauterets
│   ├── Seasonal activities
│   └── Travel context
├── Practical information
│   ├── Approximate location
│   ├── Travel and parking
│   ├── Check-in/out
│   ├── FAQ
│   └── Contact and support expectations
├── Reviews or truthful empty state
├── Availability and booking
│   ├── Dates and guests
│   ├── Itemized quote
│   ├── Booker and terms
│   ├── Stripe transition
│   ├── Payment verification
│   └── Confirmation or recovery
├── Customer access
└── Locale-specific legal pages
```

Header priority: duplex, Cauterets, practical information, availability, account, locale. Lower-frequency content may be grouped; availability and account remain direct.

## Customer

```text
Sign in by email code
└── Reservations
    ├── Upcoming / active / canceled / past
    └── Reservation detail
        ├── Stable summary and status
        ├── Before the stay
        ├── Arrival
        ├── During the stay
        ├── Departure
        ├── After the stay
        ├── Documents and terms
        ├── Communications
        ├── Requests
        └── Restricted traveler sharing
```

Financial and contractual facts remain directly available from reservation detail; the chronology does not bury them.

## Owner

```text
MFA sign-in
└── Operations
    ├── Alert-first dashboard
    ├── Unified calendar / list
    ├── Reservations and customer context
    ├── Exception queues
    │   ├── Payment and inventory
    │   ├── Financial documents
    │   ├── Communications
    │   ├── Channel conflicts
    │   └── Arrival access
    ├── Rates, rules, fees, taxes, policies
    ├── Trilingual content publishing
    ├── Channel health and reconciliation
    ├── Turnover and exports
    ├── Audit
    └── System health
```

Mobile owner priority: urgent alerts, today, reservation lookup, guest contact, blocks, and incident actions. Dense pricing and publishing may recommend a larger screen but must remain readable.

## Cross-surface navigation rules

- Locale change preserves the current route and safe journey state where the contract permits it.
- Locale never changes a live Stripe session by inference.
- Guest and owner spaces are visually and semantically distinct; public navigation is not copied into the owner workspace.
- “Back” never silently discards an active hold, accepted change, or unsaved owner configuration.
- Account and welcome links never disclose whether a reservation exists before verification.
- Exact address and access information never appears in public navigation, metadata, search, previews, or unreleased client payloads.

## Prototype map

| Prototype route | Review purpose |
|---|---|
| `#home` | Public hierarchy, hero threshold, availability entry, property evidence |
| `#property` | Shot plan, sleeping/restriction/access fact structure |
| `#availability` | Date range, availability reasons, list alternative, quote |
| `#quote` | Changed quote, line items, terms acceptance, hold transition |
| `#payment` | Stripe transition, processing, confirmed, manual review |
| `#signin` | Passwordless email/code and recovery states |
| `#account` | History, active reservation, document and request access |
| `#welcome` | Locked/released/offline/help and stay chronology |
| `#owner` | Alert-first dashboard and daily operations |
| `#owner-calendar` | Calendar/list, source freshness, stale sync, exception |
| `#states` | Loading, empty, partial, error, disabled, success examples |

