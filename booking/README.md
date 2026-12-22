# Chez Nours booking application

The booking application serves the property site, direct reservations, Mon séjour and the owner portal. It uses Smoobu for live rates and reservation data and Stripe Test for staging checkout. Local demo data is available on an explicit loopback-only route.

## Run

Use Node `22.14.0` from this directory (`nvm use` reads the adjacent `.nvmrc`); the package also declares its minimum supported runtime. The Playwright development dependency and Chromium are needed for the full browser test suite.

```sh
cd booking
npm install
npx playwright install chromium
AUTH_PORT=4396 npm start
```

The review preview is `http://127.0.0.1:4396/?local-demo=1`; the owner portal has its own local origin at `http://owner.chez-nours.localhost:4396/?local-demo=1`. Both use the same loopback server and port, but the owner origin is restricted to static resources, password sign-in, TOTP verification, owner operations, logout, and health. Mutating browser requests must carry the exact Origin matching their host. The owner host cannot call guest, calendar, checkout, mail-reveal, maintenance, or high-impact routes. `AUTH_PORT` may select another local port; `AUTH_HOST` may only be `127.0.0.1` or `::1`. `BOOKING_MAX_GUESTS` sets the verified occupancy limit (currently 6) and is validated at startup; the same limit is enforced by the quote service and shown in the booking form. `NODE_ENV=production` and `AUTH_MODE=production` fail closed.

The server serves `public/` and falls back to `public/index.html` for frontend routes. Runtime SQLite state and randomly generated local secrets live in ignored `server/.tmp/`. Fixtures use only `example.com` identities and synthetic reservations.

## PostgreSQL booking preview

From `booking/`, run `npm run start:tunnel-test` and open `http://127.0.0.1:4396/?local-demo=1`. The command starts a private, disposable PostgreSQL instance and the booking app on loopback. It uses synthetic data and starts without Stripe, Beds24 or Smoobu credentials. Stopping the command with Ctrl+C discards that run's database. It recognizes the Homebrew PostgreSQL 16 install. For another installation, set `POSTGRES_BIN` to the server binary directory.

The guest staging hostname `staging.chez-nours.com` routes to `http://127.0.0.1:4397`. Keep the synthetic preview on loopback and use the Smoobu staging launcher below for the public guest hostname. Preserve the incoming Host header so the server can distinguish guest and owner traffic.

For local checks, open the loopback URL printed by the launcher. The owner fixture email is `owner.chez-nours@example.com`. The launcher prints the commands for reading this run's password and temporary TOTP. For a guest-only Quick Tunnel, set `PUBLIC_ORIGIN` to its exact HTTPS URL.

To preview the Chez Nours rates locally, pass the path to the file containing `SMOOBU_API_KEY` and `SMOOBU_API_SECRET` as `SMOOBU_READ_ONLY_ENV_FILE`. Open the loopback URL without `?local-demo=1` to see the Smoobu calendar and indicative stay total. The pricing preview cannot create bookings or start payments.

```sh
SMOOBU_READ_ONLY_ENV_FILE="$HOME/.config/chez-nours/smoobu-test.env" npm run start:tunnel-test
```

### Public staging checkout with Smoobu

After confirming the Smoobu booking engine is paused, with no connected live channels or messaging automations, start the full staging preview from `booking/`. It listens on port `4397` by default, uses Smoobu availability and prices, and runs checkout in Stripe's sandbox.

```sh
SMOOBU_TEST_ISOLATED=true npm run start:staging-e2e
```

Set `SMOOBU_GUEST_OTP=true` when starting this staging launcher to enable Smoobu delivery for **Mon séjour**. The account belongs to the email address on a paid, current or upcoming direct Chez Nours web checkout. The API key must have access to guest data and the reservation messaging endpoint. Account access shows the reservation details, and the operations for arrival instructions, documents and changes are unavailable for these stays.

The welcome guide in **Mon séjour** uses the French, English and Spanish content in `server/stay-guide.mjs`, served after checking ownership and eligibility for the selected booking. The same content is in the Chez Nours **Guide Voyageur** block in Smoobu. Update that block when the website guide changes. Keep entry codes, Wi-Fi credentials and detailed access instructions in the separate arrival release workflow.

