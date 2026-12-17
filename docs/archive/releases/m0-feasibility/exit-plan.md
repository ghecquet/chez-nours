# M0 executable exit plan

Date: 2026-10-29
State: **closure in progress; M0 is not complete**
Owners: Product Owner / Lead Developer / QA
Authority: `requirements.md`, `prd.md`, `milestones/m0-feasibility/plan.md`

## Exit objective

Close the architecture-blocking gaps with reproducible provider/control-plane evidence, approved cost/risk decisions, and an internally consistent decision/contract/environment baseline. Do not start production implementation, deploy, contact a vendor, accept paid terms, use live credentials/data, send real messages, charge a real card, or mutate a live OTA listing without the corresponding authorization below.

## Evidence boundary

The repository contains one literal spike `evidence.md` (`spikes/m0/stripe/evidence.md`). Channel, datastore and identity evidence is recorded in their `README.md` files. This naming mismatch is not a missing pass and must not be “fixed” by inventing evidence. The consolidated status is `milestones/m0-feasibility/spike-report.md`.

Current reproducible results:

| Spike | Passed evidence | Still not proven |
|---|---|---|
| M0-SPK-01 channel | Public primary-source comparison; deterministic fresh/stale/gap and event-dedup fixture | Account/API entitlement, provider block/cancel, OTA propagation, event recovery, owner workflow, exact terms/cost |
| M0-SPK-02 datastore | SQLite, local Wrangler D1 and PostgreSQL 16 each pass 5 allocation/logical-restore cases | Managed PITR/RPO/RTO, 35-day retention, post-restore reconciliation, monitoring/failover/cost |
| M0-SPK-03 Stripe | 15/15 local application-contract scenarios | Official Checkout/SDK signatures/webhook behavior/refund/retrieval/account configuration |
| M0-SPK-04 identity | 11/11 provider-neutral policy scenarios; 17/17 self-hosted HTTP/database component checks | Local HTTPS/browser cookies, durable sealed outbox, complete session/authorization/recovery lifecycle, maintained owner MFA, recovery/restore, trilingual accessibility and operational security |

## Ordered closure plan

### Phase A — locally executable now, no account or external mutation

These actions may proceed immediately and should be completed before external evidence so failures are attributable.

| Order | Action | Owner | Exact command/test | Exit evidence |
|---:|---|---|---|---|
| A1 | Re-run the four local/public baselines on the same revision | Lead Developer + QA | Commands in “Reproducibility gate” below | Sanitized output, tool versions, revision, zero failures; no result relabeled as provider evidence |
| A2 | Review ADRs and replacement-domain outline for contradiction with requirements/PRD/spikes | Lead Developer + Backend + Frontend + QA | Read `docs/architecture/*.md`; trace every `MUST`/prohibition to cited IDs; `rg -n 'Accepted|Proposed|blocked|open' docs/architecture` | Review findings closed or owned; provider-open ADRs remain visibly provisional |
| A3 | Approve shared fixture ownership and schema plan | Lead Developer + QA | Check `docs/architecture/domain-contract-outline.md` against QA canonical fixture list; verify every P0 negative state has a fixture owner and due gate | Contract/fixture review record; no exploratory contract silently promoted |
| A4 | Disposition non-provider M0 QA governance | Product Owner + QA | Approve dated `QAF-004` matrix; confirm `QAF-012` rubric/authority; assign owners/dates for `QAF-005`–`QAF-011`; name `QAF-008` reviewers before high-fidelity | Written decisions with owner and hard due gate; no item required before M1 remains provisional |
| A5 | Confirm M1 input ownership | Product Owner | Name owners/dates for representative `INP-001`–`INP-003`, `INP-010`, and any Priority A design content; record real-media/content availability | M1 can start without invented property facts or unowned trilingual review |
| A6 | Review M1 environment/rollback plan | Lead Developer + QA + Product Owner | Tabletop environment guard failure, app rollback with additive schema, and provider-object compensation using `docs/architecture/m1-environment-rollback.md` | Approved M1-only plan; production landing page and live systems remain untouched |

Phase A produces architecture readiness but cannot close any provider gate.

### Phase B — no-cost account-backed work requiring human sign-in/consent

The human must explicitly authorize account creation or interactive access. Use synthetic data, test/development modes and least-privilege credentials. Do not print secrets. “No-cost” must be verified before accepting terms; stop if billing details, a paid tier, vendor contact, or a live listing is required.

