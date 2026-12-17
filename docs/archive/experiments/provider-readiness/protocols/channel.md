# Channel trial protocol — Smoobu and Beds24

Run independently against both candidates. This protocol never authorizes connecting the real Chez Nours listing. If a vendor cannot supply a synthetic property plus authorized Airbnb and Booking.com test connections, record the downstream propagation step as blocked; do not substitute a live listing.

## Preflight and minimum scope

Required scopes/capabilities:

- read property mapping, availability, reservations/blocked bookings, status/version timestamps, and reconciliation range;
- create/update/cancel **blocked** synthetic reservations for the one allowlisted test property;
- register/read events or webhooks if the trial supports them, with signing/authentication and replay details;
- export synthetic configuration/reservations and disconnect/revoke access;
- exclude guest PII scope unless the candidate cannot operate without it and privacy approval is separately recorded.

```sh
node scripts/preflight.mjs channel-smoobu --offline
node scripts/preflight.mjs channel-beds24 --offline

# After secret-manager injection and dashboard confirmation only:
node scripts/preflight.mjs channel-smoobu
# or
node scripts/preflight.mjs channel-beds24
```

Expected preflight output is `ready: true`, contains no token/property value, and makes no network call. The operator must also capture current official endpoint/auth documentation for the entitled plan. Do not guess an endpoint or authentication header from this repository.

## Synthetic command contract

Use `fixtures/synthetic-scenario.json`. Map the provider's official API/console operations to these neutral commands and record only normalized output:

```text
readAvailability(propertyId, 2028-11-13..2028-11-15)
createBlock(cn-m0-channel-block-001, propertyId, stay, expiresAt)
readBlock(providerReference)
reconcile(propertyId, 2028-11-12..2028-11-16, cursor?)
cancelBlock(cn-m0-channel-cancel-001, providerReference)
readConnectionHealth(propertyId)
exportSyntheticData(propertyId)
```

Every write uses the provider's idempotency/external-reference field when available. If unavailable, record that as a material defect and reconcile before any retry. Store provider references only in the redacted evidence file; never log request headers or raw guest objects.

## Execution

1. Read the baseline provider calendar and both authorized OTA test calendars. Assert the fixture nights are open and source observation is no more than 60 seconds old.
2. Create the block with the fixture command ID. Record request start, provider acknowledgement, first provider-calendar observation, first Airbnb test observation, and first Booking.com test observation.
3. Repeat the same command. It must return/reconcile to the same provider object and not create another block.
4. Submit a concurrent second command for the same nights. It must conflict or remain fail-closed; never accept two independent confirmed blocks.
5. Simulate an ambiguous client timeout by discarding one response, then query/reconcile by command/reference before retrying.
6. Cancel using the fixture cancel ID. Dates remain closed locally until provider plus both OTA test connections show cancellation/open state.
7. Exercise imported new/modified/cancelled synthetic OTA reservations, duplicate event, out-of-order event, missed event/cursor gap, disconnect/reconnect, revoked token, and provider outage.
8. Run 30 block/cancel cycles per candidate. Compute p50/p95/p99 for provider acknowledgement and each downstream propagation direction. Averages or best cases alone do not pass.
9. Exercise full reconciliation after every ambiguity/gap/reconnect. Confirm stable external IDs, source, local-night boundaries, status, version/cursor, price/currency scope, and echo/loop suppression.
10. Have the owner execute health, conflict, reconcile, cancel, export, and disconnect tasks on desktop and mobile.

Expected safe result: acknowledged block within the proposed ten seconds; both authorized test channels blocked before Checkout eligibility; complete cancel propagation before reopening; deterministic recovery from ambiguity/gaps; no guest PII or loop. Any absent or ambiguous downstream state yields `BOOKING_CLOSED`, not a retry that may duplicate the write.

## Cleanup

1. List every synthetic block/reservation/event subscription by run ID and provider reference.
2. Cancel remaining objects and reconcile provider plus both OTA test calendars to the original baseline.
3. Remove test webhook/event endpoint, disconnect both test channels, export test configuration/evidence, and revoke the API token.
4. Confirm no synthetic object remains and no real property/listing was mapped. Mark cleanup `COMPLETE`.
5. If any cancellation or disconnection is ambiguous, keep booking closed, mark cleanup `FAILED_CLOSED`, alert the owner, and assign provider-support follow-up. Never hide it by deleting local evidence.

## Stop conditions

Stop without mutation if the account shows a real property, live OTA listing, real guest data, missing API entitlement, unknown plan cost, unverifiable webhook, overly broad token with no mitigation, or any provider UI that cannot distinguish test from production. Vendor contact, trial activation, paid API access, or plan change requires the human authorization recorded in `CHANNEL_COMMERCIAL_AUTHORIZATION`.
