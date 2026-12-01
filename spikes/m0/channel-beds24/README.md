# Beds24 API V2 read-only spike

This isolated spike refreshes an access token from a local refresh token and reads one configured property/room identity, a review-only property content/config projection, calendar, availability, and calculated offers. It sends only `GET` requests. It contains no write operation and must not be promoted to application integration without a separate review and explicit trial/production gates.

## Official API semantics used

- API V2 recommends `/v2`; the supported base defaults to `https://api.beds24.com/v2` and can be set to the official `https://beds24.com/api/v2` host through `BEDS24_API_BASE_URL`.
- Refresh access with `GET /authentication/token` and the `refreshToken` header. Use the returned short-lived access token in the `token` header for subsequent reads. Do not call `/authentication/setup` with a refresh token; that endpoint exchanges an invite code.
- Read identity with `GET /properties?id=…&roomId=…&includeAllRooms=true`.
- Read a bounded owner-review content/config projection from the same `GET /properties` endpoint, requesting only French, English, and Spanish texts (`includeLanguages`) and property/room text groups (`includeTexts`). The projection allowlists names, property type/currency, check-in window, feature codes, room capacity/stay restrictions/size, and a small set of descriptive/policy fields. This endpoint is documented as Beta.
- Read daily values with `GET /inventory/rooms/calendar`, using `startDate`, `endDate`, property/room filters and explicit `include*` flags.
- The calendar projection currently retains only dates, availability and validated price fields; provider stay-rule/override fields are intentionally omitted until their types and ranges have a dedicated contract.
- Read availability with `GET /inventory/rooms/availability`. The API defines `endDate` as the last night booked, so the adapter converts checkout to the preceding local date.
- Read calculated offers with `GET /inventory/rooms/offers` and explicit property, room, arrival, departure, adult, and child counts.
- Pagination follows the API's `pages.nextPageExists` using the numeric `page` parameter. It never follows a provider-supplied `nextPageLink`.

## Observation contract

`readCalendar`, `readAvailability`, `readOffers`, `readPropertyContentProjection`, and bounded `readBookings` return an envelope:

```js
{
  state: 'fresh' | 'unknown' | 'stale',
  freshness: { state, observedAt, staleAt, maxAgeMs: 60000 },
  data: value | null,
  reason?: 'stable_reason_code'
}
```

Successful projections are stamped at receipt with a 60-second max age. Consumers must call `assessBeds24Observation(envelope, now)` at use time and may consume `data` only when the returned state is `fresh`; the helper marks expired results `stale`. It rejects future observation times and altered/unsafe freshness metadata as `unknown`. Incomplete results return `unknown` with `data: null`. Missing/malformed response envelopes or pagination metadata remain explicit safe API errors. Missing room rows, missing expected availability/calendar dates, malformed calendar entries/offers, or missing content/config fields never become an empty or available result. Calendar entries must cover the entire requested range without gaps/overlaps and each entry must have at least one finite nonnegative price field; malformed or absent prices are `unknown`. Calendar, availability, and offers date ranges are bounded to 730 dates. An explicitly returned empty offers list is a known no-offer result. This client does not cache, refresh stale observations, or provide guest-facing availability/publication.

## Guest discovery projection

`src/guest-discovery-projection.mjs` exports `buildGuestDiscoveryProjection()`, a pure read-only transformation over availability and offer envelopes. It requires both observations to be fresh and bound to the exact arrival, departure, adult count, and child count. It returns nightly availability, an overall stay state, and one indicative quote per usable offer. It enforces the lower of the local configured capacity and an optional fresh property-content projection's room capacity. Unknown/stale observations, context mismatch, incomplete dates, and malformed fields yield `unknown`; an explicitly unavailable night or capacity excess yields `unavailable` with no quote options.

The quote is an unitemized provider price for the requested dates/occupancy. The projection supplies the configured currency, labels the quote indicative, and does not claim taxes/fees are broken down or included. It exposes no provider offer/property/room IDs and has no reservation, hold, checkout, or payment side effects. Empty or access-related offer names receive generic display labels, which still need to be HTML-escaped by any later renderer. The local walking skeleton consumes this projection when Beds24 is configured; booking and payment remain closed.

## Reservation sync projection