The staging Airbnb access flow accepts Smoobu reservation notifications at
`POST /api/v1/webhooks/smoobu-airbnb`. It re-reads reservations from Smoobu and
sets the booking-scoped `stayLink` custom placeholder for eligible
Airbnb stays. Reconciliation covers already imported stays and missed
notifications. New links open the shared **Mon séjour** screen at `/mon-sejour/`.
Previously issued `/airbnb/` links still open the same screen. The welcome guide
is downloadable from that screen.
Each protected request rechecks the booking. In the account and through a
private stay link, PDF downloads open at 08:00 Europe/Paris on arrival day
and become unavailable when the booking is cancelled, deleted, reassigned or
past departure.

Website checkout uses the same private link when the stay portal is enabled.
After verifying payment and the recipient, checkout saves `stayLink`
on the Smoobu booking. In a Smoobu message scheduled after payment, preview
`[stayLink]` for two test bookings and verify that each resolves to its own
private URL before enabling delivery. The immediate Booking notification can
run before the field is available. Links already issued remain valid.
The website checkout uses the configured `SMOOBU_DIRECT_CHANNEL_ID`.

The stay portal generates downloads from the French, English and Spanish PDF
templates in `server/guide-templates/`. To enable private fields, set
`CHEZ_NOURS_GUIDE_CREDENTIALS_FILE` to an absolute path outside the web root
and repository. Store the file with permissions restricted to the booking
server. The values below are examples.

```json
{
  "wifiPassword": "example-password",
  "skiLockerCode": "0000",
  "buildingEntranceCode": "A0000",
  "propertyAddress": "Example address"
}
```

For a valid stay link or an authorized guest account, the portal reads
Smoobu's booking-specific `igloohomeLockCode` placeholder and generates the
PDF at download time, including before arrival. If Smoobu has no PIN, the
PDF says it is unavailable and still includes the other details. The optional
`buildingEntranceCode` setting supplies the building entrance separately
from the Igloohome PIN. For
isolated tests, use synthetic credentials or omit the credentials
file and point `SMOOBU_GUIDE_PDF_DIRECTORY` to a directory of static sample
PDFs. The credentials file setting selects the checked-in templates.

Start the named staging launcher with `SMOOBU_AIRBNB_STAYS=true` and an
isolated Smoobu account. The signed API key needs booking reads and
booking-placeholder writes.
`node scripts/register-smoobu-cancellation-webhook.mjs airbnb` probes the
receiver before registering it. Verify placeholder rendering and link delivery
with a controlled booking before adding it to a guest-facing arrival message.
Production needs a persistent HTTPS backend and stable managed secrets.

Set `METEOBLUE_API_KEY_FILE` to a private file containing the key on one line,
or set `METEOBLUE_API_KEY` in the private booking service environment. Set
`METEOBLUE_CACHE_FILE` to a writable path in persistent private storage to keep
the request limit across restarts. **Mon séjour** requests a shared
`basic-day` forecast for Cauterets at most once per Paris calendar day on
success. A failed request can retry once after an hour. On arrival day, the
first weather request uses that day's forecast. Guests continue to see the
arrival-day forecast while it covers the current day. The guest portal displays
forecast dates that overlap the booking and links to Meteoblue for more detail.
The Meteoblue request contains only the village location and API settings.

Direct-booking modification and cancellation requests from **Mon séjour** arrive as incoming messages in the Smoobu booking conversation. The app checks that the message appears there before reporting delivery. Enable **Manage Account → Notification Preferences → Incoming Message → Email** to receive Smoobu alerts. For a cancellation, reply in the conversation to agree on the refund amount, including zero. After the guest agrees, use **Cancel** on the booking in Smoobu and confirm the cancellation from the same conversation. Process any agreed refund in Stripe. If delivery is uncertain, check the conversation before sending manually.

On staging, register the Smoobu cancellation webhook after startup with `node scripts/register-smoobu-cancellation-webhook.mjs`. Registration reuses the callback token in the ignored runtime directory. The receiver accepts Smoobu cancellation events, checks the booking through the signed API, and reflects verified direct website cancellations in **Mon séjour**. Callback processing does not send an email or issue a refund.

The launcher uses the Stripe sandbox key from ignored `.env.local` and the webhook signing secret from ignored `server/.tmp/smoobu-stripe-dashboard-whsec`. The dedicated Stripe test destination sends `checkout.session.completed` and `checkout.session.expired` directly to `https://staging.chez-nours.com/api/v1/webhooks/stripe-smoobu-test`. If provisioning a new destination, store its secret in that file with permissions `600`. The app and Cloudflare tunnel must both be reachable.

