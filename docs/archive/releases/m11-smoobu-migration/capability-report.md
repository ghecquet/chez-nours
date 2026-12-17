# M11 Smoobu capability spike

**2026-12-01 · Phase 0 gate · HOLD staging migration · Production NO-GO**

Smoobu documents a stay-level price and a modified-date filter. The account trial recovered a synthetic block by an exact note marker after withholding the create response ID. An identical sequential retry was rejected. Two concurrent creates for the same apartment and dates both succeeded and produced two active blocks. The migration remains on hold because the provider did not enforce conflict protection for concurrent requests.

The public documentation returned HTTP 200 in the smoke script. The provided HMAC credentials also returned HTTP 200 from the read-only apartment list. The API returned one apartment, consistent with the dashboard, which lists only the real Chez Nours property. Automatic approval review blocked adding an apartment because it could incur a recurring charge.

The owner authorized use of the existing apartment and a temporary booking-engine pause. The dashboard showed no connected OTA portals or communication templates. The booking engine was disabled and verified after page reload before writes. After cancelling all synthetic blocks, the engine was restored and verified active after reload. The read-only property, availability and rates endpoints returned HTTP 200 for the 2027-02-02 through 2027-02-04 sample. Availability included the apartment, but there were no priced nights and no stay quote for that sample.

## Capability comparison

PASS indicates that the feature is documented or demonstrated at the stated evidence level. GAP marks a missing documented contract or an explicit limitation. UNKNOWN requires account evidence or vendor confirmation. A documentation PASS does not close the account trial.

