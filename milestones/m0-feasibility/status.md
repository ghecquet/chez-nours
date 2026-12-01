# M0 — Status

Updated: 2026-10-29  
State: `spike-in-progress`  
Decision: human approved bounded sandbox/test spikes on 2026-10-29

## Complete

- requirements discovery and trilingual amendment;
- full cross-functional feasibility review;
- design direction feasibility and state plan;
- PRD baseline and feasibility dispositions;
- four architecture-blocking spike definitions;
- walking-skeleton and quality boundaries.
- provisional architecture decision set, normative domain/contract outline, and M1 environment/rollback plan;
- QAF-001 through QAF-012 disposition and dated M1 browser/device/assistive-technology matrix;
- credential-free provider-readiness package with fail-closed preflight, synthetic fixtures, redacted evidence schema, cleanup rules, and four account-backed protocols;
- local closure-baseline rerun: channel fail-closed fixture, Stripe 15/15, identity 11/11, installed PostgreSQL 16.15, Wrangler 4.155.0, and Stripe CLI 1.55.3.

## In progress / open

- M0-SPK-01: public comparison and local fixture complete; account-backed channel propagation trial open;
- M0-SPK-02: local SQLite, PostgreSQL 16, and Wrangler D1 evidence complete (15/15); managed PostgreSQL and remote D1 recovery evidence open;
- M0-SPK-03: local lifecycle contract 15/15; official Stripe test-mode evidence open;
- M0-SPK-04: provider-neutral identity policy 11/11 plus the self-hosted HTTP/database slice 17/17; full local HTTPS/browser, durable outbox, owner-MFA lifecycle, recovery and authorization evidence remains open;
- material provider cost/lock-in decisions;
- architecture ADRs and normative replacement contract;
- QA numeric/operational target disposition;
- authoritative input ownership and representative M1 content/media.

## Closure package

- `exit-plan.md` — ordered local, account-backed, and separately authorized work;
- `qaf-disposition.md` — binding targets, evidence boundaries, owners, and hard due gates;
- `m1-test-matrix.md` — dated browser/device/assistive-technology coverage;
- `../../docs/architecture/` — provisional/accepted-boundary ADR set, domain outline, and M1 rollback plan;
- `../../spikes/m0/provider-readiness/` — offline-safe preflight and provider evidence protocols.

The current executable local baselines pass. The human selected self-hosted authentication to avoid the managed-auth subscription; this direction and its partial implementation are recorded in `change-identity-self-hosted.md`. M0 remains open for the rest of the local identity security gate as well as account-backed/provider-control-plane evidence for channel, datastore and Stripe.

First-pass consolidated evidence is recorded in `spike-report.md`.

## Production hold

Production implementation, deployment, live payments, live messages, and live channel mutations remain prohibited. M1 must later stop again at `awaiting-human-feedback` for walking-skeleton approval.

Human approval covers sandbox/test investigation only. Purchases, contracts, production credentials or data, deployment, real payments, real guest messages, live channel mutations, and material recurring spend require separate explicit authorization.