| Order | Work | Human action | Technical owner | Exact next test | Stop condition |
|---:|---|---|---|---|---|
| B1 | Stripe official test-mode gate | Sign in to an existing Stripe test account or authorize a disposable test account and local CLI/SDK installation | Lead + Backend + Frontend + QA | Add an explicitly disposable provider test command `cd spikes/m0/stripe && npm run check:provider`; it must create/retrieve an actual test Checkout Session, verify CLI/test-endpoint webhooks with the official SDK, exercise resend/order/expiry/late/mismatch/refund/retrieval, and run browser accessibility states. Until that script exists, use the scenario list in `spikes/m0/stripe/evidence.md` as the binding test, not a manual “looks good” check | Any live-mode key, real charge, billing/contract requirement, unsanitized secret/event body, or inability to isolate endpoint/data |
| B2 | Self-hosted identity local gate | No external identity account or subscription is required; later SMTP/security-service spend remains separately controlled | Lead + Backend + Frontend + QA | Extend `cd spikes/m0/identity-local && npm run check:self-hosted` until the replacement criteria in `change-identity-self-hosted.md` pass, including local HTTPS/browser cookies, durable sealed outbox, full session/authorization/recovery lifecycle, maintained owner MFA, abuse/timing, restore and trilingual accessibility | Any production identity/data, real customer email, Internet deployment, paid service, weakened control, or unresolved Critical/High finding |
| B3 | Remote D1 development evidence, if free/no billing | Authorize Cloudflare development sign-in and creation of a disposable D1 database/Worker with least privilege | Lead + Backend + QA | Extend the spike with `cd spikes/m0/datastore && ./run-tests.sh remote-d1` (new target, not currently present): remote contention, lost-response reconciliation, migration, Time Travel restore/undo timing, retained export/restore, post-restore fail-closed reconciliation, monitoring and actual cost/usage capture | Paid plan needed for required retention, production account coupling, broad token, or destructive target not proven disposable |
| B4 | Channel-manager no-cost trial evidence | Authorize a Beds24 trial and, only if terms allow, a Smoobu trial without billing; authorize vendor contact separately if API enablement demands it | Lead + Backend + QA + owner | Add a provider-specific command such as `node spikes/m0/channel/scripts/run-provider-trial.mjs --provider <name> --synthetic` only after a secret-safe adapter exists. Execute the eight-step protocol in the channel README, including ≥30 block/cancel cycles and event/reconciliation failures. Provider-internal evidence is recorded separately from OTA propagation | API is paid/contact-gated without authorization, trial writes a live listing, real guest data is required, or webhook/secret handling is unsafe |

The named `check:provider`, `remote-d1`, and `run-provider-trial` commands are required future harness entry points; they do **not** exist today and are not claimed as passed. Their implementation remains disposable M0 test code, not production code.

### Phase C — separate spend, contract, or live-system authorization

These actions must not begin under the existing sandbox approval.

| Order | Action | Why separate approval is required | Decision owner | Required pass evidence before commitment |
|---:|---|---|---|---|
| C1 | Provision a managed PostgreSQL service/tier that can actually demonstrate `QAF-002` | Compute, storage, backups, proxy/monitoring and support may incur cost | Human approves cap; Lead/QA evaluate | Same allocation suite through real connection path; configured ≥35-day backup; measured PITR/RPO/RTO; failover/maintenance; post-restore Stripe/inventory/terms/document-reference reconciliation; 15-minute mismatch alert and 30-minute controlled-state targets; regional cost/SLA |
| C2 | Enable paid Smoobu API or another paid channel plan | API may be paid/contact-gated and creates commercial lock-in | Human + Product Owner | Exact intended plan passes the channel protocol; DPA/subprocessors/export/cancellation/support and total VAT-inclusive cost reviewed |
| C3 | Connect or mutate real Airbnb/Booking.com listings for propagation proof | Changes live distribution/inventory and can affect bookings | Human + owner | Pre-reconciled safe test window, written rollback/manual continuity, no real guest impact, measured block/cancel propagation, opening state restored and signed off |
| C4 | Select and contract production identity/database/jobs/channel/monitoring/email/PDF services | Recurring spend, data processing, residency, support and exit obligations | Human, with PO/Lead/privacy input | Passing candidate evidence, low/expected/high cost, DPA/data flow/retention, export/deletion, incident/SLA, migration/exit plan |
| C5 | Create production Stripe/identity/channel credentials, domains or webhooks | Production security and external state | Separate future authorization, not M0 default | Only after architecture choice and environment isolation controls; still no launch without later gates |