| Capability | Beds24 staging baseline | Smoobu | Evidence and remaining check |
| --- | --- | --- | --- |
| Authentication | PASS · existing read and write clients | PASS · documented HMAC | The [API reference](https://docs.smoobu.com/#hmac-authentication) lists 2026-10-31 as the legacy sunset. [Smoobu’s rollout notice](https://www.smoobu.com/en/blog/smoobu-updates/) reports enforcement on 2026-11-17. Verify a new key with guest-data access disabled in the trial. |
| Rate limit | UNKNOWN · no comparable measurement here | PASS · documented 700 requests per minute | Verify normal response headers. A load test is unnecessary for this check. [API rate limits](https://docs.smoobu.com/#rate-limit) |
| Availability and rates | PASS · room availability and calendar reads | PASS · documented | Stay availability plus nightly rate, minimum stay and inventory reads. Check apartment scope, enabled dates and rate coverage. [API reference](https://docs.smoobu.com/#smoobu-availability) |
| Server-side quote | PASS · offers price in bounded staging | PASS · documented stay total and currency | Availability accepts guest count and can return a price for the apartment and stay. Check acceptance of HMAC on this endpoint, currency units and rounding, fees and taxes, occupancy, and behavior on closed nights. [Availability endpoint](https://docs.smoobu.com/#smoobu-availability) |
| Booking create and cancel | PASS · bounded M7 staging saga | PASS · endpoints documented | Create returns a booking ID. DELETE by ID is documented to retain the booking as cancelled. Verify synthetic create, cancel and read-back by ID. [Booking API](https://docs.smoobu.com/#create-booking) |
| Cancelled rows in default list and ID read-back | GAP · default lookup omitted cancelled rows in M7 | PASS · observed for three cancelled synthetic blocks | All three read back as cancelled by ID and appeared in both the default and `showCancellation=true` scoped lists. Modified-time advancement remains unverified. [Booking list](https://docs.smoobu.com/#get-bookings) |
| Caller reference and lost-response recovery | PASS · staging recovery uses `reference` plus returned ID. M7 found `apiReference` empty. | GAP · recovery worked once with a note marker, but concurrent duplicate prevention failed | The notes marker round-tripped in the list and direct ID read with the supplied key. There is no documented uniqueness contract or query by marker. [Create booking](https://docs.smoobu.com/#create-booking) · [M7 QA evidence](../m7-direct-booking-activation/qa-report.md) |
| Modified-since query | PASS · staging reconciliation uses the worker and authoritative booking reads | PASS · documented day-granularity filter | `modifiedFrom` and `modifiedTo` use calendar dates. Verify timezone and inclusive boundaries, pagination under concurrent edits, lifecycle coverage and deletion recovery before accepting this as a sync cursor. [Booking list](https://docs.smoobu.com/#get-bookings) |
| Blocked booking and OTA propagation | UNKNOWN · downstream test-channel propagation is still unproven | PASS · API block semantics witnessed. UNKNOWN · OTA propagation. | Channel 11 created rows that read back with `is-blocked-booking`. Downstream timing requires authorized synthetic connections. [API channel list](https://docs.smoobu.com/#channels) · [Calendar sync guide](https://support.smoobu.com/hc/en-us/articles/360006559560-How-does-Smoobu-keep-my-calendars-in-sync) |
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

## Guest email trial · 2026-12-03

The Chez Nours Smoobu account had no templates. A confirmation template is now saved with **Manual sending only**. The project subjects were reused, with French as the default and explicit English and Spanish variants. The three previews resolved the first name, property, arrival and departure dates, guest count and stay total from a synthetic booking. The test copy uses those verified fields and a reply invitation. The remaining M9 fields, including the outstanding balance, cancellation link and guest login, need their production equivalents verified before promotion. Inbox delivery is pending a confirmed test recipient. [M9 message catalogue](../m9-guest-communications/plan.md#template-catalogue) · [Smoobu Communication](https://login.smoobu.com/en/custom-mail)

| M9 message | Smoobu equivalent and acceptance check |
| --- | --- |
| Booking confirmation | Native booking notification runs when the Smoobu booking is created. Staging now asks Smoobu to send the French, English or Spanish confirmation after verified Stripe payment and paid-state readback. A Chrome trial verified that the submitted email reached the Smoobu booking and that cancelling it did not submit a confirmation. Local tests verified one send on payment, no duplicate on replay and no send to a mismatched recipient. Live inbox delivery remains to be verified. |
| Payment received | The app needs to trigger the receipt after payment verification. Smoobu’s paid status is a condition evaluated when a message is due. Verify the amount, balance and replay behavior. |
| Payment due | A timed reminder can use the unpaid condition. Verify the payment link, deadline and outstanding amount, and suppress reminders for expired or cancelled bookings. Smoobu’s documented balance placeholder is based on the recorded prepayment. |
| Preparation at arrival −14, −7 and −3 days | Native arrival offsets. Verify short-notice stays and substitute the appropriate check-in or app link. |
| Arrival guide at −2 days and blocked-access message | Keep the access decision in the app. Verify payment, required police forms, release timing and cancellation status together. An app-initiated send through Smoobu is a candidate once the API delivery path is tested. |
| Arrival-day welcome and in-stay check-in | Native arrival day and a time window cover date-based messages. An exact offset of four hours after actual check-in requires app scheduling. |
| Departure reminder at −1 day | Native departure offset. Verify the displayed departure time and cancellation suppression. |
| Invoice at departure +8 hours | A Smoobu template can attach an existing invoice. Verify invoice creation, attachment delivery and the exact offset separately. |
| Thank-you and review at departure +1 and +3 days | Native departure offsets for direct guests. Verify the review link and any channel limits before onboarding OTAs. |
| Cancellation | Native cancellation trigger. Verify the refund status against the application or payment provider before including it in the guest message. |

Timing comes from the executable [M9 communications contract](../../../../booking/services/beds24/config/communication-contract.json). Provider evidence for the native triggers, payment condition, manual mode and attachment behavior is in the [Smoobu automation guide](https://support.smoobu.com/hc/en-us/articles/360003170840-Set-up-automated-messages-to-your-guests). The [Smoobu messaging API](https://docs.smoobu.com/#send-message-to-guest) accepts a rendered subject and body. Its documented request does not accept a saved template ID.

## QAF-003 thresholds

| Check | Threshold | Smoobu result |
| --- | --- | --- |
| Source observation age | ≤60 seconds | UNKNOWN · needs timestamped provider observations |
| Provider health last success | ≤5 minutes | UNKNOWN · needs evidence of the provider health signal across healthy and failed runs |
| Unambiguous block acknowledgement | ≤10 seconds | Single create returned in 476 ms. Concurrent requests both returned success in 525–526 ms, leaving an ambiguous conflict. The threshold is unaccepted. |
| Full reconciliation | ≤15 minutes between successful runs, and after ambiguity, gap, or reconnect | UNKNOWN · needs recurring complete runs and fault recovery |
| Downstream block and cancellation | Both authorized OTA test calendars confirm state before Checkout or reopening | UNKNOWN · vendor-provided test channels and a timed trial are still needed |

The read-only probe reports property-read elapsed time and availability response age as observations from one execution. These do not measure upstream data age, channel connection health, block acknowledgement, or ongoing reconciliation.

## Running the isolated probe

[Capability smoke script](../../../../booking/services/smoobu/scripts/capability-smoke.mjs)

```sh
node spikes/m0/channel-smoobu/scripts/capability-smoke.mjs --docs-only
```

For account reads, supply `SMOOBU_API_KEY` and `SMOOBU_API_SECRET` from the secret store. Set `SMOOBU_TRIAL_APARTMENT_ID` and `SMOOBU_TRIAL_CUSTOMER_ID` for the isolated apartment and set `CHANNEL_TRIAL_ACCOUNT_CONFIRMED=true` and `CHANNEL_NO_LIVE_OTA_CONFIRMED=true` after dashboard confirmation. Run the same command without `--docs-only`. The output contains aggregate counts and boolean observations. The availability endpoint uses POST to perform a read. The other requests use GET.

Use `SMOOBU_TRIAL_ARRIVAL` and `SMOOBU_TRIAL_DEPARTURE` to choose a known open stay and `SMOOBU_TRIAL_MODIFIED_FROM` and `SMOOBU_TRIAL_MODIFIED_TO` to cover a known synthetic booking or cancellation. The probe checks the first page of each list and fails if the sample is incomplete. An empty sample cannot establish reference or cancellation behavior.

## Verification

- The public-docs request passed. A run without credentials returned `ISOLATED_TRIAL_CONFIGURATION_REQUIRED` after the docs fetch. A synthetic fetch run exercised signing, quote parsing, cancellation read-back and redaction.
- All 75 Beds24 tests passed. The combined Beds24, backend integration and frontend contract baseline run passed 101 of 110 tests. Six backend tests received HTTP 401 during synthetic guest flows, and three frontend assertions expected demo markup or a header absent from the baseline. This run predates any runtime migration changes.

## Gate disposition

1. The PostgreSQL booking path now serializes local hold and provider-write claims. A claimed write stays blocked for reconciliation if the runner stops before recording its result. An operator must check the provider by command reference before deciding how to resolve the claim. Booking sources outside Chez Nours still require a provider safeguard or conflict reconciliation before Checkout can be accepted.
2. Obtain vendor evidence for the recovery contract and a verifiable webhook sender mechanism before completing the [synthetic trial protocol](../../experiments/provider-readiness/protocols/channel.md).
3. Choose the guest communications owner and approve staging migration using the completed evidence. Phases 1–4 and the ADR decisions are pending.

### Overlap and lost-response experiment

| Case | Observed |
| --- | --- |
| Create with channel 11 and a synthetic email | HTTP 200 in 476 ms. Smoobu required an email even for the block, so the test used a reserved, non-deliverable address. |
| Simulated lost response without webhook delivery | A list scoped to apartment and stay found exactly one matching `notice` marker. The authoritative ID read matched the marker, dates, and blocked flag. The create response ID was retained only for cleanup. |
| Identical sequential retry on 2027-02-02 through 2027-02-04 | HTTP 400 with a conflict error. Exactly one active block remained. |
| Concurrent creates on 2027-02-09 through 2027-02-11 | Both returned HTTP 200, with two distinct marker-matched active blocks on the same dates. |
| Cleanup | All three synthetic blocks cancelled by ID. Both scoped list variants and direct ID reads showed the cancelled records. Zero active entries remained, and the availability API reported both stays available after the engine was restored. |

### Reproduction procedure

1. Capture the scoped reservation list and open availability baseline for a synthetic stay. Confirm that there are no live channel links or guest-message automation targets on the trial apartment.
2. Create a synthetic block using channel 11 and a fresh random marker in the documented `notice` field. Discard the response ID from the recovery path. Record acknowledgement timing independently so the recovery path has to identify the block using API reads alone. [Booking create](https://docs.smoobu.com/#create-booking)
3. Read back the candidate using the apartment and stay. Require one exact marker match, the expected block flag, and matching dates in a direct ID read. Repeat without using any webhook. Smoobu says keys without guest-data access return empty notes. If the marker is unavailable, the result is inconclusive unless a supported alternative can identify the original booking. Never adopt an entry solely because the dates match. [API key and guest-data behavior](https://support.smoobu.com/hc/en-us/articles/360003170740-Use-the-Smoobu-API-get-an-API-key-set-up-webhooks-and-sign-your-requests)
4. On the isolated apartment only, deliberately submit the same create again and verify that the original is still the only active block. Repeat on separate synthetic dates with two concurrent creates and distinct markers. Record the HTTP results and count the resulting active blocks. Also verify that an unrelated block for the same dates cannot be mistaken for the app's original request.
5. Cancel only the synthetic entries from this run. Verify their status by ID and by scoped lists with and without `showCancellation`. Confirm that availability returns to the baseline. Record the dates and sanitized results, including any unresolved cleanup.
