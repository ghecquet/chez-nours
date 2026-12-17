# M0 self-hosted identity focused QA retest

Date: 2026-10-29  
QA owner: QA  
Scope: only the delivery-failure enumeration and OTP attempt-ceiling repairs  
Baseline report: `milestones/m0-feasibility/identity-local-qa-report.md`

## Result

**Pass for the two repaired defect slices only.** The injected delivery-failure oracle no longer reproduces, and wrong-attempt state reaches but does not exceed its configured ceiling. This addendum does **not** close the broader High findings, `M0-SPK-04`, the M0 identity architecture gate, or production readiness.

## Evidence

| Check | Result | Independent evidence |
|---|---|---|
| Required regression command | Pass | `cd spikes/m0/identity-local && npm run check:self-hosted`: 17 tests, 17 pass, 0 fail, including real loopback HTTP tests |
| Delivery-failure response equivalence | Pass for injected local-adapter failure | A throwing adapter was exercised independently for active, unknown, and closed synthetic addresses. All three returned the same generic value; none threw |
| Delivery-failure redaction | Pass for sampled event | One `otp.delivery_failed` event was recorded; neither injected exception detail nor tested email addresses appeared in its metadata |
| Sequential attempt ceiling | Pass | With `otpMaxAttempts: 2`, two wrong codes followed by the valid code left `attempts: 2`, `maxAttempts: 2`, `consumed: false` |
| Concurrent attempt ceiling regression | Pass in suite | Two database callers raced against the same challenge; the persisted counter reached 2 and did not exceed 2; a later attempt remained rejected |

Regression count increased from the prior 15/15 baseline to **17/17** through the added delivery-failure HTTP test and database-caller attempt-ceiling test. The precheck banner correctly labels the command as a partial self-hosted identity check.

## Finding disposition

- `IDL-QA-001`: the specific public account-enumeration oracle caused by a throwing local delivery adapter is **retested and fixed**. The remainder of the High finding stays open: no durable sealed outbox, transaction/order proof, retry/terminal-failure behavior, delayed supersession evidence, or persisted-payload inspection was added.
- `IDL-QA-005`: the specific sequential and tested two-caller counter-overflow defect is **retested and fixed**. The remainder of the High finding stays open: the binding 200-request timing evidence, resend cooldown, global limit, broader contention profile, and complete rate-response equivalence are still absent.

All other findings and deferrals in the baseline QA report remain unchanged. Product Owner and Lead Developer should retain the **Conditional / blocked** M0 identity verdict until the remaining evidence is repaired and QA issues a replacement architecture-level acceptance.
