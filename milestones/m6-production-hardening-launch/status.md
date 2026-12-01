# M6 status

State: `complete` — local/staging hardening complete; production recommendation is `NO-GO` pending explicit external gates.

M5 is accepted. M6 launch-readiness and operational-rehearsal work is complete for the local/staging boundary; production remains explicitly gated.

Next evidence: authoritative-input reconciliation, security/accessibility/performance/recovery checks, alert and rollback rehearsal, then a go/no-go package.

## Evidence gathered

- Full local regression: `node --test spikes/m0/identity-local/test/*.test.mjs walking-skeleton/test/*.test.mjs` — **136/136 passed** after the M7 command/outbox/reconciliation/Stripe-gate additions.
- Beds24/channel unit suite: **50/50 passed**.
- Browser performance run (Chrome 157, 390×844, 4× CPU slowdown, throttled 9 Mbps / 85 ms RTT):
  - discovery navigation: 1125 ms; FCP/LCP: 328 ms; CLS: 0; TBT: 6 ms;
  - availability + quote: 1195 ms; booking details: 51 ms;
  - transferred JavaScript: 148.73 KiB.
  - Limitations: local loopback and synthetic content; no field p75 claim.
- SQLite recovery rehearsal:
  - backup integrity `ok`, foreign-key violations `0`, schema version `18`;
  - restored database integrity `ok`, foreign-key violations `0`, schema version `18`.
- Beds24 read-only smoke against the configured trial:
  - property/room identity matched;
  - availability and offers returned `fresh` with one offer;
  - multilingual property/room content projection returned `fresh` for FR/EN/ES;
  - daily-price configuration is now reconciled: calendar state `fresh`, one calendar entry covering the tested range, and `price1` is exposed; availability and offers remain `fresh`.
- Stripe test account read-only check: account endpoint returned HTTP 200 for a French EUR Standard account; no live-mode or write operation was performed.
- Added the local/staging operations, monitoring and rollback runbook: [`operations-runbook.md`](./operations-runbook.md).
- Monitoring drill: local `GET /health` returned HTTP 200 with `{"ok":true,"mode":"m1-walking-skeleton"}` and production-safe security headers; server was stopped after the check.
- Calendar price projection now supports Beds24 `price1`–`price16` values and displays the first applicable daily price under each calendar day; missing prices remain fail-closed. Full regression after this change: **115/115 passed**.
- Added an integration regression proving daily Beds24 prices are projected as EUR minor units in month availability without making the local skeleton bookable.
- Added `spikes/m0/channel-beds24/scripts/config-audit.mjs`, a secret-free read-only audit that reports the exact provider condition. It now reports identity/content/availability/offers and daily-price calendar all ready.
- Beds24 was updated to daily pricing. The audit now reports calendar `fresh` with `price1`; the local `/api/v1/availability?...&view=month` end-to-end check returned `priceMinor: 10000` and `priceCurrency: EUR` for every tested date. The local server was stopped after verification.
- Added the requirement-by-requirement [`acceptance-matrix.md`](./acceptance-matrix.md); latest full regression remains **115/115 passed**.
- Fixed the month-boundary price projection: past days no longer invalidate future daily prices. Browser verification now renders 27 price labels in the current month (`100,00 €` sample), and a regression covers a month that starts before today.
- Diagnosed a Beds24 token quota response (`429` on `/authentication/token`) during repeated local refreshes. Availability and quote routes now fail closed with a safe `200` unknown/provider-observation state instead of leaking a generic `500`; regression coverage added. The server was restarted and the live calendar endpoint returned `200` with prices.
- Added a 60-second per-client monthly-calendar cache to reduce repeated Beds24 credit consumption; a regression confirms duplicate month reads make one provider call.
- Current local/staging regression after M7 provider command/outbox/reconciliation and Stripe-gate additions: **136/136 passed**; Stripe remains test-only and browser-disabled until a complete provider-backed Checkout rehearsal is completed.
- Fresh read-only Beds24 audit (2026-11-04): identity matched; FR/EN/ES content `fresh`; calendar `fresh` with daily prices; availability `fresh`; offers `fresh` with one offer for the 2027-01-03→2027-02-02 trial window.
- Fresh read-only Stripe check (2026-11-04): HTTP 200; France/EUR test account; configured key is `sk_test_`, `STRIPE_ACCOUNT_MODE=test`, test-account confirmation enabled and webhook secret configured. Test account reports `charges_enabled=false` and `payouts_enabled=false`, so this remains a rehearsal-only account and not a production readiness signal.
- Current local monitoring drill: `GET http://127.0.0.1:4396/health` returned HTTP 200 with `{"ok":true,"mode":"m1-walking-skeleton"}` and security headers including `nosniff`, `DENY` framing, CSP and `no-store`.
- Current backup/rollback rehearsal: backup, verify and restore all returned integrity `ok`, foreign-key violations `0`, schema version `18` for `/private/tmp/chez-nours-m6-current-*` artifacts.
- Refreshed Chrome 157 lab performance evidence (2026-11-04): discovery navigation 1178 ms, LCP/FCP 376 ms, CLS 0, TBT 34 ms; availability + quote 1831 ms; booking details 56 ms; transferred JavaScript 149.15 KiB. Field p75 remains unclaimed.
- Refreshed Chrome browser acceptance after fixing a calendar-navigation readiness race: **10/10 passed**. The 320px keyboard journey now waits for availability projection before selecting adjacent nights.

## Remaining launch gates

- Final real property photography, facts and approved trilingual/legal copy.
- Production-equivalent provider configuration and reconciliation evidence.
- Monitoring/alert routing rehearsal with named escalation contacts.
- Explicit production go/no-go and deployment authorization.
