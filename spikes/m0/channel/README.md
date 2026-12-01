# M0-SPK-01 — channel access and provider comparison

Status: **conditional exit; public-documentation and controlled-fixture work complete, account-backed proof and human vendor decision remain open**  
Evidence date: 2026-10-29  
Owner: Lead Developer  
Trace: `ASM-001`, `ASM-002`, `ASM-005`, `FUN-011`–`FUN-014`, `NFR-006`, `NFR-008`, `NFR-011`, `RSK-001`, `QAF-003`, `ACC-005`

## Executive recommendation

Do not build direct Airbnb or Booking.com connectivity for this single property. Both platforms expose capable APIs, but their documented access model is for approved software/connectivity partners, with onboarding, connection permissions, security obligations, and certifications. A channel manager is the realistic primary route.

Run a controlled, non-production account trial of **Smoobu and Beds24** before selecting either. Smoobu is the leading developer-fit candidate because its public API explicitly supports reading, creating, updating, and cancelling reservations, blocked bookings, webhooks, HMAC request authentication, replay protection, and a guest-data scope. Beds24 is the leading fidelity/cost comparator because it documents rich two-way Airbnb and Booking.com connections, near-immediate import and sub-minute export, an API, EU/EEA processing commitments, and a low public entry price. **Lodgify is an alternate** if owner usability is weighted above the unresolved custom-API questions; its channel connectivity and owner experience are credible, but public evidence does not yet close API entitlement, temporary-block propagation, webhook authenticity, or controlled test access.

No candidate is approved for production. The decisive test is not merely importing OTA reservations: it is whether our application can create a temporary provider-side blocking reservation before opening Stripe Checkout, observe its propagation to both OTAs within a measured bound, then cancel or convert it safely. Until that is proven, `ASM-002` remains open.

**iCal is a continuity/read-only input, not an instant-booking authority.** Airbnb documents a three-hour automatic import cadence and warns that some externally blocked nights may not be blocked. In iCal-only mode, direct instant booking must close and the public experience must offer an honest contact/request path.

## Scope and evidence limits

This spike used current public first-party documentation and a deterministic synthetic fixture only. It did **not** contact vendors, create or modify accounts, accept terms, buy a plan, use credentials, use guest data, mutate a live/test channel, or make a commercial commitment. Marketing cadence claims are candidates for measurement, not service-level guarantees.

The fixture command is:

```sh
node spikes/m0/channel/scripts/evaluate-fixture.mjs spikes/m0/channel/fixtures/events.json
```

It demonstrates deduplication, version ordering, freshness evaluation, and fail-closed decisions. It is deliberately provider-neutral, contains no secrets or personal data, and is not production integration evidence.

## Platform-access findings

### Airbnb

- Airbnb's API terms make access program- and scope-specific and require an NDA, API terms, partner-specific terms, mandatory features, and security review. That is not a self-service one-property integration route.
- Airbnb documents channel-manager account authorization and listing mapping as the host-facing connection model and publishes a software-partner directory.
- Airbnb's official calendar documentation supports `.ics` import/export, imports up to two years, refreshes imported calendars automatically every three hours, and allows bounded manual refresh. It also warns that blocks originating elsewhere may not always block Airbnb. This is insufficient for an instant direct-booking promise.

### Booking.com

- Booking.com's APIs are explicitly for Connectivity Partners. The provider must maintain the integration as the API evolves and manage property connection types through the Provider Portal.
- Machine accounts are scoped by property connection, endpoint permission, and certification. PII/PCI-sensitive reservation endpoints can require additional compliance. Test and production machine accounts must be separate.
- The test-property path assumes Connectivity Portal access, a machine account, permissions, legal-entity setup, and account-manager/support involvement. It is useful for a provider integration, not a zero-onboarding host API.

**Disposition:** reject direct platform integrations for the initial architecture. Revisit only if the business intentionally becomes a connectivity provider or a platform grants an appropriate host-facing program.

## Provider/data/cost matrix

Prices are public list prices observed on 2026-10-29, exclude VAT and OTA fees unless stated, and are not quotes. Exact French billing, trial/API entitlement, cancellation terms, and total cost require human review before commitment.

