# M3 — Direct booking and payment

Updated: 2026-11-04  
State: `proposed`

M3 has started with an approved-scope kickoff plan. Implementation remains test-mode/local until the required commercial, legal and communications inputs are recorded. M2 is the accepted discovery/inventory baseline; Beds24 remains read-only and provider-neutral.

See [`kickoff-plan.md`](./kickoff-plan.md) for work packages, safety boundaries, required inputs and exit evidence.

## Compliance foundation progress

The first local/test-only production-foundation slice is implemented:

- `stay-access-policy.mjs` centralizes configurable release lead time (48h by default), Europe/Paris DST-safe timestamps, checkout expiry, cancellation/revocation precedence, and foreign-national police-form blocking.
- Customer welcome projection now uses this policy and exposes only redacted completion counts/status; the synthetic `forceRelease` capability cannot override cancellation, revocation, expiry, or incomplete foreign police forms.
- Migration `013_m3_stay_compliance.sql` adds encrypted police-form storage metadata, privacy-request records, and persisted stay-policy configuration (48h / six-month defaults).
- Authenticated customer and owner routes support police-form status/submission and owner validation. Submitted form payloads are encrypted at rest; audit events contain only reservation and traveller indexes.
- Owner alerts now persist with severity/status lifecycle, single-notification semantics, redacted context, fresh-AAL2 acknowledgement/resolution routes, and French owner-dashboard rendering.
- Customer privacy controls now support immediate marketing unsubscribe, traceable erasure/export requests, authenticated export without police-form payloads, and versioned FR/EN/ES site-copy publishing with optimistic version checks.
- Owner privacy review can mark requests in review/completed/rejected; completing an erasure request closes interactive customer access and revokes sessions while retaining records behind the statutory-retention gate.
- Stay policy, police-form, privacy, alert, and copy configuration are owner-gated and audited. The new migrations are `013_m3_stay_compliance.sql`, `014_m3_privacy_copy.sql`, and `015_owner_alerts.sql`.
- Compliance cleanup removes encrypted police-form payloads once their six-month retention date is reached while retaining only the redacted status/retention metadata needed for auditability.
- Focused verification: 23/23 identity/policy tests pass; full local identity + walking-skeleton suite passes 110/110; owner browser smoke passes; `git diff --check` is clean. HTTP bind tests are loopback/environment dependent and were included in the full run successfully.
