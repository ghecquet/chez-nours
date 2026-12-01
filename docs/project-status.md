# Chez Nours — project status

Last updated: 2026-10-29  
Owner: Product Owner  
Project state: `spike-in-progress`  
Current gate: M0 architecture-blocking evidence

## Product intent

Replace the current Chez Nours website with a high-end, five-star digital experience for discovering and booking the Cauterets duplex.

The requested experience includes, at minimum:

- real availability checking;
- a complete booking and payment journey;
- authenticated customer accounts;
- reservation history and invoice generation;
- a welcome package;
- the public content and reassurance expected from a premium accommodation-rental website;
- mock reviews with the human at selected key stages, without requiring approval for every individual design decision.

Requirements discovery completed on 2026-10-28 and the shared understanding is recorded in the authoritative root `requirements.md`. Launch localization has full French, English, and Spanish parity; French remains the editorial source language.

## Repository evidence

- The production root is currently a temporary static landing page deployed through GitHub Pages.
- `app/`, `backend/`, and the current MVP documents are untracked exploratory work and must be preserved until explicitly superseded.
- The exploratory MVP contains useful research on availability, holds, Stripe Checkout, iCal synchronization, and operational risks.
- The exploratory MVP assumed guest access through a secure email link and no traveler account. That conflicts with the new requirement for authenticated customers, reservation history, and invoices, so it is not the requirements baseline.
- The available brand image establishes a warm cream, caramel, chestnut, and dark-brown identity with a family-of-bears and mountain motif. It can guide the visual direction, but it is not yet sufficient to design the full property experience without photography and content.

## Delivery gates

1. Requirements discovery and traceable `requirements.md`.
2. Cross-functional feasibility review and milestone proposal.
3. PRD baseline.
4. Experience direction, information architecture, and low-fidelity mock review.
5. High-fidelity key-flow mock review.
6. Executable walking skeleton and human approval.
7. Production implementation, integration, technical review, QA, and product acceptance by milestone.
8. Production-readiness and launch approval.

Production implementation must not begin before the walking-skeleton approval gate.

## Current decision

The human authorized the available `grilling` workflow as the Business Analysis substitute, confirmed the resulting shared understanding, and amended launch localization from French/English to full French/English/Spanish parity.

Lead Developer, Frontend Developer, Backend Developer, and QA feasibility reviews find the product feasible subject to architecture-blocking evidence for channel integration, transactional inventory/recovery, the full Stripe lifecycle, and passwordless customer/owner identity. Their reconciled findings are recorded in `docs/feasibility/product-owner-summary.md`.

The official Anthropic `frontend-design` skill was installed and used for the Frontend Designer feasibility review. The full delivery team finds the approved product feasible. Product and technical dispositions, the PRD baseline, and M0/M1 milestone plans are published.

The M1 customer journey and round-3 “La maison en lumière” visual direction were approved by the human on 2026-10-29. This establishes the design baseline for the future walking skeleton. Rights-cleared property photography, verified facts, approved content, and reviewed trilingual copy remain required before publishable visual acceptance. M0 external-provider evidence remains open; approval of the design direction does not start the executable skeleton or production implementation.

The M0 closure phase is now active. The architecture ADR set, domain outline, M1 environment/rollback plan, all `QAF-*` dispositions, dated M1 browser/device/assistive-technology matrix, and credential-free provider-readiness harness are complete. Local baselines were rerun successfully.

The human chose an application-owned authentication module instead of a paid managed-auth subscription. A disposable local implementation now proves the basic passwordless OTP, secure-session policy, reservation isolation, owner step-up, revocation, rate-limiting and audit slice with 17/17 automated checks. This is the approved foundation, but it is not production-ready and does not close M0: local HTTPS/browser cookies, a durable sealed mail outbox, maintained owner-MFA primitives and recovery, the full authorization matrix, backup/restore and broader abuse evidence remain open. No provider was contacted, purchased or mutated.

## Immediate next action

The human authorized a bounded M1 overlap and the first browser-testable walking-skeleton slice now runs locally: approved v3 home → trilingual passwordless account access → synthetic OTP sink → authorized reservation → logout. Its canonical suite passes 17/17 and manual Chrome checks pass; automated real-browser negative coverage remains a High evidence blocker before the slice can be accepted or expanded.

In parallel, complete the remaining local self-hosted-auth security gate and obtain interactive no-cost test/staging access for Stripe, Cloudflare D1 and eligible channel-manager trials. Managed PostgreSQL recovery evidence and any paid channel API or live OTA mutation retain separate spend/live authorization. The full M1 skeleton will still return for separate human approval before production implementation.
