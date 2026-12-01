# M5 — Owner operations and channel integrity

Updated: 2026-11-04  
State: `complete` — local/test-only; no production deployment.

M5 starts after the accepted M4 traveler portal. Existing owner MFA/fresh-auth, alert, content, stay-policy, Stripe exception and Beds24 read-only foundations are the starting baseline. Implementation remains local/test-only.

See [`kickoff-plan.md`](./kickoff-plan.md) for scope, safety boundaries and exit evidence.

## Progress

- Added owner-authenticated, redacted reservation search/detail projections with dates, status, commercial summary, police-form counts and open-request counts; raw guest contact and police payloads remain excluded.

## Progress

The first bounded owner-workspace slice is implemented locally:

- The owner operations projection now includes an alert-first daily brief with open alert, stay-request and police-form counts, plus next arrival/departure context. Counts and dates are redacted operational metadata only.
- Reservations and holds render an explicit source/readiness label, with unknown values falling back to a review state rather than being inferred.
- The owner dashboard now presents the brief in French only and labels the synthetic fixture source clearly. No traveler PII or channel write capability was added.

Evidence for this slice:

- `node --check walking-skeleton/public/app.js`
- `node --test walking-skeleton/test/frontend-contract.test.mjs` (12/12)
- `node --test --test-name-pattern='owner operations exposes' spikes/m0/identity-local/test/service.test.mjs` (1/1)
- `git diff --check`

## Delivered slice — channel continuity

- Added a read-only owner calendar projection in `spikes/m0/channel-beds24/src/owner-calendar.mjs`.
- Calendar items are explicitly source-labelled (`DIRECT`, `HOLD`, `BEDS24`); overlap conflicts are visible, and unknown/stale channel state fails closed to `MANUAL_REVIEW` / `salesState: CLOSED`.
- Added fresh owner-authenticated endpoints: `GET /api/v1/owner/calendar` and `GET /api/v1/owner/continuity/export`. The export contains operational counts and health evidence only; it excludes guest contacts, provider payloads and secrets.
- Beds24 remains read-only: these endpoints consume the persisted sync projection and issue no provider requests or writes.
- Focused tests: `spikes/m0/channel-beds24/test/owner-calendar.test.mjs` (3/3 passing).
- Added the unified calendar panel to the French-only owner workspace. It shows the authoritative Beds24 source, direct/hold/channel occupancy, conflicts and the fail-closed commercial state.
- Added backend integration coverage for the authenticated calendar and evidence-only continuity export, including provider-field redaction.
- Full regression currently passes: `node --test spikes/m0/identity-local/test/*.test.mjs walking-skeleton/test/*.test.mjs` (114/114).
