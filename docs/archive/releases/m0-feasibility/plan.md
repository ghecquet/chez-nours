# M0 — Feasibility and PRD baseline plan

State: `feasibility-reviewed`, awaiting human spike approval  
Owner: Product Owner / Lead Developer  
Authority: `requirements.md`, `prd.md`, and `docs/feasibility/`

## Outcome

Produce the evidence and decisions needed to approve an architecture and begin the M1 design/walking-skeleton spike without turning exploratory work into production shortcuts.

## Approved review evidence

- Business requirements and shared understanding: `requirements.md`.
- Product baseline and feasibility dispositions: `prd.md`.
- Frontend Designer, Lead Developer, Frontend Developer, Backend Developer, and QA reviews under `docs/feasibility/`.
- Product Owner reconciliation: `docs/feasibility/product-owner-summary.md`.

## Architecture-blocking spikes

| ID | Owner | Objective | Exit evidence |
|---|---|---|---|
| M0-SPK-01 | Lead Developer | Compare verified Airbnb/Booking.com channel access, fidelity, freshness, costs, iCal fallback, and exit path. | Provider/data/cost matrix, controlled fixture or sandbox evidence, fallback threshold, risks, and human decision package for material spend/lock-in. |
| M0-SPK-02 | Lead + Backend Developers | Prove atomic local-night allocation and recovery on candidate datastores. | Parallel same-night one-winner test, atomic multi-night failure, expiry/retry, ambiguous-result recovery, jobs, migration, backup/restore, operations, and cost comparison. |
| M0-SPK-03 | Lead + Backend + Frontend Developers | Prove the complete Stripe test lifecycle from a frozen hold. | Server-created Checkout, raw signature verification, browser-before-webhook, replay/order/late/refund/mismatch scenarios, idempotency, reconciliation, and accessible return-state evidence. |
| M0-SPK-04 | Lead + Backend + Frontend Developers | Prove managed customer OTP and owner MFA/session boundaries. | Non-enumerating OTP, session visibility/revocation, recovery/email change, invite isolation, owner MFA/fresh-auth, audit hooks, secure cookie/session evidence, and provider/cost comparison. |

The human approves execution of these spikes. Any purchase, contract, production credential, live guest data, deployment, or material recurring spend requires separate explicit authorization.

## Supporting decisions and deliverables

- normative replacement contract/domain outline and shared fixture plan;
- ADRs for datastore/hosting, channel strategy, identity/session model, Stripe boundary, and job/event processing;
- QA disposition of `QAF-001`–`QAF-012` with explicit due gates; `QAF-001` and `QAF-002` use the binding PRD targets, not provisional values;
- content/media/commercial/legal input register with owners and due gates;
- named French, English, and Spanish review ownership before high-fidelity work;
- M1 environment and rollback plan.

## Exclusions

- production implementation;
- production deployment, real payments, live customer messages, or live channel mutations;
- final visual mocks;
- legal invoice behavior before professional input;
- vendor purchase or lock-in without human authorization.

## Exit criteria

M0 may complete when:

- all four spikes have reproducible evidence;
- material cost/risk decisions are approved and architecture objections are resolved;
- `QAF-002` recovery, backup, restore, and reconciliation targets are demonstrated or a human-approved change is recorded;
- the dated `QAF-004` browser/device/assistive-technology matrix is approved before the M1 test plan;
- every other `QAF-*` item has its required decision, owner, and hard due gate; no item required before M1 remains provisional;
- PRD, ADRs, normative contract/domain outline, fixtures, environment plan, and rollback approach agree;
- M1 can begin without an unowned critical dependency.

`QAF-001` performance budgets are already bound in `prd.md`; representative M1 builds must demonstrate them before M1 acceptance. `QAF-008` named French, English, and Spanish reviewers, glossary, and fallback/publication policy are required before high-fidelity design begins.

