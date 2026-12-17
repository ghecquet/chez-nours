# Beds24 API V2 — read-only smoke evidence

Date: 2026-11-03 (recaptured after fixed-price setup)  
State: bounded read-path evidence only  
Implementation: `spikes/m0/channel-beds24/`  
Related: M2 kickoff plan, ADR-001, ADR-005, M0 channel trial protocol

## Result

The local adapter loaded `BEDS24_REFRESH_TOKEN`, `BEDS24_PROPERTY_ID`, and `BEDS24_ROOM_ID` from ignored `walking-skeleton/.env.local`. No secret or provider identifier was printed or copied into this artifact. The refresh succeeded, and property/room IDs in the response matched the configured IDs.

The smoke made sequential `GET` calls only: token refresh, property/room lookup, calendar, availability, and calculated offers. The initial read returned one matching calendar row with one date-range entry and no calculated offer. After the owner configured a Beds24 fixed price, the same read-only smoke returned one matching calendar row, two available check-in dates for the two-night request, and one calculated offer. The offer is provider observation only; it is not yet the local direct quote or a conclusion about channel propagation.

A separate read-only offer boundary check for the same stay returned one offer for six adults and zero offers for seven adults. This is consistent with the owner-confirmed six-guest capacity, but remains provider observation; Chez Nours must keep its own capacity and quote enforcement authoritative.

The smoke CLI intentionally reported only `identityMatched`, row/entry counts, the requested date range, and aggregate availability/offer counts. It did not output names, IDs, prices, response bodies, URLs, request headers, access token, or refresh token. The account/property's synthetic-vs-live status and token scopes were not independently inspected in this read-only run; therefore no assertion of synthetic isolation or least-privilege scope is made here.

## Code and test evidence

- The adapter is in an isolated M0 spike directory and exposes read methods only. Every fetch is explicitly `GET`; redirect following is rejected; official API hosts are allowlisted; requests use a bounded timeout; errors are mapped to fixed codes/statuses without response-body details.
- Access tokens are kept in process memory and refreshed from the configured refresh token before expiry. The refresh token itself is never emitted or persisted by the adapter.
- Property/room identity, calendar, availability, and offers are filtered to configured IDs and projected onto minimal fields. Pagination uses numeric pages, checks `pages.nextPageExists`, is bounded, and does not follow provider-supplied URLs.
- Mocked validation: `node --test spikes/m0/channel-beds24/test/*.test.mjs` passed **6/6** before final pagination/token-expiry hardening. The same command passed **6/6** after hardening. All HTTP behavior in this suite is mocked; it does not touch Beds24.
- Live read-only smoke: `node --env-file=walking-skeleton/.env.local spikes/m0/channel-beds24/scripts/read-only-smoke.mjs` completed after network access was allowed. A first sandboxed attempt could not access the network and failed with a redacted `BEDS24_NETWORK_ERROR`; it performed no successful provider read. The successful attempt made reads only. No writes, account changes, property mapping, OTA propagation, or cleanup operations occurred.

## Official API semantics and safety notes

The adapter follows the [official Beds24 API V2 OpenAPI](https://beds24.com/api/v2/apiV2.yaml) and [API V2 guide](https://wiki.beds24.com/index.php/API_V2.0): `GET /authentication/token` takes the `refreshToken` header and returns a short-lived access `token`; subsequent calls use the `token` header. `/authentication/setup` exchanges an invite code and is not used. The reads use `GET /properties` filtered by `id` and `roomId`, `GET /inventory/rooms/calendar`, `GET /inventory/rooms/availability` with its documented last-night `endDate`, and `GET /inventory/rooms/offers` with explicit occupancy. The official OpenAPI marks `GET /properties` Beta; Beds24 also states there is no API sandbox. API credit limits are account-shared, so avoid repeated exploratory reads.

Beds24 documents that a refresh token can mint tokens with read and write capability according to selected scopes. The adapter's method allowlist guarantees that this code sends only GET, but a broader-scoped refresh token remains a credential risk outside this code. For further trial work, use an invite configured for the minimum property/inventory read scopes, inspect the token's scope/restriction metadata through an approved redacted path, and verify the account/property is synthetic before any external mutation. Do not enable the write endpoints as part of this spike.

## Disposition

This closes only a narrow API V2 read-connectivity smoke for the configured IDs. It does not prove that the account/property is a disposable synthetic setup, API write entitlement or safe idempotency, Beds24 event authentication, webhook/poll completeness, OTA propagation, channel-manager suitability, current plan cost/terms, DPA approval, or the local-to-provider booking saga. No local availability/quote rules changed. M2 remains `proposed-kickoff`; instant booking and all external writes remain disabled pending human/environment gates and QA review.