| Route | Airbnb + Booking route | Data and event fidelity | Public cadence/freshness evidence | Test/API access | Public one-property cost | EU/security/portability evidence | Exit assessment |
|---|---|---|---|---|---|---|---|
| Direct Airbnb + Booking APIs | Airbnb partner program plus Booking.com Connectivity Partner onboarding | Potentially richest, but access is the blocker | Platform-specific; no host-level SLO established | Partner onboarding, scopes/connections, machine accounts, certifications | Not publicly reducible to a one-property price | Large custom compliance/operations surface; separate secrets and non-production accounts required | **Reject for now**; high lock-in and maintenance |
| **Smoobu** | Publicly advertises API channel connections to both; Airbnb lists Smoobu as a software partner | API docs expose availability/prices, booking create/update/cancel, `is-blocked-booking`, and reservation webhooks; PII scope can be limited | Smoobu says connected-channel changes usually land in minutes and markets real-time sync; must be measured | API keys require a paid account; trial activation requires support. Public docs ask developers to contact Smoobu before coding | Professional Prepaid €35 monthly, €31.50/month annual, €28/month two-year; 0% booking fee. Flex €29/month + 0.9% | Art. 28 GDPR DPA/TOMs; HMAC requests with timestamp/nonce; legacy API key sunsets 2026-10-31; customer data deletion/anonymization within 120 days after termination, subject to instructions/law | **Trial shortlist #1**. Best public custom-integration fit; webhook authenticity and propagation must be proved |
| **Beds24** | Advertises preferred/premier Airbnb/Booking.com partnerships and certified two-way connections | Capability table covers availability, prices, restrictions, reservations, modifications, cancellations, and content; API v2 exists | Capability table reports instant average import and under-one-minute export for Airbnb API; Booking capability must be captured during trial | Free trial advertised; public docs do not prove every required API/write operation is trial-enabled | From €15.50/month plus €0.55/month per channel link; calculator, VAT, and low-payment handling can alter total | Beds24 GmbH (Germany) Art. 28 DPA; DPA says EU/EEA processing unless controller consents and Chapter V conditions apply; machine-readable export is described in current terms | **Trial shortlist #2**. Strong fidelity/cost evidence; prove developer ergonomics, block writes, events, and exact total |
| **Lodgify** | Public channel manager describes direct API connections to Airbnb and Booking.com; Airbnb lists Lodgify Preferred+ | Unified calendar, prices, content, reservations; public custom API exists, but required block/event semantics are not yet proven | Markets real-time channel synchronization; no binding public SLO found | Seven-day no-card trial advertised; custom API plan entitlement/sandbox/webhook proof remains open | Basic advertises $14/month annual for one property; current currency, billing term, tax, and custom-API entitlement need confirmation | UK entity privacy policy describes GDPR/UK safeguards and international-transfer mechanisms; DPA is incorporated by terms | **Alternate**. Include only if usability merits outweigh unresolved integration evidence |
| iCal only | Airbnb and compatible Booking/calendar URLs | Unavailable date ranges only; weak identity, price, rule, modification, and conflict semantics | Airbnb imports every 3 hours; Beds24 documents 15-minute inbound processing but outbound cadence is controlled by Airbnb | Easy controlled fixtures; real private URLs are credentials and must never enter clients/logs | Usually included in platform tools | Minimal data is an advantage, but secret URLs need vaulting/redaction/rotation; export and history are weak | **Fallback only**; no instant direct booking |

## Required controlled account trial

The next step requires separate human authorization to create non-production vendor accounts or enable API access. Use invented property/guest data only, separate credentials, and no real OTA listing unless the human separately approves a controlled test connection.

Run the same scriptable scenario against Smoobu and Beds24:

1. Confirm plan and API entitlement, authentication/rotation, least-privilege or guest-data exclusion, rate limits, webhook signing/authentication, delivery retry, event ordering, replay, and polling/reconciliation APIs.
2. Read availability for a synthetic future stay and record provider generation time, response time, and source semantics.
3. Create a temporary blocked reservation through the provider API. Prove it appears in provider availability and, in an authorized OTA test connection, blocks both Airbnb and Booking.com before checkout would open.
4. Repeat at least 30 times across ordinary, concurrent, duplicate, delayed, and timeout cases. Record p50/p95/p99 acknowledgement and propagation, not just the best result.
5. Cancel/expire the block and prove both OTAs reopen only after provider confirmation. Exercise ambiguous timeout, late success, duplicate event, modification, cancellation, reconnect, credential revocation, and provider outage.
6. Import new/modified/cancelled reservations from each OTA. Verify stable external IDs, timestamps/version or cursor semantics, property mapping, local-night boundaries, status, source, price/currency, guest-data scope, and recovery after a missed event.
7. Export all useful configuration/reservation data, revoke access, and document deletion, retention, cancellation, support, and switching steps.
8. Have the owner perform daily health/reconciliation tasks on mobile and desktop. A technically adequate connector that the owner cannot safely operate is not acceptable.

