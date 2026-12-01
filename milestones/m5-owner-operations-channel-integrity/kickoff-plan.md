# M5 kickoff plan — owner operations and channel integrity

Date: 2026-11-04  
State: `active` — local/test-only; no production deployment or provider write.

## Outcome

Give the French-only owner workspace an alert-first operating surface for arrivals/departures, unified occupancy, reservations, payment/document exceptions, configurable rules/content, channel health, audit and export workflows, while keeping Beds24 the read-only external source of truth.

## Work packages

1. **Owner navigation and daily brief** — make arrivals, departures, alerts, holds, payments, communications and preparation state scannable on desktop/mobile.
2. **Unified calendar** — label direct reservations, Beds24/external occupancy, owner blocks, holds, buffers and conflicts by source and status, never by color alone.
3. **Reservation/customer context** — authenticated owner search/detail with minimized guest data, permitted actions, request history and access-readiness summary.
4. **Rules and content configuration** — extend versioned content/policy editing with validation, preview, effective state, rollback and audit references.
5. **Payments and documents** — expose Stripe exception/reconciliation state and the M4 financial-document gate without calling a specimen or unconfigured invoice a legal document.
6. **Channel health and continuity** — surface sync freshness, last good state, conflicts, retry/manual-review paths, backups/exports and fail-closed sales indicators.
7. **QA and handoff** — owner MFA/fresh-auth, redaction, responsive/accessibility, trilingual guest boundary, Beds24 read-only and recovery regression.

## Boundaries

- Owner interface remains French-only and requires password + TOTP with fresh verification for high-impact actions.
- Beds24 remains read-only; no channel block, rate or reservation write is implied.
- Stripe remains test/local-only; no live keys, public webhook or production deployment.
- Customer-facing data is minimized; default owner lists omit raw guest contact, police-form payloads, payment secrets and provider payloads.
- Any ambiguous channel/payment state remains visible as manual review and does not silently enable sales.

## Exit evidence

- Owner browser journeys cover alert acknowledgement, calendar source labels, reservation context, channel conflict/manual review, payment exception, content/config versioning and export/backup evidence.
- No unresolved High finding in owner authorization, IDOR, secret leakage, channel conflict or payment reconciliation paths.
- Complete local regression and independent QA pass; production remains explicitly gated.
