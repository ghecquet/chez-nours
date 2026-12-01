# M1 local SQLite recovery evidence

Date: 2026-11-02  
Disposition: local adapter recovery demonstrated; **does not close BEF-006**

## Implementation

`spikes/m0/identity-local/src/database.mjs` now provides an SQLite-consistent `VACUUM INTO` snapshot, integrity/foreign-key verification, and restore to a new destination only. Snapshot and restore files receive owner-only permissions; existing destinations and source-equal targets are rejected. `walking-skeleton/scripts/local-database-recovery.mjs` exposes `backup`, `verify`, and `restore`, with `npm run db:backup`, `npm run db:verify -- <path>`, and `npm run db:restore -- <source> <new-path>` documented in the walking-skeleton README.

## Recorded checks

| Check | Result |
|---|---|
| Module test with active synthetic hold and pending event/outbox | Passed; restored hold/event/outbox rows remain readable and pending |
| Backup database integrity | `ok` |
| Foreign-key check | 0 violations |
| Schema version after restore | 6 |
| Destination overwrite | Rejected by automated test |
| Live loopback demo database snapshot | Created successfully with `VACUUM INTO` while the demo server remained running |
| Restore to new ignored local path | Succeeded; `integrity_check=ok`, 0 foreign-key violations, schema version 6 |
| Post-restore CLI verification | Passed |

The server-level snapshot was saved under ignored `walking-skeleton/server/.tmp/backups/`; the restored copy is under ignored `walking-skeleton/server/.tmp/restore-check.sqlite`. These paths contain only the synthetic local demo fixture.

## Limits

This validates only a single-process local SQLite snapshot and restore to a new file. It does not provide managed retention, encrypted off-host storage, backup scheduling, recovery-point objectives, point-in-time recovery, production restore under load, rollback/reconciliation of external provider events, or an operational recovery runbook. Keep the current demo database isolated from any real guest or provider data.
