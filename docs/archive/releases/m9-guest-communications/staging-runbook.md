# M9 staging runbook — Beds24 communication relay

This runbook is intentionally staging-only. It does not enable guest-facing
production messaging or deliver access secrets.

## Configure the service

Set the same randomly generated value in the staging service environment and
in Beds24 Auto Action 642089:

```env
BEDS24_WEBHOOK_SECRET=<shared-staging-secret>
BEDS24_ENABLE_WRITES=true
BEDS24_WRITE_REFRESH_TOKEN=<staging-write-refresh-token>
STAGING_ALLOW_REAL_TEST_EMAIL=true
```

Restart the staging service after changing the environment. Keep the secret
out of Git, logs and screenshots.

## Beds24 configuration

- Property: Chez Nours (`900001`), room: `900002`.
- Auto Action: `642089`, `CN staging webhook - booking lifecycle`.
- Trigger: `Réservation`, status `Tous` (including cancellations).
- Webhook: `https://staging.chez-nours.com/api/v1/webhooks/beds24`.
- Authentication: query parameter `secret` and the custom header
  `x-beds24-webhook-secret`.
- Payload: only booking id, status and action; the service re-reads the
  authoritative booking before applying codes.

## Verification

1. Create or modify a disposable Beds24 booking.
2. Confirm the staging service receives the webhook and performs a fresh
   Beds24 read.
3. Confirm the booking receives only the expected `CN_*` info codes.
4. Cancel the booking and confirm `CN_ACCESS_REVOKED` is applied and
   `CN_ACCESS_RELEASED` is removed.
5. Replay the same webhook and confirm no duplicate provider mutation.

The redacted smoke verifier is available once the service environment is set:

```sh
node walking-skeleton/scripts/verify-beds24-webhook.mjs <disposable-booking-id>
```

The expected endpoint response is redacted and contains the mapped event,
access decision, code diff and provider state; it must never contain guest PII
or access secrets.

The current staging smoke evidence uses cancelled booking `95759038` and
returns HTTP `200` with a fresh provider read and access revocation. Use a
different disposable booking for any further mutation testing.

## Messaging safety

The staging booking form accepts a real recipient only when
`STAGING_ALLOW_REAL_TEST_EMAIL=true`. This flag is staging-only and does not
enable production email delivery or bypass any payment/booking safeguards.

To deliver a real test message, configure an outgoing sender account in Beds24
and add a separate staging email action to the staging booking lifecycle
automation. Keep the sender and recipient under your control, and do not attach
the action to production bookings. The existing staging webhook action does not
send email by itself.

After configuring the sender, create one disposable staging booking with a
real test address, confirm receipt and the message headers, then cancel it and
confirm access codes are revoked. Before production, add provider delivery,
retry, invoice and post-stay evidence to the QA report.
