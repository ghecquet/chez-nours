# M9 — Chez Nours premium guest communications

State: `implementation-ready; staging-only`

Owner: Product Owner + Lead Developer

Authority: M8 production-candidate boundary, ADR-003, the Beds24 booking authority decision, and the owner decision that guest-facing content must be maintained in Beds24.

## Objective

Make Beds24 the single editing and outbound-delivery surface for guest-facing communication while keeping the application responsible only for business-state validation, security gates, webhook handling and owner escalation.

No production message, real access secret or live channel change is enabled by this milestone.

## Design decision

Beds24 owns:

- all guest-facing message copy and subjects;
- French, English and Spanish variants;
- guest-guide and invoice templates;
- timing, channel selection and Auto Action conditions;
- message and invoice delivery history.

The application owns:

- payment and cancellation state validation;
- police-form completion state for foreign travellers;
- access-release/revocation decisions;
- adding/removing namespaced Beds24 booking-info codes;
- receiving Beds24 booking webhooks and reconciling after each notification;
- owner alerts when a message cannot be sent safely.

The application must never duplicate the canonical guest-facing copy in PostgreSQL or SQLite.

## Event catalogue and Beds24 mapping

| Event ID | Guest outcome | Beds24 configuration | Application integration |
|---|---|---|---|
| `BOOKING_CONFIRMED` | Warm confirmation with stay summary, payment state and next step | Confirmation Messages for direct bookings; Auto Action for channel/manual bookings | No copy storage; consume `new`/`modify` webhook and reconcile |
| `PAYMENT_RECEIVED` | Payment receipt and remaining balance | Auto Action triggered by invoice balance/payment condition | Stripe state updates Beds24 payment/invoice facts; no message sent before canonical success |
| `PAYMENT_DUE` | Clear, non-alarming payment reminder | Pending Payment + scheduled Auto Action | Application may add `PAYMENT_DUE` info code; owner alert on repeated failure |
| `BOOKING_MODIFIED` | Updated dates, guests or conditions | Auto Action on booking modification | Reconcile webhook; suppress duplicate sends with Beds24 one-time execution |
| `BOOKING_CANCELLED` | Cancellation confirmation and refund explanation | Auto Action on cancelled status | Application marks access revoked and removes release codes |
| `PREPARE_STAY_T14` | Anticipation, local welcome and preparation checklist | Auto Action: Check-in `-14 days` | No secret; link to preparation/police form if required |
| `PREPARE_STAY_T7` | Arrival-time and traveller-information reminder | Auto Action: Check-in `-7 days` | Application exposes current completion state through namespaced info codes |
| `ACCESS_RELEASED_T2` | Secure guide, access details and emergency contacts | Auto Action: Check-in `-2 days`, balance zero, not cancelled, `ACCESS_RELEASED` | Application adds `ACCESS_RELEASED` only after payment and police-form gates pass |
| `ACCESS_BLOCKED` | Helpful explanation without exposing a code | Beds24 template selected by `ACCESS_BLOCKED` / missing-condition code | Application keeps access secret out of all payloads until gates pass |
| `ARRIVAL_DAY` | “Bienvenue chez Nours”, arrival reminder and support contact | Auto Action: Check-in immediate | Application can set `CHECKIN` info code from reconciliation |
| `IN_STAY_COURTESY` | “Tout se passe bien ?” support touchpoint | Auto Action: Check-in `+4 hours` or configured window | No local copy; owner escalation if guest replies with issue |
| `CHECKOUT_EVE` | Simple departure instructions | Auto Action: Check-out `-1 day` | Application records checkout state if needed; no secret retained |
| `CHECKOUT_COMPLETE` | Thank-you, invoice timing and review invitation | Auto Action: Check-out immediate or `+8 hours` | Beds24 assigns invoice number and sends invoice template |
| `POST_STAY_REVIEW` | Review request and return invitation | Auto Action: Check-out `+2 days` | Consent/channel rules remain enforced by Beds24 configuration |
| `OWNER_EXCEPTION` | No guest message; owner receives actionable alert | Beds24 owner notification / webhook + application alert | Covers failed delivery, mismatch, cancelled access or stale webhook |

