#!/usr/bin/env node

/**
 * Staging-only smoke verifier for the Beds24 communication relay.
 *
 * It intentionally requires an explicit disposable booking id. The endpoint
 * re-reads that booking and may apply the normal CN_* reconciliation codes.
 * Nothing in this script targets production or prints the shared secret.
 */

const endpoint = process.env.BEDS24_STAGING_WEBHOOK_URL ?? 'https://staging.chez-nours.com/api/v1/webhooks/beds24';
const secret = process.env.BEDS24_WEBHOOK_SECRET;
const bookingId = process.argv[2];

if (!/^https:\/\/staging\.chez-nours\.com\/api\/v1\/webhooks\/beds24$/.test(endpoint)) {
  throw new Error('Refusing non-staging Beds24 webhook URL. Set BEDS24_STAGING_WEBHOOK_URL to the exact staging endpoint.');
}
if (!secret || !/^[A-Za-z0-9_-]{16,}$/.test(secret)) {
  throw new Error('Set BEDS24_WEBHOOK_SECRET in the staging shell; the value is never printed.');
}
if (!/^\d{1,16}$/.test(String(bookingId ?? ''))) {
  throw new Error('Usage: node walking-skeleton/scripts/verify-beds24-webhook.mjs <disposable-booking-id>');
}

const response = await fetch(`${endpoint}?secret=${encodeURIComponent(secret)}`, {
  method: 'POST',
  headers: {
    'content-type': 'application/json',
    'x-beds24-webhook-secret': secret,
  },
  body: JSON.stringify({ id: Number(bookingId), status: 'modify', action: 'staging_smoke' }),
});
const body = await response.json().catch(() => ({}));
const redacted = {
  httpStatus: response.status,
  accepted: body.accepted ?? false,
  state: body.state ?? body.provider ?? 'unknown',
  event: body.event ?? null,
  accessReleased: body.accessReleased ?? null,
  accessReasons: Array.isArray(body.accessReasons) ? body.accessReasons : [],
  applied: body.applied ?? null,
};
process.stdout.write(`${JSON.stringify(redacted, null, 2)}\n`);
if (!response.ok && response.status !== 202) process.exitCode = 1;
