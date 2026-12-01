# M11 Smoobu capability spike

**2026-12-01 · Phase 0 gate · HOLD staging migration · Production NO-GO**

Smoobu documents a stay-level price and a modified-date filter. Its public booking-create contract has no caller-supplied reference or idempotency key. The read-only review found no documented way to recover a booking unambiguously when the create response is lost. Revisit the provider choice before any adapter work, or reopen the gate with a vendor-confirmed, testable recovery mechanism.

The public documentation returned HTTP 200 in the smoke script. Account-backed checks remain open because there is no disposable, OTA-disconnected apartment with confirmed API access. No Smoobu account changes, charges, bookings, webhooks, or channel connections were made.

## Capability comparison

PASS indicates that the feature is documented or demonstrated at the stated evidence level. GAP marks a missing documented contract or an explicit limitation. UNKNOWN requires account evidence or vendor confirmation. A documentation PASS does not close the account trial.

| Capability | Beds24 staging baseline | Smoobu | Evidence and remaining check |
| --- | --- | --- | --- |
| Authentication | PASS · existing read and write clients | PASS · documented HMAC | The [API reference](https://docs.smoobu.com/#hmac-authentication) lists 2026-10-31 as the legacy sunset. [Smoobu’s rollout notice](https://www.smoobu.com/en/blog/smoobu-updates/) reports enforcement on 2026-11-17. Verify a new key with guest-data access disabled in the trial. |
| Rate limit | UNKNOWN · no comparable measurement here | PASS · documented 700 requests per minute | Verify normal response headers. A load test is unnecessary for this check. [API rate limits](https://docs.smoobu.com/#rate-limit) |
| Availability and rates | PASS · room availability and calendar reads | PASS · documented | Stay availability plus nightly rate, minimum stay and inventory reads. Check apartment scope, enabled dates and rate coverage. [API reference](https://docs.smoobu.com/#smoobu-availability) |
| Server-side quote | PASS · offers price in bounded staging | PASS · documented stay total and currency | Availability accepts guest count and can return a price for the apartment and stay. Check acceptance of HMAC on this endpoint, currency units and rounding, fees and taxes, occupancy, and behavior on closed nights. [Availability endpoint](https://docs.smoobu.com/#smoobu-availability) |
| Booking create and cancel | PASS · bounded M7 staging saga | PASS · endpoints documented | Create returns a booking ID. DELETE by ID is documented to retain the booking as cancelled. Verify synthetic create, cancel and read-back by ID. [Booking API](https://docs.smoobu.com/#create-booking) |
| Cancelled rows in default list and ID read-back | GAP · default lookup omitted cancelled rows in M7 | UNKNOWN · explicit inclusion filter documented | Compare GET by ID and complete default and `showCancellation=true` listings against a known cancelled synthetic booking. Verify that cancellation advances the modified time. [Booking list](https://docs.smoobu.com/#get-bookings) |
| Caller reference and lost-response recovery | PASS · staging recovery uses `reference` plus returned ID. M7 found `apiReference` empty. | GAP · response field only in public contract | `reference-id` describes OTA references. The create schema has no writable reference and the list has no reference filter. Free-text notes and post-create placeholders do not establish atomic, unique recovery after a lost response. Verify any vendor-supported alternative against duplicate and ambiguous creates. [Create booking](https://docs.smoobu.com/#create-booking) · [M7 QA evidence](../m7-direct-booking-activation/qa-report.md) |
| Modified-since query | PASS · staging reconciliation uses the worker and authoritative booking reads | PASS · documented day-granularity filter | `modifiedFrom` and `modifiedTo` use calendar dates. Verify timezone and inclusive boundaries, pagination under concurrent edits, lifecycle coverage and deletion recovery before accepting this as a sync cursor. [Booking list](https://docs.smoobu.com/#get-bookings) |
| Blocked booking and OTA propagation | UNKNOWN · downstream test-channel propagation is still unproven | UNKNOWN · public claims do not establish API block behavior or timing | Smoobu describes manual blocks reaching direct connections usually within minutes. Confirm a supported API create mode, `is-blocked-booking` read-back, and timing for block and reopen. Downstream tests require authorized synthetic connections. [Calendar sync guide](https://support.smoobu.com/hc/en-us/articles/360006559560-How-does-Smoobu-keep-my-calendars-in-sync) |
| Webhook event coverage | PASS · staging receiver and authoritative read-back | PASS · documented new, update, cancel and delete | Verify actual events, scope and payload on the isolated account. [Webhook reference](https://docs.smoobu.com/#webhook) |
| Webhook sender signing and ordering | PASS · staging route uses a configured secret and re-reads the booking | UNKNOWN · public webhook contract gives no sender signature or ordering guarantee | HMAC documentation covers calls into the Smoobu API. Confirm outbound request verification and test duplicate and reordered notifications. [Webhook documentation](https://support.smoobu.com/hc/en-us/articles/360003170740-Use-the-Smoobu-API-get-an-API-key-set-up-webhooks-and-sign-your-requests) |
| Webhook retries | UNKNOWN · no comparable guarantee established | GAP · single attempt | Smoobu drops failed or timed-out notifications, so reconciliation must recover missing events. Verify recovery after a dropped cancellation and deletion. [Webhook delivery behavior](https://support.smoobu.com/hc/en-us/articles/360003170740-Use-the-Smoobu-API-get-an-API-key-set-up-webhooks-and-sign-your-requests) |
| Custom fields or tags | PASS · booking info items and `CN_*` codes | PASS · booking-scoped placeholders documented | Custom placeholders can carry translated values. Tag parity, booking-scoped reads and role visibility still need trial evidence. [API reference](https://docs.smoobu.com/#create-custom-placeholder) |
| Message templates and FR/EN/ES | PASS · Beds24 templates in the M9 relay | PASS · templates and FR/EN/ES translation documented | Verify language choice, fallback and channel-specific delivery on synthetic messages. [Automated messages](https://support.smoobu.com/hc/en-us/articles/360003170840-Set-up-automated-messages-to-your-guests) |
| Scheduled guest sends | PASS · M9 Auto Actions | PASS · documented day offsets and send windows | Verify exact timing, same-day behavior, cancellation suppression and paid/check-in conditions. Smoobu’s documented payment condition uses booking paid status. [Automated messages](https://support.smoobu.com/hc/en-us/articles/360003170840-Set-up-automated-messages-to-your-guests) |
| Scheduled HTTP callout and access gate | PASS · M9 relay calls the app, which owns access release | GAP · no equivalent callout in public automation docs | Keep the communications decision open. App-owned sends are the candidate path if Smoobu cannot evaluate the application’s access gate at send time. [Automated messages](https://support.smoobu.com/hc/en-us/articles/360003170840-Set-up-automated-messages-to-your-guests) · [M9 runbook](../m9-guest-communications/staging-runbook.md) |
| Invoices | UNKNOWN · no complete provider invoice acceptance in this review | PASS · creation, PDF, email and template attachment documented | Attachment sends require an existing invoice. Verify generation workflow and the contracted +8h send on the trial. [Invoice guide](https://support.smoobu.com/hc/en-us/articles/360003162439-How-do-I-create-and-send-an-invoice-to-my-guest) |
| Property content | PASS · property and room reads | PASS · apartment details documented | Verify content scope against the existing discovery projection. [Apartment endpoint](https://docs.smoobu.com/#get-apartment) |
| Entitlement and cost | PASS · credentialed staging baseline | UNKNOWN · public plan pricing only | Professional Pre-Paid includes API access. Monthly pricing is €35 before VAT for the first property and €12 before VAT per additional property. Smoobu says trial accounts cannot create API keys. Current entitlement, any incremental charge and the VAT-inclusive total require account confirmation. [Plan pricing](https://support.smoobu.com/hc/en-us/articles/360003170680-How-much-does-Smoobu-cost-Plans-and-pricing-explained) · [API key eligibility](https://support.smoobu.com/hc/en-us/articles/360003170740-Use-the-Smoobu-API-get-an-API-key-set-up-webhooks-and-sign-your-requests) |

## QAF-003 thresholds

| Check | Threshold | Smoobu result |
| --- | --- | --- |
| Source observation age | ≤60 seconds | UNKNOWN · needs timestamped provider observations |
| Provider health last success | ≤5 minutes | UNKNOWN · needs evidence of the provider health signal across healthy and failed runs |
| Unambiguous block acknowledgement | ≤10 seconds | UNKNOWN · needs a timed isolated write |
| Full reconciliation | ≤15 minutes between successful runs, and after ambiguity, gap, or reconnect | UNKNOWN · needs recurring complete runs and fault recovery |
| Downstream block and cancellation | Both authorized OTA test calendars confirm state before Checkout or reopening | UNKNOWN · vendor-provided test channels and a timed trial are still needed |

The read-only probe reports property-read elapsed time and availability response age as observations from one execution. These do not measure upstream data age, channel connection health, block acknowledgement, or ongoing reconciliation.

## Running the isolated probe

[Capability smoke script](../../spikes/m0/channel-smoobu/scripts/capability-smoke.mjs)

```sh
node spikes/m0/channel-smoobu/scripts/capability-smoke.mjs --docs-only
```

For account reads, supply `SMOOBU_API_KEY` and `SMOOBU_API_SECRET` from the secret store. Set `SMOOBU_TRIAL_APARTMENT_ID` and `SMOOBU_TRIAL_CUSTOMER_ID` for the isolated apartment and set `CHANNEL_TRIAL_ACCOUNT_CONFIRMED=true` and `CHANNEL_NO_LIVE_OTA_CONFIRMED=true` after dashboard confirmation. Run the same command without `--docs-only`. The output contains aggregate counts and boolean observations. The availability endpoint uses POST to perform a read. The other requests use GET.

Use `SMOOBU_TRIAL_ARRIVAL` and `SMOOBU_TRIAL_DEPARTURE` to choose a known open stay and `SMOOBU_TRIAL_MODIFIED_FROM` and `SMOOBU_TRIAL_MODIFIED_TO` to cover a known synthetic booking or cancellation. The probe checks the first page of each list and fails if the sample is incomplete. An empty sample cannot establish reference or cancellation behavior.

## Verification

- The public-docs request passed. A run without credentials returned `ISOLATED_TRIAL_CONFIGURATION_REQUIRED` after the docs fetch. A synthetic fetch run exercised signing, quote parsing, cancellation read-back and redaction.
- All 75 Beds24 tests passed. The combined Beds24, backend integration and frontend contract baseline run passed 101 of 110 tests. Six backend tests received HTTP 401 during synthetic guest flows, and three frontend assertions expected demo markup or a header absent from the baseline. This run predates any runtime migration changes.

## Gate disposition

1. Obtain vendor evidence for an atomic caller identifier or equivalent safe lost-response recovery, and a verifiable webhook sender mechanism. If reference recovery remains unavailable, revisit provider selection.
2. If the gate is reopened, confirm the account plan, isolate a disposable apartment from live OTAs, and obtain explicit approval before any cost under [exit-plan C2](../m0-feasibility/exit-plan.md). Run the [synthetic trial protocol](../../spikes/m0/provider-readiness/protocols/channel.md) and record actual results.
3. Choose the guest communications owner and approve staging migration using the completed evidence. Phases 1–4 and the ADR decisions are pending.
