# M4 kickoff plan — customer stay experience

Date: 2026-11-04  
State: `active` — local/test-only; no production deployment.

## Outcome

Deliver a complete authenticated traveler portal for confirmed stays: history and status, safe documents, police-form/access readiness, personalized trilingual welcome and arrival information, structured requests, privacy continuity, and post-stay review capture.

## Work packages

1. **Portal information architecture** — organize the account by stay phase while keeping reservation summary, status, documents, communications and requests discoverable.
2. **Reservation and document center** — distinguish confirmation, receipt, invoice and refund evidence; retain M3 terminology and authorization boundaries.
3. **Police-form and access readiness** — show per-traveler completion, remaining actions and release conditions without exposing protected data prematurely.
4. **Welcome and arrival experience** — extend the current protected welcome into structured before-travel, arrival, access, safety, local essentials, departure and help sections; preserve configurable M3 policy.
5. **Requests and sharing** — add modification/cancellation request history and a restricted fellow-traveler invitation/revocation seam without granting billing or mutation rights.
6. **Post-stay and privacy** — retain a safe stay summary, expire sensitive access, support review/private feedback consent, and carry forward export/closure controls.
7. **Trilingual/accessibility QA** — verify FR/EN/ES parity, responsive behavior, keyboard/focus states, redaction and cross-reservation authorization.

## Boundaries

- Beds24 remains read-only and authoritative for external availability.
- Stripe remains test/local-only; no live payment, public webhook or deployment.
- M3 access-release, retention, alert and audit rules are reused rather than duplicated.
- Owner UI remains French-only; guest-facing surfaces remain French, English and Spanish.
- No invoice is labeled legally unless the existing tax/numbering configuration gate is explicitly satisfied.

## Exit evidence

- Authenticated browser journeys cover upcoming, active, canceled and past stays, documents, police-form readiness, welcome release, requests, privacy and post-stay states.
- Sensitive access information is absent before release, after revocation/cancellation and after checkout.
- Invitee views are reservation-scoped and exclude billing, profile, payment and mutation controls.
- Full local regression and independent QA pass with no unresolved High findings.
