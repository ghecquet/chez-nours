# Chez Nours — Product Owner feasibility summary

Date: 2026-10-29  
State: cross-functional feasibility review complete and reconciled  
Authority: `requirements.md`

## Verdict

The approved product is feasible. Lead Developer, Frontend Developer, Backend Developer, and QA reviews agree on the product shape, primary risks, walking-skeleton boundary, and seven-milestone sequence.

The Frontend Designer review is complete using the installed `frontend-design` skill. The team agrees the product is design-feasible and recommends “The mountain threshold” for M1 exploration. The Product Owner dispositions and milestone baseline are recorded in `prd.md`.

The exploratory `app/`, `backend/`, and MVP documents remain useful evidence and fixture seeds. They are not a production foundation. In particular, the hash-based vanilla frontend, in-memory datastore, traveler-token access model, French-only API contract, fake providers, and draft database migration must not be promoted implicitly.

## Agreed technical direction pending spike evidence

- modular transactional application rather than premature microservices;
- transactional relational datastore with proven concurrent allocation and recovery;
- durable provider-event inboxes, application outboxes, idempotent background work, and reconciliation queues;
- pre-rendered French, English, and Spanish public routes plus protected customer and owner applications;
- stable server-authored codes and versioned contracts with shared deterministic fixtures;
- server-side authorization for customer, traveler, owner, provider, and background-worker projections;
- immutable financial-document storage and versioned trilingual content;
- provider-neutral channel boundary with an explicitly risk-controlled iCal fallback;
- production implementation remains prohibited until human approval of the executable walking skeleton.

## Architecture-blocking M0 spikes

1. Channel-manager/API access, event fidelity, freshness, cost, fallback, and exit path for Airbnb and Booking.com.
2. Atomic multi-night allocation, hold expiry, ambiguous-result recovery, migration, backup, and restoration on candidate datastores.
3. Full Stripe test lifecycle: frozen quote, Checkout, signature verification, replay/order/late events, refund, mismatch, and reconciliation.
4. Customer OTP plus owner MFA/fresh-authentication, session lifecycle, invitation, recovery, authorization isolation, and audit evidence.

The trilingual document/content pipeline and deployment/operations evidence may be completed inside the walking skeleton only if explicitly gated and never represented as production-ready beforehand.

## Product and human decisions to disposition

- Approve channel-provider cost/lock-in after the channel spike, or explicitly accept the weaker iCal fallback and its fail-closed behavior.
- Keep Cloudflare/D1 and managed PostgreSQL in comparison until concurrency and restore evidence exists.
- Limit launch to Stripe cards and supported wallets; delayed payment methods remain excluded because they conflict with the 30-minute hold without additional rules.
- Keep M1 publishing to a representative trilingual versioned slice; deliver full owner publishing in M5.
- Require representative approved photography and content before walking-skeleton approval.
- Treat skeleton invoices as non-legal specimens until professional invoice rules are approved.
- Review the proposed recovery starting point after provider costs are known: no silent acknowledged-record loss, database recovery point no worse than five minutes, and restoration of booking safety within four hours.

## QA acceptance decisions to bind in the PRD

- numeric mobile performance budgets and regression tolerance;
- recovery point/time, backup retention, restore scope, and reconciliation delay;
- channel cadence, freshness cutoff, safe-close behavior, and reconciliation expectation;
- dated browser/device/assistive-technology matrix;
- professionally validated invoice, privacy, retention, and sensitive welcome-field rules;
- communication retry/delivery semantics and owner support expectations;
- named French, English, and Spanish reviewers and publication fallback policy;
- alert severity, ownership, acknowledgement, and closure targets;
- heightened post-launch monitoring period and exit rules;
- defect severity rubric, with Product Owner acceptance required for deferred medium/low defects.

## Walking-skeleton boundary

The skeleton must demonstrate one coherent trilingual-capable path:

1. pre-rendered discovery and availability entry;
2. live quote and atomic 30-minute hold on a production-candidate datastore or an explicitly disposable adapter;
3. Stripe test Checkout and webhook-driven verification;
4. passwordless customer access to the confirmed reservation;
5. one protected time-gated welcome section and representative financial-document state;
6. MFA-protected owner reservation/calendar view, channel-health state, and manual-review alert;
7. one versioned trilingual content item;
8. negative evidence for allocation conflict, stale channels, webhook replay, expired identity proof, cross-customer access, and unreleased secrets;
9. correlated logs and an observable failure/retry path without sensitive data.

Mocks, simulations, specimens, and disposable adapters must be labeled in code, UI, tests, and handoff. Human approval covers product direction and usability, not production readiness.

## Current gate and next action

Cross-functional feasibility is complete with no undispositioned material objection. The project awaits human approval to execute the four bounded M0 spikes in `milestones/m0-feasibility/plan.md`. Production implementation remains stopped at the walking-skeleton gate.
