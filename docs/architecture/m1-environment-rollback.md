# M1 environment, evidence and rollback plan

Status: **Proposed for M1 walking skeleton; production remains prohibited**
Date: 2026-10-29
Trace: `CON-016`, `NFR-005`–`NFR-015`, `ACC-001`–`ACC-008`, `DEP-002`–`DEP-008`

## Purpose

M1 is an executable, trilingual-capable walking skeleton for product/usability and seam evidence. It is not production implementation or readiness. The temporary landing page remains untouched. Every mock, simulator, specimen, disposable adapter and open production gate must be visible in code, UI, tests and handoff.

## Environment model

| Environment | Data and providers | Network/indexing | Purpose | Allowed rollback |
|---|---|---|---|---|
| Local/component | Synthetic fixtures; local database/worker or disposable adapter; fake provider adapters | Loopback only where practical; no indexing | Fast deterministic domain, contract, component, locale, accessibility and security checks | Delete disposable state; rerun migrations/fixtures |
| Ephemeral integration | Synthetic per-change data; production-candidate DB adapter where authorized; Stripe test, self-hosted identity test instance and channel simulator/sandbox only | Private, authenticated preview; `noindex`; outbound allowlist | Contract, migration, jobs, provider boundaries and automated end-to-end evidence | Destroy preview after evidence export; redeploy last known build |
| Private M1 staging | Synthetic named scenarios; selected test/sandbox providers; controlled non-delivering/test email; production-like headers/cache/monitoring | Access controlled, `noindex`, robots denial, no public discovery | Human walking-skeleton review, browser/AT evidence and operational state rehearsal | Application rollback plus forward-safe data/provider reconciliation |
| Production | Out of M1 scope | Temporary landing page only | None | No M1 deployment permitted |

Non-production must be incapable of live charges, live channel mutation, real guest messaging, production-secret access or search indexing. Environment identity is shown in the UI and structured logs without leaking secrets.

## Provider modes

- Stripe: test mode only, separate test webhook endpoint/secret, official SDK, synthetic payer data and safe test cards. No live key or real charge.
- Identity: provider staging/development only with reserved synthetic identities and controlled delivery. No real guest/owner identity or production domain.
- Channels: deterministic simulator by default. Account-backed provider trial only after explicit sign-in authorization; real OTA listing mutation requires separate live authorization.
- Email/SMS: local sink or provider sandbox that cannot contact real guests. SMS is excluded unless separately authorized.
- Documents: visibly watermarked non-legal specimen. No legal numbering sequence.
- Database/jobs/objects: isolated namespace/account/project, least-privilege credentials, synthetic data, explicit retention and teardown owner.

Provider credentials are injected by the environment secret store or interactive authorization, never committed, printed, placed in URLs, screenshots, fixtures or client bundles. Presence may be checked; values may not be logged.

## M1 deployment sequence

1. Pin toolchain, schema, contract, fixture and provider API versions.
2. Run syntax, unit/domain, contract, migration, locale completeness, authorization/IDOR, redaction and accessibility smoke checks.
3. Create an isolated preview; apply additive migrations; seed only versioned synthetic fixtures.
4. Verify environment guards before enabling outbound adapters: non-production mode, allowlisted provider endpoints, test credentials, noindex, controlled recipients, no production identifiers.
5. Deploy application and worker from the same immutable revision; record build/schema/contract/fixture versions.
6. Run smoke tests for public content, stale-channel closure, atomic hold, browser-before-webhook, duplicate event, OTP failure, cross-customer denial, welcome lock and owner fresh-auth boundary.
7. Run the trilingual discovery → availability → quote → terms → hold → Stripe test → server confirmation → OTP account slice and owner alert projection where provider gates are available. Clearly label simulated seams.
8. Capture sanitized evidence and obtain Product Owner/QA readiness before human review. Human approval of the skeleton does not approve production.

## Rollback triggers

Rollback or close affected functionality on: migration/contract incompatibility, allocation invariant failure, provider-mode/environment guard failure, secret/PII leakage, false payment confirmation, cross-customer authorization, welcome-secret early release, unreconciled event gap, or inability to explain/restore the previous state.

## Rollback method

1. Immediately disable booking/provider adapters with a server-side fail-closed flag; preserve public content/contact where safe.
2. Stop or pause affected workers without deleting inbox/outbox evidence. Prevent new leases while allowing an explicitly safe drain only if approved.
3. Revert application/worker to the prior immutable revision. Do not reverse a database schema destructively.
4. Use expand/migrate/contract compatibility: the previous revision must tolerate the new additive schema during the rollback window. If it cannot, keep booking closed and forward-fix.
5. Reconcile Stripe test objects, provider blocks, inbox/outbox and allocations by stable IDs before reopening the preview.
6. Restore disposable data only when needed; after any point-in-time restore, keep booking closed until `QAF-002` integrity/replay checks pass.
7. Record trigger, actor, versions, affected scenarios, reconciliation and outcome. Rotate any credential suspected of exposure.

Provider-side objects are never rolled back by deleting local rows. They require idempotent compensating commands and confirmed reconciliation. A browser deploy rollback cannot undo a Stripe session or channel block.

## Database migration rule

- M1 migrations are additive and synthetic-data-only.
- Schema compatibility is checked across current and previous application revisions.
- Destructive contract steps occur only after the rollback window and are not needed for the skeleton.
- Fixture reset is not evidence of restore. Managed PITR/backup evidence remains M0-SPK-02 work.

## Minimum observability

Use redacted structured logs and metrics keyed by request, command, correlation, provider event and job IDs. At minimum expose hold age/expiry, allocation conflicts, provider freshness/gaps, Stripe mismatch/reconciliation, OTP abuse/failure, authorization denials, job lag/retry/manual review, build/schema versions and environment-guard failures. Raw request bodies are not logged by default.

## M1 readiness inputs

Before high-fidelity review: representative rights-cleared property photography/facts/content; named French, English and Spanish reviewers; glossary and critical-content no-fallback policy (`QAF-008`). Before the M1 test plan: approved dated browser/device/assistive-technology matrix (`QAF-004`). Before walking-skeleton acceptance: the executable replacement contract, provider/mocks register, rollback rehearsal, and performance evidence against binding `QAF-001` budgets.

## Forbidden shortcuts

- reusing exploratory in-memory state, traveler tokens, fake signatures or client-only owner tokens as production foundations;
- confirming payment from browser parameters;
- opening Checkout without an atomic hold and the approved channel-safety gate;
- using identity-provider invitation membership as reservation authorization;
- placing tokens, OTPs, access codes, private calendar URLs or guest data in logs/client state;
- treating local export/import as managed recovery evidence;
- silently falling back to incomplete English/Spanish critical content;
- using real guests, live cards, live channel listings or production credentials in M1;
- deploying over or changing the temporary production landing page.

## Evidence to hand off at the human skeleton gate

Record immutable build/schema/contract/fixture versions, environment guard results, automated checks, trilingual/browser/accessibility evidence, provider versus simulated seams, known defects/debt, rollback rehearsal, all still-open `ACC-*` gates, and the exact production shortcuts prohibited. The Product Owner must explicitly move the milestone to `awaiting-human-feedback`; production work remains stopped until the human approves the executable skeleton.
