# Chez Nours — low-fidelity review prototype

This is a static, non-production M1 review artifact. It cannot create a reservation, charge a payment method, send a message, access a provider, or read production data.

All property facts, dates, prices, names, rules, policies, integrations, documents, and operational states are synthetic review fixtures unless explicitly supplied later as authoritative content.

## Open locally

From the repository root:

```sh
python3 -m http.server 8000
```

Open:

```text
http://localhost:8000/design/low-fidelity/#home
```

The prototype also works directly from `index.html`, but an HTTP preview more closely represents normal navigation.

## Recommended review path

1. `#home` — public hierarchy and one-time mountain-threshold gesture.
2. `#property` — room, sleeping, restriction, and physical-access evidence.
3. `#availability` — dates, unavailable reasons, stale fail-closed state, list alternative, and itemized quote.
4. `#quote` — changed price, minimum data, terms acceptance, and disabled progression.
5. `#payment` — Stripe transition, processing, confirmed, and manual-review states.
6. `#signin` and `#account` — OTP access, history, reservation, documents, and requests.
7. `#welcome` — locked, released, offline, and help states.
8. `#owner` and `#owner-calendar` — alert-first operations, sources, stale sync, calendar/list, and exception handling.
9. `#states` — loading, empty, partial, error, disabled, success, and language expansion.

Review at desktop and 320px. Use the FR/EN/ES switch on the home hero for representative expansion; it is not a complete translation layer.

## Exact questions for the first human gate

1. Does the public sequence give the right confidence-building order: place and welcome, property evidence, restrictions/access facts, then availability and price?
2. Is the single three-peak photo edge a recognizable but restrained use of the existing identity, or should M1 explore a different memorable gesture?
3. Does the booking flow make the distinction between dates, quote, Stripe payment, server verification, and confirmed reservation unmistakable?
4. Are stale availability, changed price, payment processing, and manual review explained with enough calm and clarity to preserve trust?
5. Does organizing the customer area by stay phase make preparation easier without hiding documents, terms, requests, or reservation status?
6. Does the owner experience put the right work first—exceptions, today's movements, and channel freshness—before statistics and configuration?
7. At 320px, is the information order still understandable and are any summaries, calendars, or navigation elements too dense?
8. Do the representative French, English, and Spanish samples reveal any wording or layout direction that should change before high fidelity?
9. Is any important state or decision missing from the end-to-end review before the team invests in visual polish?

## What this gate does not approve

- final typography, color, imagery, spacing, or motion;
- property facts, rates, fees, policies, restrictions, accessibility claims, location, or support promises;
- legal text or invoice compliance;
- provider selection, channel freshness, database, authentication, email, or monitoring architecture;
- production readiness of Stripe, customer identity, documents, welcome access, or owner operations.

