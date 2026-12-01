# Remote datastore recovery protocol — D1 and managed PostgreSQL

Run both candidates with the same synthetic marker set. Local allocation/logical-export evidence already passes; this protocol measures managed control-plane behavior required by PRD `QAF-002`. It does not authorize creating a paid service or performing an in-place restore without explicit human approval.

## Targets and scopes

Binding targets:

- acknowledged-record RPO no worse than five minutes;
- safe-booking RTO no worse than four hours, including connection/config switch and reconciliation;
- PITR window at least seven days;
- daily backup retention at least 35 days;
- booking remains closed after restore until acknowledged allocations/reservations, Stripe events, accepted terms, audit/reconciliation state, and immutable-document references pass integrity/replay/reconciliation.

D1 minimum scope: one disposable `chez-nours-m0-*` database, database read/write/export, Time Travel bookmark/info/restore for that database, metrics/query insight read, and separately authorized retained-export target. Avoid broad account/Worker/domain administration.

Managed PostgreSQL minimum scope: one disposable instance/database ending `_m0_spike`, connect/migrate/backup metadata read, configure retention where allowed, create a PITR **clone**, read logs/metrics/alarms, and delete only the clone/source test instance. Prefer a role restricted to the disposable project. Record any unavoidable broader control-plane role.

```sh
node scripts/preflight.mjs datastore-d1 --offline
node scripts/preflight.mjs datastore-postgres --offline

# Only after account, billing, target, and restore authorization:
node scripts/preflight.mjs datastore-d1
node scripts/preflight.mjs datastore-postgres
```

Preflight performs no connection or restore. `ready: true` means only that detectable safety inputs are consistent.

## Shared synthetic marker set

Apply a versioned spike-only schema in the disposable target. Create correlated synthetic rows with `run_id=cn-m0-synthetic-001` for:

```text
allocation + confirmed reservation
provider payment event and application inbox acknowledgement
accepted terms version/reference
issued-document immutable object hash/reference (no actual invoice)
outbox/job cursor and reconciliation checkpoint
restore marker cn-m0-restore-marker-001
```

Record commit acknowledgement UTC time and independently query all marker hashes/counts. Do not copy production schemas/data or real Stripe/guest/document values.

## Remote engine and ambiguity pass

Before destructive recovery work, rerun the same-night one-winner, atomic multi-night conflict, expiry/retry, and command-key ambiguous-result contract through:

- actual remote D1 Worker invocations, including concurrent requests and a deliberately discarded response;
- actual managed PostgreSQL application path, both direct and intended pooler/proxy path.

For D1, test Sessions/bookmarks if read replication is enabled. For PostgreSQL, record isolation, pool mode, connection reset/retry, provider request/error identifiers, and any failover behavior. Engine-local success cannot substitute for this path evidence.

## PITR and restoration

1. Confirm configured retention and latest restorable time through the provider control plane. If the target cannot meet seven-day PITR and 35-day daily retention, stop for a human cost/risk decision.
2. Capture baseline marker hashes/counts, then add a second acknowledged marker and record its exact acknowledgement time.
3. Choose an authorized restore point that produces a known before/after boundary within five minutes. Record the provider's displayed restorable time and selection precision.
4. Prefer restoring to a new clone. D1 Time Travel is in-place; before invoking it, confirm database ID/name, current export, explicit `D1_REMOTE_RESTORE_AUTHORIZED=YES`, booking-closed state, and documented undo bookmark. Never interpolate an unvalidated database name into a command.
5. Start the timer before provider restore submission. Record accepted, provisioning, available, connection-ready, integrity-ready, reconciliation-ready, and safe-booking-ready timestamps separately.
6. Point only the disposable test client at the restored target. Run schema/version, constraint, marker hash/count, command-result, inbox/outbox, and foreign/reference integrity checks.
7. Keep booking closed. Replay/reconcile the intentionally missing post-restore acknowledgement from synthetic Stripe/channel/source evidence, then verify allocations, reservation, payment event, terms, document reference, and checkpoint converge exactly once.
8. Open only the synthetic booking gate after every integrity check passes and no manual-review item is unresolved. This timestamp is the measured safe-booking RTO.
9. For D1, exercise undo when authorized and separately export to the retained 35-day target, delete the database copy, import into a fresh disposable database, and rerun integrity/reconciliation. Time Travel's 30-day paid limit alone does not pass.
10. For managed PostgreSQL, exercise the selected provider's backup alarm, restore failure path, failover/maintenance behavior, logs/metrics/query insight, and connection/DNS/config rollback.

Expected output: selected restore point within the five-minute RPO; all required records either restored or deterministically replayed once; booking closed until reconciliation; safe-booking RTO within four hours; 35-day daily retention evidenced; monitoring and actual cost recorded. A fast database availability timestamp alone is not the RTO.

## Command templates

Use only after preflight and rechecking target IDs in the dashboard. These are intentionally placeholders because restore syntax and destructive semantics are provider/control-plane-version specific:

```text
wrangler d1 time-travel info <validated-disposable-name> --remote
wrangler d1 export <validated-disposable-name> --remote --output <spike-local-path>
wrangler d1 time-travel restore <validated-disposable-name> --remote --bookmark <recorded-bookmark>

<managed-provider-cli> describe-backups <validated-disposable-instance>
<managed-provider-cli> restore-to-point-in-time --source <validated-disposable-instance> --new-target <validated-restore-clone> --time <recorded-utc>
psql "$MANAGED_POSTGRES_URL" -v ON_ERROR_STOP=1 -f <spike-only-integrity-script>
```

Do not copy/paste until current official help confirms flags and target. Never use shell history for a database URL; prefer a `.pgpass`/secret-manager mechanism with restrictive permissions and remove it during cleanup.

## Cleanup

Export redacted metrics/configuration and synthetic marker results. Delete the restore clone, separately retained test export, test database/instance, alarms, credentials, and network rules only after confirming exact disposable IDs. For D1 in-place restore, use the recorded undo path if needed, then delete only the disposable database after evidence is complete. Revoke scoped tokens and verify billing stops.

If deletion, reconciliation, or billing state is ambiguous, mark `FAILED_CLOSED`, leave production untouched, preserve the minimum redacted evidence needed for support, and obtain human/vendor assistance. Never broaden a cleanup command to an account/project wildcard.