Beds24 Auto Actions support relative booking, check-in and check-out triggers, booking/payment conditions, one-time execution, message delivery, invoice changes, webhooks and HTTP POST notifications. See the [official Auto Actions documentation](https://wiki.beds24.com/index.php/Auto_Actions).

## Template catalogue

Each template has FR/EN/ES versions with the same semantic sections and a locale-specific subject. Beds24 remains the only editable source.

| Template key | French subject | English subject | Spanish subject | Variables / content |
|---|---|---|---|---|
| `CN_CONFIRMATION` | Votre séjour chez Nours est confirmé | Your stay at Chez Nours is confirmed | Tu estancia en Chez Nours está confirmada | guest name, dates, guests, total, balance, cancellation link, guest login |
| `CN_PAYMENT_RECEIVED` | Votre paiement est bien reçu | Your payment has been received | Hemos recibido tu pago | paid amount, balance, booking ID, next step |
| `CN_PAYMENT_DUE` | Une étape reste à finaliser | One step remains to complete | Queda un paso por completar | amount due, payment link, deadline, support contact |
| `CN_PREPARE_T14` | Cauterets vous attend | Cauterets is waiting for you | Cauterets te espera | local welcome, expected arrival, preparation link |
| `CN_PREPARE_T7` | Préparons votre arrivée | Let’s prepare your arrival | Preparemos tu llegada | arrival window, traveller details, police-form link when applicable |
| `CN_ACCESS_RELEASED` | Tout est prêt pour votre arrivée | Everything is ready for your arrival | Todo está listo para tu llegada | guide link/template, address, parking, check-in window, access block, emergency number |
| `CN_ACCESS_BLOCKED` | Une dernière étape avant votre arrivée | One last step before arrival | Un último paso antes de tu llegada | missing requirement, secure completion link, support contact; never access code |
| `CN_WELCOME` | Bienvenue chez Nours | Welcome to Chez Nours | Bienvenido a Chez Nours | short arrival welcome, support, essential reminder |
| `CN_IN_STAY` | Tout se passe bien ? | Is everything going well? | ¿Todo va bien? | support link, urgent contact, local recommendation |
| `CN_CHECKOUT_EVE` | Quelques repères pour votre départ | A few notes for your departure | Algunas indicaciones para tu salida | departure time, keys, waste, forgotten items |
| `CN_INVOICE` | Votre facture Chez Nours | Your Chez Nours invoice | Tu factura de Chez Nours | invoice PDF, booking dates, payment summary |
| `CN_THANK_YOU_REVIEW` | Merci pour votre séjour | Thank you for staying with us | Gracias por tu estancia | thank-you, review link, return invitation |
| `CN_CANCELLATION` | Confirmation de votre annulation | Cancellation confirmed | Confirmación de tu cancelación | cancellation date, refund status, support link |

## Beds24 content structure

Configure the following in Beds24, per property/room:

1. **Confirmation Messages** for direct bookings.
2. **Booking Templates** for `CN_ACCESS_RELEASED`, `CN_INVOICE` and the full guide.
3. **Auto Actions** for each event above, with one-time execution and explicit booking-source/status conditions.
4. **Property/room description fields** for address, arrival window, contacts, Wi-Fi and local identity variables.
5. **Namespaced booking-info codes** listed below.
6. **Outgoing email** using a Chez Nours sender/domain and consistent signature.

The guide should be maintained as a Beds24 Booking Template, with language versions and template variables. Beds24 supports multilingual guest guides and automatic attachment to an Auto Action email; large or channel-blocked PDFs should be replaced by a hosted HTTPS guide link. See [Guest Guide](https://wiki.beds24.com/index.php/Guest_Guide) and [Messages](https://wiki.beds24.com/index.php/Messages).

## Namespaced booking-info codes

| Code | Meaning | Writer | Removable? |
|---|---|---|---|
| `CN_PAYMENT_COMPLETE` | Canonical payment succeeded | application | yes on cancellation/refund policy |
| `CN_PAYMENT_DUE` | Balance remains due | Beds24/payment integration | yes when paid |
| `CN_POLICE_REQUIRED` | Foreign-traveller form required | application | yes when no longer applicable |
| `CN_POLICE_OK` | All required police forms validated | application | yes on cancellation or invalidation |
| `CN_ACCESS_RELEASED` | Access message is allowed to send | application | always remove on cancellation/revocation |
| `CN_ACCESS_REVOKED` | Access must not be sent/has been revoked | application/owner | terminal for cancelled stay |
| `CN_CHECKIN` | Guest marked checked-in | Beds24 or application reconciliation | yes after checkout if desired |
| `CN_CHECKOUT` | Guest marked checked-out | Beds24 or application reconciliation | no content impact |
| `CN_MESSAGE_EXCEPTION` | Message delivery or state mismatch requires review | application | owner closes manually |

Codes are control facts, not guest-facing copy. They must not contain access secrets, full police data, card data or provider payloads.

## Access-release rule

The access template must never be eligible merely because a date is approaching. It is eligible only when all are true:

```text
booking status != cancelled
AND payment state is canonical success / invoice balance = zero
AND (traveller nationality does not require police form OR CN_POLICE_OK exists)
AND CN_ACCESS_REVOKED does not exist
```

The application adds `CN_ACCESS_RELEASED` only after re-reading the authoritative Beds24 booking and completing the local validation. A cancellation webhook removes the release code and adds `CN_ACCESS_REVOKED` before any further message is queued.

## Channel policy

- E-mail is the canonical rich-content channel for direct bookings.
- Airbnb/Booking.com/Vrbo messages use the same plain-text semantic content, but channel formatting and attachment support vary.
- Never assume a masked OTA e-mail accepts a PDF; prefer a signed HTTPS guide link.
- A Beds24 booking webhook is a notification, not an ordered event stream. On `new`, `modify`, `cancel` or `message`, re-read the booking and apply idempotent state transitions. See [Beds24 booking webhooks](https://wiki.beds24.com/index.php/Setting/propertiesnotifyurl).
- Beds24 email/Auto Action scheduling is queue-based; trigger times are targets, not hard delivery guarantees. Owner alerts must cover stale or failed delivery.

## Acceptance gates

- All templates exist in FR/EN/ES with semantic parity.
- No access code appears in any message before `CN_ACCESS_RELEASED`.
- Cancellation removes access eligibility and produces an owner-visible audit fact.
- Direct and OTA-origin bookings map to the same communication sequence.
- Message sends are idempotent and visible in Beds24 Mail & Actions.
- Invoice is sent after checkout with a valid invoice number/template.
- A failed Beds24 webhook or stale provider read fails closed and alerts the owner.
- Staging only: no production sender, live access secret or live channel message.
