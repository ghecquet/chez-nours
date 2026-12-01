# Chez Nours M1 walking skeleton

This is a visibly disposable, synthetic-data walking skeleton for experience review. It is not the production application. Stripe calls are disabled unless explicit test-only credentials are configured; the server refuses production mode or a non-loopback bind.

## Run

Use Node `22.14.0` for the M1 candidate (`nvm use` reads the adjacent `.nvmrc`); the package also declares its minimum supported runtime. The Playwright development dependency and Chromium are needed for the full browser test suite.

```sh
cd walking-skeleton
npm install
npx playwright install chromium
AUTH_PORT=4396 npm start
```

The review preview is `http://127.0.0.1:4396/?local-demo=1`; the owner portal has its own local origin at `http://owner.chez-nours.localhost:4396/?local-demo=1`. Both use the same loopback server and port, but the owner origin is restricted to static resources, password sign-in, TOTP verification, owner operations, logout, and health. Mutating browser requests must carry the exact Origin matching their host. The owner host cannot call guest, calendar, checkout, mail-reveal, maintenance, or high-impact routes. `AUTH_PORT` may select another local port; `AUTH_HOST` may only be `127.0.0.1` or `::1`. `BOOKING_MAX_GUESTS` sets the verified occupancy limit (currently 6) and is validated at startup; the same limit is enforced by the quote service and shown in the booking form. `NODE_ENV=production` and `AUTH_MODE=production` fail closed. No DNS or deployment configuration is changed.

The server serves `public/` and falls back to `public/index.html` for frontend routes. Runtime SQLite state and randomly generated local secrets live in ignored `server/.tmp/`. Fixtures use only `example.com` identities and synthetic reservations inherited from the M0 identity evidence.

## Local database recovery

The disposable local adapter can create a SQLite-consistent snapshot and restore it to a **new** path; existing files are never overwritten. Run from `walking-skeleton/`:

```sh
npm run db:backup
npm run db:verify -- server/.tmp/backups/identity-<timestamp>.sqlite
npm run db:restore -- server/.tmp/backups/identity-<timestamp>.sqlite server/.tmp/restore-check.sqlite
```

The backup uses SQLite `VACUUM INTO`, file permissions are restricted to the current user, and verify/restore check database integrity and foreign keys. This proves only local SQLite recovery mechanics; it is not managed backup, point-in-time recovery, production rollback, or a recommendation to copy the local demo database into a live system.

For local provider credentials, copy `.env.local.example` to `.env.local` and put only test-mode values there. `.env.local` is ignored by Git and loaded by `npm start`; never paste keys into chat or commit them. Keep `STRIPE_SECRET_KEY` on an `sk_test_` or restricted `rk_test_` key. A Dashboard webhook endpoint must be public HTTPS, but this loopback-only preview does not use one: the local helper `npm run stripe:test:listen` starts Stripe CLI, forwards the approved test-event set to `http://127.0.0.1:4396/api/v1/webhooks/stripe-test`, and stores its CLI-issued `whsec_` in ignored `.env.local` without printing the value. Restart the local server after the helper has stored the secret so the server loads both test secrets. The account-mode confirmation and return-base URL are explicit test guards. The local Stripe flow uses the card payment method and test credentials only.

The listener should subscribe to `checkout.session.completed`, `checkout.session.expired`, `payment_intent.payment_failed`, `refund.created`, `refund.updated`, `refund.failed`, and `charge.dispute.created`. The CLI signing secret is one `whsec_` value for that listener. Delayed payment methods are intentionally not enabled in this card-only test flow.

## Backend contract

All unsafe calls require the exact walking-skeleton `Origin` and same-origin Fetch Metadata. Authenticated unsafe calls additionally require the `X-CSRF-Token` returned at verification or session rotation.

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

The owner fixture is also available only in this local skeleton. Open `http://owner.chez-nours.localhost:4396/?local-demo=1`, sign in with `owner.chez-nours@example.com` and the local demo password, then complete the separate owner TOTP prompt. Run `npm run demo:owner-password` and `npm run demo:owner-totp` in a second terminal from this directory after starting the server once. Both commands print disposable local fixture credentials; neither exposes them through an HTTP API, and the TOTP helper never prints its seed. Passwords are stored as salted scrypt hashes. The French-only owner interface shows a synthetic confirmed reservation, active/expired holds, stale channel status, and an exception alert. The FR/EN/ES welcome-content editor stores synthetic versions in SQLite. Publishing appends a new version; rollback appends a copy that records its source version. Every row is immutable, carries its publishing owner, ISO timestamp, and canonical content SHA-256. Concurrent edits use `expectedVersion` and return `409 VERSION_CONFLICT`; mutation also requires CSRF, owner AAL2, and fresh authentication. This content is not connected to the public guest site. Do not use real guest or operational data in this fixture.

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

To run only browser cases, use `npm run test:browser`. `npm run test:browser:chrome` runs the same journeys in installed Google Chrome (current M1 target Chrome 156); it requires Google Chrome to be installed. `npm run performance:chrome -- http://127.0.0.1:4396 milestones/m1-experience-skeleton/performance-report-chrome156.json` runs the existing throttled lab profile in that browser while the local preview is running. Playwright Test 1.58 is a development-only dependency; bundled Chromium is installed with the command above.

For a targeted backend-only rerun, use `npm run check:backend`; it is not a substitute for the canonical combined suite.

## Open gates

This slice does not close M1, M0 identity, or production readiness. In particular it does not add HTTPS, SMTP or sealed OTP delivery outbox, production Stripe or channel integration, a scheduled production worker, provider outage recovery, verified email change/recovery, traveler grants, complete field/action authorization, reviewed owner-MFA libraries/lifecycle, managed backup/PITR, operational monitoring, privacy/security review, or full browser/accessibility evidence. The optional Stripe test-mode Checkout path is exercised locally through Stripe CLI; it does not establish production payment behavior. The local queue is only a deterministic synthetic adapter. Those gates remain governed by the M1 plan, ADR-004/005, and the recorded QA findings.

The Beds24 reservation polling worker remains opt-in: set `BEDS24_SYNC_WORKER_ENABLED=true` only in an explicitly approved runtime. `BEDS24_SYNC_INTERVAL_MS` controls its bounded cadence (default `900000`, fifteen minutes, range one second to twenty-four hours). The owner-triggered sync route remains available independently; neither path performs provider writes.
