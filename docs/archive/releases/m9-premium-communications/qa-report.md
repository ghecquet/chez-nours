# M9 QA report — premium guest communications

State: `implementation slice validated; staging provider configuration pending`

## Scope

Validate that Beds24 remains the content and outbound-message source of truth while Chez Nours owns only business-state gates (payment, police-form completion, cancellation/revocation) and webhook reconciliation.

## Acceptance matrix

| ID | Risk / acceptance | Evidence required |
| --- | --- | --- |
| COM-01 | Every supported lifecycle event maps to one deterministic message/template and trigger | Contract test over event catalog; no unmapped critical event |
| COM-02 | FR/EN/ES template catalogs have exact parity and no missing subject/body/CTA | Locale parity test |
| COM-03 | Access details are never released before payment and required police-form validation | Negative gate tests for unpaid, missing police form, cancelled and revoked bookings |
| COM-04 | Access release becomes eligible only after all required gates pass | Positive gate test with payment + police validation |
| COM-05 | Cancellation/revocation suppresses or invalidates future access communication | Replay/cancellation tests |
| COM-06 | Beds24 webhook replay and out-of-order delivery are idempotent and fail closed | Duplicate, stale, malformed and conflicting webhook tests |
| COM-07 | Provider send failures are visible and retry-safe; no duplicate premium message is emitted | Retry/idempotency/failure tests |
| COM-08 | Channel limitations are explicit: OTA messages may omit attachments and must use a hosted guide link | Contract/configuration assertion and documented manual check |
| COM-09 | Content is configured in Beds24; application payloads contain statuses/codes, not message copy | Boundary test / static inspection |

## Required test commands

Focused contract QA passed:

```text
node --test spikes/m0/channel-beds24/test/communication-orchestrator.test.mjs \
  spikes/m0/channel-beds24/test/communication-orchestrator.qa.test.mjs
11 passed, 0 failed
```

Coverage includes lifecycle mapping, FR/EN/ES template parity, payment/police/release-window gates, cancellation revocation, webhook status mapping, content-boundary checks and gated arrival-guide behavior. Production messaging remains disabled during all tests.

## Current evidence

- Communication contract and access-release gate: **11/11 focused tests passed**.
- Beds24 communication-safe booking read projection and namespaced info-code write plan: **33/33 combined slice tests passed**.
- Application source contains no canonical guest-facing message copy or access secret.

## Open integration gates

- Beds24 booking webhook authenticity/replay persistence and read-after-webhook reconciliation still need a real staging execution.
- Actual Beds24 Auto Action/template export on the disposable staging property is still required before the milestone can be accepted.
- Provider send failure/retry evidence and invoice/post-stay delivery evidence remain open.

## Known boundary

Beds24 Auto Actions have queued/batched timing rather than an exact delivery-time guarantee. Tests assert eligibility, idempotency and safe failure; they do not claim a precise send timestamp.

Production sender, live access secrets and live channel messaging remain disabled.