Pass requires reproducible evidence that temporary blocks and cancellations propagate within the approved risk threshold, an authenticated event or reliable polling/reconciliation path, least-privilege access, complete operational visibility, acceptable owner workflow, exportability, and approved cost/terms. Any missing or ambiguous write result must close direct booking.

## Proposed provider-neutral boundary

Keep the local ledger authoritative for application decisions; treat the provider as the external-distribution gateway. Do not make an external call inside a database transaction.

Required connector capabilities:

- `readAvailability(property, range)` returning source generation/observation time;
- `createBlock(commandId, stay, expiry)` returning a durable provider reference and explicit status;
- `cancelBlock(commandId, providerReference)` with idempotent/observable outcome;
- imported reservation new/modified/cancelled events with stable source identity and version/cursor;
- `reconcile(range)` returning a complete comparable snapshot;
- health containing last attempt, last success, event/poll cursor, lag, connection state, conflicts, and operator action;
- export/disconnect support and redacted structured audit evidence.

The provider must not become the only copy of quote, hold, accepted terms, payment, account, document, or audit state.

## Booking hold saga

Cross-system atomicity is impossible, so direct booking must be a compensating saga:

1. Revalidate a fresh provider snapshot and atomically allocate a local hold.
2. Create a provider-side temporary block using the local command/idempotency key.
3. Open Stripe Checkout **only after** the provider acknowledges the block and the trial-proven propagation contract is satisfied.
4. If the write fails or is ambiguous, do not open Checkout; retain a safe local state and reconcile by command/reference before retry or release.
5. On hold expiry or payment failure, request provider cancellation. Keep inventory unavailable/manual-review until cancellation and reconciliation prove the safe resulting state.
6. On payment success, convert local hold to confirmed reservation and retain/convert the provider block according to the proven connector workflow. Never infer success from the browser redirect.

## Provisional freshness and fail-closed policy

These are conservative starting thresholds for the trial, not vendor promises. The final values require measured evidence and Product Owner/human approval under `QAF-003`.

| Condition | Proposed decision |
|---|---|
| API/channel-manager availability observation at quote/hold | Must be no more than **60 seconds** old |
| Last successful provider event/poll/health check | Must be within **5 minutes** |
| Block command acknowledgement | If no unambiguous acknowledgement within **10 seconds**, do not open Checkout; reconcile before release/retry |
| Event sequence/cursor gap, webhook/auth failure, provider disconnect, or conflicting occupancy | Close affected dates immediately; require full reconciliation |
| Safety-net full reconciliation | At least every **15 minutes**, plus after reconnect, ambiguous command, cursor gap, or operator request |
| Reopening after stale/conflict/outage | Only after successful complete reconciliation and no unresolved conflict; never merely because a timer elapsed |
| iCal-only mode | Disable instant booking. Keep content visible and offer a contact/request path. Treat imported state older than **3 hours 15 minutes** as stale for display/alerting, but do not interpret a fresh poll as sufficient for instant booking |

The fixture evaluator implements the 60-second snapshot, five-minute health, and explicit conflict/gap fail-close decisions. The ten-second command threshold must be exercised with a real controlled provider because a static fixture cannot prove network or OTA propagation.

## Owner visibility and operations

The owner view must expose, per connection and property: provider/source, connection mode, last attempt, last success, source generation time, observed lag, next retry, cursor/reconciliation state, conflicts, booking-enabled decision and reason, manual refresh/reconcile action, and escalation/runbook link. It must never expose API keys, tokens, webhook secrets, private iCal URLs, raw guest PII, or access codes.

Alerts must distinguish provider disconnected, stale read, failed/ambiguous block, event gap, overlapping external occupancy, cancellation not confirmed, and reconciliation mismatch. Manual edits require an audit entry and must not silently overwrite a confirmed stay.

## Risks and objections

| Risk/objection | Consequence | Required disposition |
|---|---|---|
| Provider marketing says “real time” without a contractual/measured bound | Checkout may race an OTA booking | Measure trial propagation; approve a threshold or reject |
| API can create a booking but not a short-lived OTA-visible block | Payment window is unsafe | Reject for instant booking or redesign to request-to-book |
| Provider acknowledgement does not mean both OTAs are blocked | False safety signal | Require downstream evidence/defined provider contract and reconciliation |
| Webhooks are unsigned or cannot be replayed/reconciled | Forged/missed events corrupt state | Authenticate at ingress where supported; otherwise use allowlisted secret endpoint plus polling, and assess residual risk explicitly |
| Trial omits paid API/channel behavior | False feasibility result | Trial exact intended plan/features before selection |
| Smoobu custom development requires contact/support enablement | Schedule/access dependency | Human authorizes vendor contact only after shortlist approval |
| Beds24 flexibility adds configuration/operator complexity | Owner mistakes or unsafe mapping | Owner usability test and configuration export/review |
| Guest PII is over-collected from OTAs | GDPR/security exposure | Disable guest-data scope unless justified; map/minimize fields; review DPA/subprocessors |
| iCal URLs leak | Anyone holding the URL can read calendar data | Store as secrets, redact logs/client responses, rotate after suspected exposure |
| Provider outage/discontinuation or price change | Booking closure or forced migration | Provider-neutral boundary, local ledger, regular exports, documented disconnect/switch exercise |
| Two systems both push inventory without loop identity | Feedback loop or accidental reopening | Stable command/source IDs, echo suppression, precedence rules, conflict work items |