## Reproducibility gate

Run from the repository root on one recorded revision:

```sh
node spikes/m0/channel/scripts/evaluate-fixture.mjs spikes/m0/channel/fixtures/events.json
spikes/m0/datastore/run-tests.sh
(cd spikes/m0/stripe && npm run check)
(cd spikes/m0/identity && npm test)
git diff --check
```

Expected current results: channel fresh `ALLOW`, stale/gap `CLOSE`; datastore 5/5 each on SQLite, PostgreSQL 16 and local Wrangler D1; Stripe 15/15; identity 11/11; diff check clean. Capture failures honestly. Do not weaken tests, thresholds or provider labels to obtain green output.

## Blocker-to-exit matrix

| Blocker | M0 exit criterion / requirements | Current evidence | Decision owner | Exact closure test/action |
|---|---|---|---|---|
| Channel provider/propagation and final thresholds | All spikes; material risk; `ASM-002`, `FUN-012`–`FUN-014`, `QAF-003`, `RSK-001`, `ACC-005` | `spikes/m0/channel/README.md`; local fixture only | Lead proposes; PO/owner assess operations; human approves cost/live mutation | Phase B4 then, if needed, C2/C3; approve measured freshness/ack/propagation/reconciliation/owner SLA or reject provider; iCal instant booking remains closed |
| Managed datastore recovery | All spikes; `QAF-002` demonstrated; `NFR-005`, `RSK-010`, `ACC-008` | `spikes/m0/datastore/README.md`; engine/logical restore only | Lead + QA; human approves cost/risk | B3 and C1 comparable rehearsals; show RPO ≤5m, safe RTO ≤4h, PITR ≥7d, daily backup ≥35d, detectable Stripe lag alert ≤15m, controlled mismatch state ≤30m, and fail-closed reconciliation |
| Stripe provider lifecycle | All spikes; `ASM-003`, `FUN-023`–`FUN-027`, `RSK-002` | `spikes/m0/stripe/evidence.md`; 15 local passes | Lead + QA; owner confirms account/payment config | B1 official Checkout/SDK/webhook/refund/reconciliation/browser gate; record API version and sanitized provider IDs |
| Self-hosted identity/session behavior | All spikes; `ASM-005`, `FUN-029`–`FUN-035`, `NFR-007`, `RSK-004` | `spikes/m0/identity/README.md` 11 policy passes; `spikes/m0/identity-local/` 17 component passes; broader gate open | Lead + QA; human owns any future spend/risk change | B2 local suite and independent QA retest; close every local criterion in `change-identity-self-hosted.md`, or revisit the managed-provider alternative |
| Jobs/runtime recovery | Architecture objections resolved; `NFR-005`–`NFR-006`, `NFR-013`, `ACC-008` | ADR-005 logical pattern; no runtime | Lead + QA, coupled to datastore; human if paid | Select only after ADR-002 evidence; crash/lease/duplicate/DLQ/replay/restore tests and retention/alert/cost review |
| `QAF-004` browser/device/AT matrix | Explicit M0 exit criterion; `NFR-002`, `ACC-006` | QA requests it; not currently approved | QA proposes; PO approves and assigns refresh owner | Publish a dated matrix before M1 test plan; include real iOS Safari, Android Chrome, desktop browsers and named screen-reader pairings |
| `QAF-008` localization governance | Required before high-fidelity; `FUN-008`–`FUN-010`, `ASM-007`, `RSK-011` | Trilingual scope bound; reviewers not named in inspected evidence | PO/human names reviewers/owner | Name French source, English and Spanish reviewers; glossary/version workflow; critical missing locale blocks publication; record due gate |
| Remaining `QAF-*` decisions | Every item has decision/owner/hard due; none required before M1 provisional | `QAF-001/002` bound; `QAF-003/004/008` open; later items have recommended due gates | PO + QA + professional advisers where applicable | Use “QA disposition” below; explicit owner/date for each; no invented legal/privacy/operations values |
| Inputs and unowned M1 dependencies | M1 begins without unowned critical dependency; `INP-*`, `DEP-*` | Input register exists; representative media/facts/review ownership still open | Product Owner/human | Phase A5; confirm owners/dates and M1-safe representative assets; legal/commercial inputs remain due by affected milestone |
| Decision/contract/environment consistency | PRD, ADRs, contract, fixtures, environment and rollback agree | Architecture package created; cross-role review not yet recorded | Lead integrates; QA evidence authority; PO accepts product impact | Phase A2/A3/A6; resolve contradictions, then record M0 exit without changing provider-open ADR status falsely |

