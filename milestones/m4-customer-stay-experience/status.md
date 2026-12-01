# M4 — Customer stay experience

Updated: 2026-11-04  
State: `active`

M4 is starting after M3 production-foundation/compliance completion. The implementation remains local/test-only. M3 privacy, retention, police-form and access-release services are the current backend baseline; M2 Beds24 authority boundaries remain unchanged.

See [`kickoff-plan.md`](./kickoff-plan.md) for the work packages, boundaries and exit evidence.

## Progress

- Financial-document projection distinguishes booking confirmation, unconfigured payment receipt and legally gated invoice states; it is reservation-scoped and audited.
- Customer account now exposes redacted traveler-form readiness in FR/EN/ES, including completion counts and protected-access messaging.
- Structured modification/cancellation requests and owner review statuses are persisted and audited.
- Restricted traveler invitations support expiry/revocation and expose itinerary-only permissions without billing, profile, payment or mutation access.
- New local migration: `016_m4_requests_sharing.sql`.
- Verification so far: focused service/frontend suites pass; the complete local identity + walking-skeleton regression is 112/112 with loopback binding enabled. No production deployment or provider write was performed.