## Human decisions required

No decision below is implied by this research:

1. **Authorize or decline controlled trial accounts** for Smoobu and Beds24, including synthetic data and any separately approved test-channel connection. Vendor contact is separately authorized only if required for trial API enablement.
2. After trial evidence, **select a provider and billing term** or reject all candidates. Any subscription, annual/two-year commitment, OTA remapping, or contract/DPA acceptance is a material spend/lock-in approval.
3. Approve the final `QAF-003` freshness, propagation, reconciliation, closure, recovery, and owner-response thresholds based on measurements.
4. Confirm that **iCal-only mode disables instant booking**. If the business wants a weaker posture, record the residual double-booking risk and exact operational control as an explicit requirements change; engineering recommends against it.
5. Approve the guest-data scope, DPA/subprocessor/transfer posture, retention/deletion terms, export format, and incident/support expectations with appropriate privacy/legal input.
6. Confirm which existing Airbnb and Booking.com accounts/listings may eventually be remapped and who owns opening-calendar reconciliation and sign-off (`INP-008`, `DEP-005`).

## Exit status against M0-SPK-01

| Exit evidence | Status |
|---|---|
| Provider/data/cost matrix | Complete from public primary sources; commercial quote still requires human/vendor action |
| Controlled fixture or sandbox evidence | Synthetic fail-closed fixture complete; account-backed block/propagation sandbox proof remains open |
| Fallback threshold | Provisional policy documented; final values require trial measurements and human approval |
| Risks and exit path | Complete for shortlist decision; actual export/disconnect exercise remains open |
| Human decision package | Complete above |

Therefore M0-SPK-01 is **not fully closed**. It is ready for Product Owner review and a human decision on controlled trial authority; it must not be represented as provider validation or architecture approval.

## Primary sources

Platform access and iCal:

- [Airbnb: sync calendars and refresh cadence](https://www.airbnb.com/help/article/99)
- [Airbnb API terms](https://www.airbnb.com/help/article/3418)
- [Airbnb software partners](https://www.airbnb.com/software-partners)
- [Airbnb: use a channel manager](https://www.airbnb.com/help/article/3304)
- [Booking.com Connectivity APIs overview](https://developers.booking.com/connectivity/docs)
- [Booking.com authentication and machine accounts](https://developers.booking.com/connectivity/docs/authentication)
- [Booking.com endpoint connections and certifications](https://developers.booking.com/connectivity/docs/connections-api/mapping-connections)
- [Booking.com test-property prerequisites](https://developers.booking.com/connectivity/docs/tut-ready-to-check)

Providers:

- [Smoobu API documentation](https://docs.smoobu.com/)
- [Smoobu API access and webhook setup](https://support.smoobu.com/hc/en-us/articles/360003170740-Use-the-Smoobu-API-get-an-API-key-set-up-webhooks-and-sign-your-requests)
- [Smoobu pricing](https://www.smoobu.com/en/pricing/)
- [Smoobu DPA](https://www.smoobu.com/en/terms/dpa/)
- [Smoobu channel manager](https://www.smoobu.com/en/channel-manager-vacation-rental/)
- [Beds24 channel capabilities](https://wiki.beds24.com/index.php/Channel_Manager_Capabilities)
- [Beds24 API v2](https://wiki.beds24.com/index.php/Category:API_V2)
- [Beds24 pricing](https://admin.beds24.com/pricing.html)
- [Beds24 DPA](https://www.beds24.com/dataprocessingagreement.html)
- [Beds24 terms, including export](https://beds24.com/de/company/eula-november)
- [Lodgify pricing](https://www.lodgify.com/pricing/)
- [Lodgify channel manager](https://www.lodgify.com/vacation-rental-channel-manager/)
- [Lodgify API reference](https://docs.lodgify.com/reference)
- [Lodgify privacy policy](https://www.lodgify.com/privacy/)
- [Lodgify terms and DPA reference](https://www.lodgify.com/terms/)