## QA disposition required for M0

| QA item | Binding/current disposition | M0 action |
|---|---|---|
| `QAF-001` | PRD mobile field/lab/JS/regression budgets are binding | No relaxation; owner Lead + QA; demonstrate on representative M1 build before M1 acceptance |
| `QAF-002` | PRD recovery targets are binding | Architecture blocker; close through managed exercises or stop for human cost/risk decision—never silently weaken |
| `QAF-003` | Channel spike thresholds are provisional | Approve only after provider measurements; channel selection cannot close without it |
| `QAF-004` | Dated browser/device/AT matrix absent | QA proposes and PO approves before M1 test plan; explicit M0 exit item |
| `QAF-005` | Professional invoice rules absent | Name PO/professional owner and due date before invoice implementation; M1 artifact stays labeled non-legal specimen |
| `QAF-006` | Sensitive welcome classification/unlock/offline rules absent | Name PO/privacy/owner and due before M4 design acceptance; M1 proves locked/released specimen only |
| `QAF-007` | Email semantics/retry/support expectation absent | Name Lead/owner and due before M3 communication acceptance; M1 uses controlled sink |
| `QAF-008` | Reviewers/glossary/publication policy incomplete | Name reviewers and no-fallback rule before high-fidelity work |
| `QAF-009` | Alert severity/routing/ownership targets absent | Name Lead/owner and due before M5; M1 uses specimen alert rules clearly labeled |
| `QAF-010` | Data inventory/lawful basis/retention/export/deletion absent | Name PO/privacy adviser and due before personal-data implementation acceptance; synthetic M1 data only |
| `QAF-011` | Heightened monitoring plan absent | Name PO/owner and due for M6 go/no-go |
| `QAF-012` | QA severity rubric exists; PRD says only owned medium/low residual risk may be accepted by PO | PO and QA explicitly confirm this governance in M0; critical/high always block |

## Decision records required to close M0

The Product Owner must record each outcome with evidence, approver, date and residual risk:

1. Channel provider or explicit rejection; approved `QAF-003` thresholds; iCal-only instant booking remains disabled.
2. Datastore/control plane and recovery configuration demonstrating `QAF-002`, or an explicit human stop/change-control decision.
3. Stripe test/account configuration acceptance while preserving ADR-003 boundaries.
4. Self-hosted identity acceptance with approved session/MFA/recovery/export/data/operations posture, or an explicit decision to revisit a managed provider.
5. Jobs/event runtime direction consistent with datastore and recovery evidence.
6. Material recurring cost, billing term, DPA/terms, support and exit/portability approval for every selected provider.
7. `QAF-004`, `QAF-008`, `QAF-012` approvals and owners/hard due gates for all remaining `QAF-*` items.
8. Architecture package review: ADRs, normative outline, fixture plan and M1 environment/rollback plan agree with the PRD and do not promote exploratory code.

## Minimal human actions now

1. Confirm any identity data-residency constraints before production hosting is selected.
2. Authorize interactive, no-cost test/staging sign-in for Stripe, Cloudflare D1 and eligible channel trials; self-hosted identity needs no external identity account. Provide no secret values in chat or files.
3. Set a separate spend cap/approval path for managed PostgreSQL recovery evidence and any paid channel API; separately approve any controlled live OTA listing test.
4. Name the French source, English and Spanish reviewers; approve creation of the dated browser/device/AT matrix and assign its refresh owner.
5. After evidence reports are complete, approve or reject each material provider/cost/risk decision. No blanket “yes” substitutes for the recorded evidence-specific decisions.

## M0 exit decision procedure

Lead Developer verifies reproducibility and architectural consistency. QA decides whether evidence satisfies each target and identifies any critical/high gap. Product Owner resolves product/operating impacts and records owners/dates. The human approves material spend, lock-in, live-system action and any requirements/risk change.

M0 moves to complete only when every exit criterion in `plan.md` is evidenced. If a provider cannot meet the binding target at acceptable cost/effort, stop for a human decision; do not downgrade the target or mark a provisional ADR accepted. After M0 completion, M1 may build the executable walking skeleton, which must later return to a separate `awaiting-human-feedback` gate before any production implementation.
