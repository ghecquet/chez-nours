# M1 — Experience direction and walking skeleton plan

State: `active-bounded`; human-authorized execution is proceeding alongside documented open M0/provider and property-content gates  
Owners: Frontend Designer / Lead Developer  
Authority: `requirements.md`, `prd.md`

## Outcome

Validate the complete experience direction and risky technical seams through low-fidelity and high-fidelity human reviews followed by an executable, trilingual-capable walking skeleton. End at `awaiting-human-feedback`; production implementation cannot begin without explicit human approval.

## Design sequence

1. Produce direction, information architecture, state matrix, component behavior, and content/media checklist under `design/`.
2. Present the low-fidelity end-to-end review set defined in `prd.md` section 8.
3. Reconcile human feedback and create the high-fidelity decisive-screen set using representative approved facts, real photography, and reviewed trilingual content.
4. Record approval and freeze the M1 design baseline for the skeleton.

## Skeleton scope

- the complete representative discovery → availability → quote → terms → hold → Stripe verification → confirmed reservation → OTP account → reservation detail → document state → welcome state path in French, English, and Spanish;
- itemized quote and atomic 30-minute hold;
- Stripe test Checkout and webhook-driven verification;
- passwordless customer access to the confirmed reservation;
- one protected time-gated welcome section;
- one representative financial-document state/specimen;
- MFA-protected owner reservation/calendar showing confirmed reservation plus active and expired holds, channel-health state, and exception alert;
- one versioned trilingual content item;
- negative evidence for allocation conflict, stale channel, browser return before webhook, duplicate/replayed/out-of-order webhook, expired identity proof, cross-customer access, and unreleased secrets;
- correlated failure/retry evidence without sensitive logging.

Before walking-skeleton approval, the M1 technical evidence also includes:

- trilingual publication completeness, version rollback, deterministic accessible document specimen rendering, immutable artifact/hash, sequence contention, and protected welcome rendering (`BEF-005`);
- durable outbox/inbox replay, bounded retry, dead-letter/manual-review handling, isolated environments, alert correlation, backup/restore, rollback, and one controlled provider-outage exercise (`BEF-006`);
- a production-candidate datastore or a visibly disposable adapter with an enforced replacement gate; no in-memory-only claim of persistence feasibility.

## Validation

- developer-owned unit, contract, integration, component, accessibility, authorization, locale, idempotency, and happy-path end-to-end checks;
- QA manual evidence for keyboard/focus, one screen-reader path, 320 px reflow, ordinary 4G behavior, and trilingual message comprehension;
- explicit labels for every mock, simulator, specimen, disposable adapter, and open production gate;
- Lead Developer technical review and Product Owner usability review before the human gate.

## Exit criteria and separate decisions

M1 may enter `awaiting-human-feedback` only when:

- low- and high-fidelity review decisions are recorded and the approved design baseline is traceable;
- the complete skeleton and negative cases above are reproducible from documented steps;
- the initial PRD performance budgets pass on representative builds, or an approved change record exists;
- the approved browser/device/assistive-technology matrix has required M1 evidence;
- `BEF-005` and `BEF-006` evidence is complete;
- a traceable QA report maps evidence to applicable `FUN-*`, `NFR-*`, `EDG-*`, and `ACC-*` requirements;
- no critical or high defect remains; medium/low defects have Product Owner disposition, owner, and target date;
- the Lead Developer records technical readiness for the human usability gate;
- the Product Owner separately records usability acceptance of the skeleton.

QA's verdict controls evidence sufficiency. Product Owner acceptance controls product usability and scope. The final human decision authorizes or rejects production implementation; it does not convert skeleton evidence into production-readiness acceptance.

## Exclusions

- production deployment or data;
- real charges or guest communications;
- an unlabeled simulated channel integration;
- legal invoice claims;
- production implementation after the skeleton without human approval.

