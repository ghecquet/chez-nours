# M6 operations and rollback runbook (local/staging)

This runbook is intentionally non-production. It does not publish a webhook, mutate Beds24/OTAs, charge Stripe, or send guest messages.

## Preflight

```bash
cd walking-skeleton
node --check server/app.mjs
node --check server/main.mjs
node --check public/app.js
node --test ../spikes/m0/identity-local/test/*.test.mjs test/*.test.mjs
node --env-file=.env.local ../spikes/m0/channel-beds24/scripts/read-only-smoke.mjs
```

Expected provider states: identity matched; availability/offers `fresh`; calendar must not be treated as usable unless the response contains complete date coverage and at least one `price1`–`price16` field per calendar entry.

## Monitoring drill

1. Start the loopback server with `npm start`.
2. Check `GET /health`; it must return `200` and `mode: m1-walking-skeleton`.
3. Authenticate on the owner subdomain with password + TOTP.
4. Confirm the owner dashboard shows the alert-first brief and the channel state.
5. Confirm stale/unknown Beds24 state is shown as manual review/closed and never opens sales.
6. Stop the server and record the failed health check as an environment outage; do not retry provider writes.

The production version still needs a named recipient, delivery channel, escalation timeout and acknowledgement evidence before go-live.

## Backup and rollback rehearsal

```bash
node scripts/local-database-recovery.mjs backup /private/tmp/chez-nours-m6-backup.sqlite
node scripts/local-database-recovery.mjs verify /private/tmp/chez-nours-m6-backup.sqlite
node scripts/local-database-recovery.mjs restore /private/tmp/chez-nours-m6-backup.sqlite /private/tmp/chez-nours-m6-restore.sqlite
node scripts/local-database-recovery.mjs verify /private/tmp/chez-nours-m6-restore.sqlite
```

Expected result: integrity `ok`, foreign-key violations `0`, and the same schema version before/after restore. In a real release, booking remains closed until inbox/outbox, allocations, Stripe references and channel state are reconciled after rollback.

## Rollback triggers

Close booking and enter manual review on any provider freshness gap, calendar price gap, allocation conflict, payment mismatch, authorization/redaction finding, migration incompatibility or failed restore verification. Preserve evidence; never delete provider objects or local event history to make the dashboard look healthy.