`src/reservation-sync-projection.mjs` exports `projectBeds24ReservationSync({ records, mapping, existing })`, a deterministic pure normalizer for already-read booking snapshots. Its output contains only the external reservation ID, stay dates, normalized reservation state, external channel source, modified-time version, creation/modification/cancellation timestamps, operation, and conflict state. It omits guest identity/contact, comments/messages, payment, pricing, and invoice fields. The configured property/room mapping is checked before a record can enter the output.

Exact duplicate versions collapse idempotently; same-version payload differences and versions older than the applied snapshot return a conflict with no events. A batch with multiple versions is ordered by modified time and emits the latest snapshot. Invalid records, impossible timestamp dates, and mapping mismatches fail closed. This is a projection only: it does not fetch bookings, persist cursors, allocate inventory, mutate Beds24, or trigger a booking/payment workflow.

The [official Beds24 API V2 OpenAPI](https://beds24.com/api/v2/apiV2.yaml) documents `GET /bookings` as returning booking records with guest contact fields in the booking schema. The `includeGuests` flag concerns the separate guests array and is not a field-level booking response allowlist. The adapter therefore projects each response row immediately into the minimal sync shape; normalizer tests use synthetic records, while the live trial only exercised the bounded empty-result path. Cursor persistence, local reconciliation and real-record evidence still need separate privacy and operations review.

`Beds24ReadOnlyClient.readBookings({ modifiedFrom, modifiedTo, status })` now performs a bounded (required, maximum 31-day) `GET /bookings` read for the configured property and room, explicitly disables guest/invoice/info/group expansions, and immediately projects only the fields accepted by the sync normalizer. It returns a fresh empty record set when the account has no matching bookings; it fails closed on malformed or cross-property rows. It does not persist a cursor or mutate the local ledger.

`src/local-reservation-reconciliation.mjs` exports `reconcileExternalReservations({ sync, localReservations })`, a pure local decision planner. It keeps the local occupancy ledger authoritative, emits import/modify/cancel/replay decisions without applying them, permits checkout-day adjacency, and returns a batch-level conflict for overlaps, inquiries, stale versions or malformed state. Impossible timestamps and cancellation operation/state mismatches fail closed. It never calls Beds24 and never mutates local storage.

`src/durable-reservation-sync.mjs` adds the next local-only boundary: `ensureBeds24SyncSchema()` creates durable SQLite cursor, inbox, imported-occupancy and outbox tables; `persistBeds24ReservationSync()` atomically stores a fresh normalized batch, applies a conflict-free reconciliation plan, records redacted local effects and advances the cursor; `readBeds24SyncState()` exposes a redacted operator projection. Replays are idempotent, conflicts remain reviewable, and write failures roll back the complete transaction. This module makes no provider calls and is not automatically started by the server runtime; it does not replace the local allocation ledger authority.

`src/reservation-sync-worker.mjs` adds an opt-in `runBeds24ReservationSyncOnce()` and lifecycle-managed interval worker. It reads only a bounded 31-day `/bookings` window, applies a five-minute overlap from the persisted cursor, fails closed on unknown/conflicting observations, and delegates all local effects to the durable transaction above. The worker is not started by default and has no provider write capability.

The loopback owner demo exposes the redacted `GET /api/v1/owner/beds24/status` endpoint after owner authentication. It composes the live read-only identity, availability, offer and bounded booking observations into state/count summaries only; it is not a booking or payment endpoint.

When the three Beds24 environment variables are configured, the guest demo's existing `GET /api/v1/availability` and `POST /api/v1/quotes` routes use the provider-backed projections. They remain explicitly non-bookable and return a closed state for unknown, stale, unavailable or unpriced observations. Without those variables, the synthetic fixture branch remains available for local tests.

## Local reservation reconciliation plan

`src/local-reservation-reconciliation.mjs` exports `reconcileExternalReservations({ sync, localReservations })`, a pure decision planner. It accepts only a fresh PII-free sync projection and validated local occupancy rows. It emits `import`, `modify`, `cancel`, `already_applied`, or `already_absent` decisions; it never updates the local ledger or calls a provider endpoint. Stay ranges are half-open (`[arrival, departure)`), so same-day checkout/check-in is allowed. Existing local and unrelated imported occupancy blocks overlapping external imports or modifications. Any conflict blocks the whole batch and returns no decisions, preserving local authority and preventing partial application. Inquiries and malformed/stale inputs fail closed. Applying decisions, durable idempotency, transactional allocation and conflict resolution remain a separate integration step.

Mocked regression coverage includes clean import, overlap against a direct local reservation, cancellation followed by re-use of released nights, idempotent replay, modification adjacency, stale sync and inquiry review. Durable sync tests additionally cover cursor advancement, inbox/outbox projection, replay idempotency, conflict persistence and atomic rollback. The planner and durable module are synthetic/local only and have no provider or payment/access side effects.

Primary documentation: [Beds24 API V2 OpenAPI](https://beds24.com/api/v2/apiV2.yaml), [Beds24 API V2 guide](https://wiki.beds24.com/index.php/API_V2.0). The official OpenAPI currently marks `GET /properties` Beta. Current official documentation also says the API has no sandbox. This trial is therefore read-only against the configured account and does not establish safe external writes or OTA propagation.

## Safety and secret handling

- Credentials are read only from environment. For local use, load ignored `walking-skeleton/.env.local`; never copy token values into this directory.
- Base URLs are limited to official HTTPS API origins. Redirects are rejected so credentials cannot be forwarded to another host.
- Every HTTP request has a 10 second default timeout (500–30,000 ms allowed for tests/configuration), a 30 second hard upper bound, and no retry. API errors expose only a stable error code and HTTP status; response bodies, URLs, headers, and credentials are not included in logs or exceptions.
- The access token is held only in memory for the process and is refreshed once per client instance. The adapter extracts minimal identity, calendar, availability, offer, and review-only content/config fields; it does not request booking or personal guest data. Inventory/content projections include freshness metadata and fail closed to `unknown` on incomplete data. For content, the projection drops all non-allowlisted fields, omits free text that contains access-related markers, excludes arrival directions and unit details, strips markup/control characters, and caps field length. Text remains untrusted draft content and must be reviewed/escaped before display or publication.
- The content projection deliberately omits address/contact details, coordinates, provider payment settings, taxes/deposits/rates, price rules, channel settings, webhook settings, booking questions, guest fields, unit notes, and access-release instructions. Property texts do not become Chez Nours public content automatically; the projection is marked `owner-review-only` / `review-required`. Chez Nours remains authoritative for quotes, payment, consent, police-form workflow, and access release.
- The CLI prints only aggregate counts/ranges and identity-match status. It never prints provider property/room IDs, names, rates, response bodies, or credentials.
- The class exposes only read methods and hard-codes HTTP method `GET`.

## Mock validation

From the repository root:

```sh
node --test spikes/m0/channel-beds24/test/*.test.mjs
```

The tests use mocked fetch and synthetic responses. They do not access Beds24.

## Authorized local read-only smoke

Only after confirming `walking-skeleton/.env.local` contains the three variables without displaying their values:

```sh
node --env-file=walking-skeleton/.env.local spikes/m0/channel-beds24/scripts/read-only-smoke.mjs
```

Optional date overrides: `BEDS24_TRIAL_START_DATE`, `BEDS24_TRIAL_END_DATE`, `BEDS24_TRIAL_ARRIVAL`, `BEDS24_TRIAL_DEPARTURE`. Defaults use future dates and two adults. The command makes one sequential token request followed by sequential GET reads. It makes no POST, PATCH, PUT or DELETE requests.

## Limits

The Beds24 refresh-token flow can mint tokens that have write capability depending on scopes. This spike is read-only by implementation, but the credential itself must be configured with the narrowest read scopes available and a single property restriction. The existing mapping is authorized for bounded GETs only; its synthetic-vs-live status and token scope were not verified. No booking/guest read, provider write, OTA connection, or live listing mutation is authorized. Inventory/offers from Beds24 are observations only; the local allocation ledger and local direct-quote authority remain unchanged. Beds24 documents that API credits are account-shared; avoid repeated smoke runs and inspect current response limit headers through a separate redacted review rather than logging them.
# Durable local reservation sync slice

`src/durable-reservation-sync.mjs` adds a bounded SQLite cursor/inbox/reservation/outbox boundary for normalized Beds24 events. `persistBeds24ReservationSync()` runs reconciliation and all local writes in one `BEGIN IMMEDIATE` transaction: a clean plan is applied idempotently, a conflict is retained for review without changing occupancy, and a failed write rolls back cursor, inbox, reservation and outbox state together.

The outbox contains local application effects only (`LOCAL_RESERVATION_APPLIED`); it is not a Beds24 write queue. This slice does not poll Beds24, send provider mutations, or wire access/payment authorities. The server must explicitly call it from a future bounded polling worker after provider observation and owner policy review.

