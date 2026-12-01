# ADR-003 — Beds24 owns operational booking data

Status: accepted for the PostgreSQL rewrite
Date: 2026-11-05

## Decision

PostgreSQL stores Chez Nours site configuration only. Beds24 is the source of truth for operational accommodation data; Stripe is the source of truth for payment state.

PostgreSQL must not become a second reservation ledger. The new runtime must not persist guest PII, availability, rates, holds, reservations, payment amounts, or provider event payloads in PostgreSQL.

## PostgreSQL scope

Allowed:

- editable site copy and published content versions;
- property/room identifiers and non-secret integration settings;
- capacity, locale, release-window and feature configuration;
- owner access policy and notification configuration;
- secret references, never raw provider secrets.

Excluded:

- guest names, email, phone, nationality and traveller lists;
- booking, hold, quote, payment and refund records;
- Beds24 availability, rates and reservations;
- Stripe event payloads and payment amounts.

## Runtime consequences

1. Availability and quote reads come from Beds24.
2. A confirmed payment creates a Beds24 booking directly with a stable Chez Nours reference.
3. Webhook reconciliation reads Stripe and Beds24 by that reference; it does not create a second local booking record.
4. Idempotency uses the provider references. If a durable technical inbox is required, it must be a separate non-PII operational component and not part of the configuration database.
5. PostgreSQL migrations for `bookings`, `payment_transactions`, `holds`, `night_allocations`, `payment_events` and operational outbox tables are not part of the target runtime schema.

## Migration rule

The existing SQLite application remains disposable test evidence during the rewrite. No SQLite booking data is imported into PostgreSQL.