Open [the staging home page](https://staging.chez-nours.com/) and select an available stay. Use an inbox you control in the booking form and complete [Stripe Checkout with a test card](https://docs.stripe.com/testing#cards). The return page shows the booking reference after payment verification. Smoobu receives the booker's name, email and selected language. Smoobu's booking notification template sends the confirmation. The app can recover a matching Stripe event if the webhook was missed.

The checkout journal stores a hash for the recipient read-back and drops it once the private link is published or the booking is cancelled.

Returning via the back link on Stripe cancels the unpaid reservation, as does expiration of the Checkout session after 40 minutes. Completed reservations can be cancelled in Smoobu. Cancellation leaves any completed test transaction in the Stripe sandbox. The staging checkout journals are retained across restarts in ignored `server/.tmp/smoobu-guest-checkouts/`.

To check overlapping requests, select the same available dates in two independent browser sessions and submit both. The first request takes the hold. The second sees that the price or availability changed.

Set `SMOOBU_DEPOSIT_ADDON_ID` to the property's required, untaxed, fixed-price deposit item with a quantity of one and a charge per reservation. Smoobu includes the item in the direct quote. The app shows it separately from the stay price and charges the quoted total once in Stripe. The owner portal displays the amount from Smoobu. With no add-on ID configured, the owner portal setting in PostgreSQL applies, with `SMOOBU_GUEST_DEPOSIT_MINOR` as the initial fallback in cents. Smoobu keeps the stay price in `price` and the security deposit in `deposit`, and the app checks both payment flags before confirming a booking with a deposit. Existing checkout attempts keep their original amounts. Airbnb bookings use their own flow.

When refunding a security deposit, open the original Stripe payment and issue a partial refund for the deposit amount shown in the confirmation. The Smoobu cancellation workflow describes any negotiated refund of the stay price. Handle the deposit portion in Stripe as well when cancelling a paid reservation. The app does not initiate a refund or change the deposit flag after a manual refund.

### Production checkout

The persistent VM serves `https://chez-nours.com` and `https://owner.chez-nours.com` from the same loopback listener behind Cloudflare Tunnel. Preserve incoming Host headers. Use separate PostgreSQL databases for configuration and operations, with persistent private identity and Smoobu state directories.

Set `SMOOBU_LIVE_CHECKOUT=true`, `SMOOBU_GUEST_CHECKOUT=true`, `SMOOBU_TEST_CHECKOUT=false` and `NODE_ENV=production`. Set `SMOOBU_STRIPE_ENV_FILE` to a private file containing `STRIPE_SECRET_KEY` with a live restricted key and `STRIPE_WEBHOOK_SECRET` with the production endpoint's signing secret. The live adapter requires the main HTTPS origin and rejects test credentials, sessions and events. Staging retains its separate sandbox credentials and existing test guards.

Register `https://chez-nours.com/api/v1/webhooks/stripe` in Stripe for `checkout.session.completed` and `checkout.session.expired` snapshot events, or their `v1.`-prefixed thin notifications. Snapshot destinations use API version `2026-10-28.endive`. Thin notifications are signature-checked before the app retrieves the related Checkout Session through the pinned Stripe API. The notification's URL is never followed. Completed payments are verified against the canonical session, amount, currency, metadata and expanded PaymentIntent before marking a Smoobu reservation paid. API retries preserve the attempt's idempotency key. A missing creation response is reconciled through Stripe before retrying.

Supply Smoobu credentials through `SMOOBU_READ_ONLY_ENV_FILE`. Configure the direct channel ID and deposit add-on ID through private environment variables. Enable `SMOOBU_GUEST_OTP=true` for direct guest access and `SMOOBU_AIRBNB_STAYS=true` for signed stay links. Direct paid bookings publish their `stayLink` through the same guest portal.

Only one environment should publish Airbnb links. Enable `SMOOBU_AIRBNB_PUBLISH_LINKS=true` on production after verifying the public portal, and register the Smoobu Airbnb and cancellation callbacks for the main hostname. Staging's publisher must be disabled before this switch.

## Local database recovery

The disposable local adapter can create a SQLite-consistent snapshot and restore it to a **new** path; existing files are never overwritten. Run from `booking/`:

```sh
npm run db:backup
npm run db:verify -- server/.tmp/backups/identity-<timestamp>.sqlite
npm run db:restore -- server/.tmp/backups/identity-<timestamp>.sqlite server/.tmp/restore-check.sqlite
```

The backup uses SQLite `VACUUM INTO`, file permissions are restricted to the current user, and verify/restore check database integrity and foreign keys. This proves only local SQLite recovery mechanics; it is not managed backup, point-in-time recovery, production rollback, or a recommendation to copy the local demo database into a live system.

For local provider credentials, copy `.env.local.example` to `.env.local` and put only test-mode values there. `.env.local` is ignored by Git and loaded by `npm start`; never paste keys into chat or commit them. Keep `STRIPE_SECRET_KEY` on an `sk_test_` or restricted `rk_test_` key. A Dashboard webhook endpoint must be public HTTPS, but this loopback-only preview does not use one: the local helper `npm run stripe:test:listen` starts Stripe CLI, forwards the approved test-event set to `http://127.0.0.1:4396/api/v1/webhooks/stripe-test`, and stores its CLI-issued `whsec_` in ignored `.env.local` without printing the value. Restart the local server after the helper has stored the secret so the server loads both test secrets. The account-mode confirmation and return-base URL are explicit test guards. The local Stripe flow uses the card payment method and test credentials only.

The listener should subscribe to `checkout.session.completed`, `checkout.session.expired`, `payment_intent.payment_failed`, `refund.created`, `refund.updated`, `refund.failed`, and `charge.dispute.created`. The CLI signing secret is one `whsec_` value for that listener. Delayed payment methods are intentionally not enabled in this card-only test flow.

## Backend contract

All unsafe calls require the exact booking `Origin` and same-origin Fetch Metadata. Authenticated unsafe calls additionally require the `X-CSRF-Token` returned at verification or session rotation.

| Method and path | Purpose / response |
|---|---|
| `POST /auth/otp/start` | `{email}` → generic HTTP 202 response for eligible/ineligible addresses |
| `GET /__test/mail/latest?email=…` | synthetic local-demo reveal; requires `X-Demo-Mail-Key` |
| `POST /auth/otp/verify` | `{email,code,deviceLabel}` → `{ok,csrfToken}` plus HttpOnly local session cookie |
| `POST /api/v1/auth/owner/password` | `{email,password,deviceLabel}` → generic failure or owner AAL1 session; owner allowlist is checked server-side and login attempts are bounded |
| `GET /reservations/:id` | authenticated primary-customer projection `{id,itinerary,billing}`; foreign and absent IDs both return 404 |
| `GET /api/v1/me/reservations/:reservationId/welcome?locale=fr\|en\|es` | authenticated primary-customer projection; server omits the entire free-form protected item before the property-local release window and after check-out; response is no-store |
| `POST /api/v1/me/reservations/:reservationId/documents/specimen` | CSRF + primary-customer reservation access + `{locale:'fr'|'en'|'es'}` → idempotent stored specimen metadata |
| `GET /api/v1/me/reservations/:reservationId/documents/:documentId` | primary-customer access only; no-store standalone semantic HTML attachment, matching stored hash |
| `GET /api/v1/owner/operations` | owner allowlist + completed TOTP/AAL2 required; read-only synthetic dashboard fixture with no guest or payment data |
| `GET /api/v1/owner/content/welcome` | owner allowlist + AAL2; returns append-only synthetic FR/EN/ES welcome-content versions with publication time and canonical SHA-256 |
| `POST /api/v1/owner/content/welcome/publish` | CSRF + owner AAL2 + fresh authentication; `{expectedVersion,content}` atomically appends a version or returns `409 VERSION_CONFLICT` |
| `POST /api/v1/owner/content/welcome/rollback` | CSRF + owner AAL2 + fresh authentication; `{expectedVersion,targetVersion}` appends a copy of the target version; history is never rewritten |
| `GET /account/sessions` | authenticated minimized session list |
| `POST /account/sessions/:id/revoke` | revoke a session belonging to the authenticated customer |
| `POST /auth/session/rotate` | rotate session and CSRF credentials |
| `POST /auth/logout` | revoke current session, return `{ok:true}`, and clear cookie |
| `GET /api/v1/availability?from=YYYY-MM-DD&to=YYYY-MM-DD` | synthetic date projection; explicitly `bookable:false` |
| `POST /api/v1/quotes` | `{checkIn,checkOut}` → illustrative totals only; explicitly invalid for payment |
| `POST /__test/checkout/flows` | Demo capability → persisted, server-issued synthetic flow ID |
| `POST /__test/checkout/flows/:flowId/quotes` | Demo capability + `{checkIn,checkOut,guestCount}` → immutable synthetic quote/terms snapshot |
| `POST /__test/checkout/flows/:flowId/holds` | Demo capability + `{quoteId}` and `Idempotency-Key` → transactional 30-minute hold with atomic night claims |
| `GET /__test/checkout/flows/:flowId/holds/:holdId` | Demo capability → persisted hold and payment-simulation state; expired holds fail closed |
| `POST /__test/checkout/flows/:flowId/holds/:holdId/payment-events` | Demo capability + `{eventId,outcome}` → append-only simulator event; does not confirm a payment |
| `POST /__test/checkout/flows/:flowId/holds/:holdId/stripe-session` | Optional test-only path; Demo capability → Stripe-hosted card Checkout from the frozen synthetic quote |
| `GET /__test/stripe/attempts/:attemptId` | Demo capability → server-authoritative test Checkout status |
| `POST /api/v1/webhooks/stripe-test` | Stripe CLI only; raw signed event body → deduplicated server processing; route is guest-loopback-only |
| `POST /owner/mfa/verify` | owner TOTP elevation to AAL2 with session rotation |
| `POST /owner/high-impact` | owner allowlist, AAL2, and five-minute fresh-auth demonstration |
| `POST /maintenance/cleanup` | fresh-owner-only local cleanup demonstration |

Ordinary HTML routes, including `/`, contain no demo capability, so the frontend demonstration tools remain hidden. Only an explicit guest-origin visit to `http://127.0.0.1:4396/?local-demo=1` asks the production-refusing server to inject a runtime-random capability as `window.__CN_LOCAL_DEMO__={mailKey,syntheticOnly:true}` under a nonce-based CSP. The optional Stripe test flag is a boolean; no Stripe secret is exposed. The owner origin at `http://owner.chez-nours.localhost:4396/?local-demo=1` injects only `{syntheticOnly:true}` and never receives the mail capability. The guest frontend exposes the mail reveal tool only behind its visibly labeled local-demo control and sends the key as `X-Demo-Mail-Key`. In an authenticated reservation, guest local-demo mode exposes locked/available/offline welcome-state controls. The available preview uses the same randomized capability to fast-forward the server's release decision for synthetic data only; the owner-edited free-form item remains absent in the ordinary pre-release API response and is removed after check-out. No actual property address, access code or offline file is included. The default local checkout simulator sends only dates and traveller count. The optional Stripe test Checkout path additionally accepts only a fictional `@example.com` booker address for local account linking. It stores that address in the synthetic flow, then creates or reuses the corresponding local guest account and reservation only after a signed, server-verified paid test-mode webhook. Names, nationality, traveller names, and phone remain in the browser and are not sent to the booking service. Stripe Checkout may independently collect and retain tester-entered email in the test account; use fictional information. The local demo mail reveal endpoint rejects missing/wrong capabilities and non-`example.com` addresses, returns only code/expiry, and is not a production email design.

The owner fixture is also available only in the local demo. Open `http://owner.chez-nours.localhost:4396/?local-demo=1`, sign in with `owner.chez-nours@example.com` and the local demo password, then complete the separate owner TOTP prompt. Run `npm run demo:owner-password` and `npm run demo:owner-totp` in a second terminal from this directory after starting the server once. Both commands print disposable local fixture credentials; neither exposes them through an HTTP API, and the TOTP helper never prints its seed. Passwords are stored as salted scrypt hashes. The French-only owner interface shows a synthetic confirmed reservation, active/expired holds, stale channel status, and an exception alert. The FR/EN/ES welcome-content editor stores synthetic versions in SQLite. Publishing appends a new version; rollback appends a copy that records its source version. Every row is immutable, carries its publishing owner, ISO timestamp, and canonical content SHA-256. Concurrent edits use `expectedVersion` and return `409 VERSION_CONFLICT`; mutation also requires CSRF, owner AAL2, and fresh authentication. This content is not connected to the public guest site. Do not use real guest or operational data in this fixture.

The local checkout state uses the same SQLite database as the synthetic reservation fixture. It issues server-side flow IDs, freezes sample quote/terms hashes, allocates every night in one `BEGIN IMMEDIATE` transaction, enforces idempotency, and appends simulated payment events. If a hold response is lost, retrying in the same tab reuses the original flow, quote and idempotency key. Existing synthetic reservations and active holds block overlapping nights and appear in the owner operations view. The event record and its outbox intent commit atomically; a deterministic local queue demonstrates leases, fencing, bounded retries, correlation and owner-visible dead-letter state. The default simulator never creates a reservation or payment. With test credentials configured, the separate Stripe path creates a card-only test Checkout session, verifies signed webhooks and retrieved canonical session state, and only then creates a synthetic local reservation. Both paths are local fixtures, not production booking or channel management.

The guest account can generate a separate FR/EN/ES stay-confirmation specimen for its linked synthetic reservation. Creation is idempotent per reservation and locale; each stored artifact has an immutable HTML body, content hash, timestamp, and unique sequence. Its download is a standalone accessible HTML attachment with inline print styling and no scripts/external resources. It contains only the synthetic reservation reference, dates, illustrative sample amount, sequence/time, and repeated non-legal specimen disclaimers. It is not an invoice, receipt, proof of a real booking, or proof of payment. Only the primary customer can create or download their linked artifact; absent and foreign reservation/document combinations both return 404.

## Reused identity boundary

The server imports the M0 local identity database, service, cookie, runtime, and security modules rather than copying or weakening them. This retains:

- normalized, generic OTP start; challenge-bound HMAC verifier; expiry, supersession, capped attempts, and request throttles;
- opaque digest-only local sessions, idle/absolute expiry, rotation, list/revoke/logout;
- exact Origin, Fetch-Metadata, CSRF, `no-store`, and concealed reservation lookup behavior;
- immutable internal customer IDs and owner allowlist/TOTP/fresh-auth policy;
- redacted append-only audit behavior and synthetic non-delivering mail sink.

The walking server adds static serving and basic CSP, frame, referrer, and content-type protections. The local HTTP cookie remains the explicit insecure-loopback exception; it is not HTTPS/browser-cookie evidence.

## Validate

```sh
npm test
```

`npm test` is the canonical validation command and runs the frontend contracts, backend integration checks and real Chromium browser suite. The browser suite exercises FR/EN/ES login, clickable calendar date selection and illustrative quote, generic wrong proof, expiry with a controllable test clock, resend supersession, replay denial, attempt exhaustion, throttled request behavior, cross-customer/absent reservation concealment and logout. The selected date range automatically shows its sample price when all nights are open. It uses a fresh temporary SQLite database and captures no OTP in logs or artifacts. The backend portion exercises runtime refusal, capability-free ordinary shell plus explicit local-demo injection, synthetic availability/quote validation, OTP-to-reservation-to-logout, Origin/Fetch-Metadata/CSRF rejection, owner MFA/fresh action, and redaction-aware credential sentinels across failure and success paths. A restricted runner must permit binding ephemeral `127.0.0.1` ports and launching Chromium.

To run only browser cases, use `npm run test:browser`. `npm run test:browser:chrome` runs the same journeys in installed Google Chrome; it requires Google Chrome to be installed. `npm run performance:chrome -- http://127.0.0.1:4396 /tmp/chez-nours-performance.json` runs the existing throttled lab profile in that browser while the local preview is running. Playwright Test 1.58 is a development-only dependency; bundled Chromium is installed with the command above.

For a targeted backend-only rerun, use `npm run check:backend`; it is not a substitute for the canonical combined suite.

## Runtime boundaries

Staging checkout uses Stripe Test. The server requires a loopback listener behind the HTTPS proxy and refuses production mode. The local queue is a deterministic demo adapter. Configure production credentials, recovery, monitoring and live payment acceptance separately.

The Beds24 reservation polling worker remains opt-in: set `BEDS24_SYNC_WORKER_ENABLED=true` only in an explicitly approved runtime. `BEDS24_SYNC_INTERVAL_MS` controls its bounded cadence (default `900000`, fifteen minutes, range one second to twenty-four hours). The owner-triggered sync route remains available independently; neither path performs provider writes.
