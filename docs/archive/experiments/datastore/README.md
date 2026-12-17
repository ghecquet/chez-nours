# M0-SPK-02 — candidate datastore allocation and recovery

Date: 2026-10-29

Owners: Lead Developer / Backend Developer

Status: **local engine evidence complete; managed/remote recovery evidence outstanding**

Scope: disposable M0 spike only; no production data, credentials, deployment, purchase, or vendor decision

## 1. Question and acceptance target

This spike compares Cloudflare D1/SQLite semantics with managed PostgreSQL for the authoritative Chez Nours booking ledger. It addresses `FUN-011`, `FUN-022`, `NFR-005`, `NFR-013`, `EDG-001`–`EDG-005`, `RSK-010`, and PRD `QAF-002`.

The required evidence is:

- two overlapping same-night allocations produce exactly one winner;
- a multi-night conflict rolls back the whole hold;
- expired allocations release and a new command can retry safely;
- a lost/ambiguous write response can be reconciled without a duplicate effect;
- migrations, durable jobs, monitoring, backup/PITR, restoration, and costs are understood;
- the candidate can demonstrate RPO no worse than five minutes, safe booking RTO no worse than four hours, PITR of at least seven days, daily-backup retention of at least 35 days, and fail-closed reconciliation after restore.

## 2. Reproduction

From this directory:

```sh
./run-tests.sh
```

Observed environment:

- macOS arm64;
- SQLite `3.51.0`;
- Python `3.14.5` standard library;
- PostgreSQL `16.15` from `/opt/homebrew/opt/postgresql@16/bin`, started only as an isolated cluster under `.tmp/postgres` with a spike-specific Unix socket under `/private/tmp`;
- spike-local Wrangler `4.155.0` and its local Miniflare/workerd D1 binding;
- no Cloudflare login, remote D1 database, managed PostgreSQL account, production credential, or production data.

Observed result:

```text
SQLite: 5 tests passed
PostgreSQL 16: 5 tests passed
Local Wrangler D1: 5 tests passed
```

The PostgreSQL harness initializes, starts, and stops a new local cluster on every run; it never targets an external database. The D1 harness deletes only its spike-local `d1/.wrangler` state, applies the schema through `wrangler d1 execute --local`, runs a local Worker using the D1 binding, and never uses `--remote`. Both local servers require permission to bind/use OS resources; all durable test artifacts remain under the spike directory, except the PostgreSQL socket and requested Wrangler log under explicit `/private/tmp/chez-nours-*` paths.

## 3. Executed evidence

| Case | Local SQLite | Local Wrangler D1 | Local PostgreSQL 16 | What it proves |
|---|---|---|---|---|
| Parallel same-night contenders | Pass: one winner | Pass: two simultaneous HTTP Worker calls produce `201` + `409`; one hold/allocation/command remains | Pass: concurrent `psql` transactions produce one commit and one unique-key failure | The unique `(property_id, night)` invariant gives exactly one local winner on all three engines |
| Atomic multi-night allocation | Pass | Pass: D1 `batch()` rolls back hold, free nights, and command result after a middle-night conflict | Pass: the transaction rolls back the whole crossing hold | Allocation and command result must be one transaction/batch, never one write per night |
| Expiry and retry | Pass | Pass: transactional expiry cleanup releases both nights and a fresh hold succeeds | Pass: transactional expiry cleanup releases both nights and a fresh hold succeeds | Expiry can be fail-safe when commands enforce it transactionally; scheduled cleanup remains an optimization |
| Ambiguous response | Pass | Pass: a deliberately discarded success is recovered by command key; same fingerprint returns stored result and changed fingerprint conflicts | Pass: the committed command/result is queried before a changed retry is rejected | A durable command result reconciles an unknown commit outcome without duplicate effect |
| Logical backup/restore | Pass: SQLite backup API copy and integrity check | Pass: `wrangler d1 export --local`, removal of only local D1 state, re-import, and known-state query | Pass: custom-format `pg_dump`, fresh restore database, and known-state query | Local logical portability works; it is **not** remote D1 Time Travel, managed PostgreSQL PITR, or an RPO/RTO result |

These tests use no timing delay as the correctness mechanism. SQLite synchronizes two callers and relies on `BEGIN IMMEDIATE` plus the unique constraint. Local D1 sends two concurrent HTTP requests to a real Wrangler Worker binding and uses `D1Database.batch()`. PostgreSQL uses independent `psql` processes against the local server and asserts the losing transaction reports the unique-constraint violation. Small readiness waits only detect server startup.

## 4. Allocation and ambiguous-result pattern

The recommended command shape is the same for either engine:

1. The client generates an opaque command/idempotency key and a canonical request fingerprint.
2. One database transaction records the command, creates the hold, and inserts every requested local night.
3. The unique `(property_id, night)` constraint makes an overlapping contender fail.
4. Any failure rolls back command, hold, and every night together.
5. The committed command row stores the resulting hold identifier and response projection.
6. If the caller loses the commit response, it first reads by command key. Matching fingerprint returns the stored result; a different fingerprint is a conflict.
7. No external provider call occurs inside this transaction. Stripe, email, channel, and job work starts from a durable outbox after commit.

For D1 specifically, the Workers `batch()` API executes prepared statements sequentially as one transaction and rolls the whole batch back if a statement fails. D1 write calls are not automatically retried, and an application timeout created with `Promise.race` does not cancel the write; the write may still commit. Therefore the durable command-result check is mandatory, not optional. See [D1 `batch()` semantics](https://developers.cloudflare.com/d1/worker-api/d1-database/) and [D1 ambiguous write/timeout guidance](https://developers.cloudflare.com/d1/observability/debug-d1/).

For PostgreSQL, the same invariant can use one transaction and a multi-row insert under the unique primary key. Default `READ COMMITTED` is sufficient for the uniqueness invariant; `SERIALIZABLE` remains available for workflows whose correctness depends on a broader read/write predicate and must retry serialization failures. See [PostgreSQL transaction isolation](https://www.postgresql.org/docs/18/transaction-iso.html).

## 5. Candidate comparison

### Transaction and concurrency

| Dimension | Cloudflare D1 | Managed PostgreSQL |
|---|---|---|
| Engine model | Managed SQLite semantics accessed from Workers | Full PostgreSQL transactions through direct or pooled connections |
| Write concurrency | A D1 database is single-threaded and processes queries one at a time; overload can queue then reject requests | MVCC permits concurrent work; unique constraints serialize the conflicting night and normal retry handling covers deadlock/serialization failures |
| Multi-statement atomicity | `batch()` is an atomic sequential transaction; actual local Worker-binding batch rollback passed | Native transactions and multi-row statements; actual PostgreSQL 16 rollback passed |
| Ambiguous response | Documented risk: a timed-out Worker wait does not cancel a write, so reconcile by durable command key | Network loss after `COMMIT` can also make outcome unknown; reconcile by durable command key before retry |
| Read consistency | Primary reads are current; optional read replicas require Sessions/bookmarks for sequential consistency | Primary reads follow PostgreSQL isolation; replicas/poolers require provider-specific consistency and routing decisions |
| Capacity fit | One-property volume is far below D1's 10 GB paid database limit; single-writer throughput is likely adequate but must be measured remotely | One-property volume is trivial; connection pooling and minimum instance/service sizing dominate |

D1 current limits and serialization behavior are documented in [D1 limits](https://developers.cloudflare.com/d1/platform/limits/). D1 read replicas are asynchronous and require Sessions/bookmarks for sequential consistency ([D1 read replication](https://developers.cloudflare.com/d1/best-practices/read-replication/)).

### Recovery against `QAF-002`

| PRD target | D1 current documented capability | Representative managed PostgreSQL capability | Spike disposition |
|---|---|---|---|
| No silent acknowledged-record loss | Durable writes plus command reconciliation are architecturally possible | PostgreSQL WAL/transactions plus command reconciliation are architecturally possible | SQLite, local Wrangler D1, and PostgreSQL 16 command reconciliation passed; neither remote platform exercised |
| RPO ≤ 5 minutes | Time Travel restores to any minute; paid history is 30 days | Amazon RDS says latest restorable time is typically within five minutes | Documentation supports feasibility; measurement absent |
| Safe booking RTO ≤ 4 hours | In-place Time Travel restore cancels in-flight work; actual duration is not stated | RDS restores a new instance; actual duration depends on data/instance and is not guaranteed by the cited docs | Must time an actual rehearsal and include DNS/config/reconciliation |
| PITR window ≥ 7 days | 7 days free / 30 days paid | RDS automated backup/PITR retention 0–35 days (1–35 for Multi-AZ cluster) | Both can meet ≥7 days when configured |
| Daily backup retention ≥ 35 days | Time Travel max 30 days; requires scheduled export to separately retained object storage | RDS can retain automated backups for 35 days | D1 does not meet this target alone |
| Restore plus Stripe/inventory reconciliation | Application responsibility after restore | Application responsibility after restore | Not exercised; remains blocking |

Cloudflare states that Time Travel is always on, has minute-level restore points, costs no extra, and restores in place; paid retention is 30 days and free retention is seven days. Cloudflare also documents exporting D1 to R2 for longer retention. See [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) and [D1 limits](https://developers.cloudflare.com/d1/platform/limits/).

Amazon RDS is used here only as a representative managed PostgreSQL control plane because its primary documentation directly matches the PRD retention target: automated backups can be retained for up to 35 days and point-in-time restore is typically available to within five minutes of current time. See [RDS backup retention](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_WorkingWithAutomatedBackups.BackupRetention.html) and [RDS backup and restore](https://aws.amazon.com/rds/features/backup/). This is not a provider selection.

PostgreSQL itself supports continuous WAL archiving and PITR, but a managed provider's control plane, retention, and restore procedure must be tested independently. A logical `pg_dump` is not a PITR substitute ([PostgreSQL continuous archiving and PITR](https://www.postgresql.org/docs/18/continuous-archiving.html)).

### Jobs and event processing

The database transaction should persist outbox/inbox rows. Execution remains a separate system responsibility:

- D1 can pair with Workers, Queues, or Workflows. Queues retry deliveries and support a dead-letter queue, but handlers remain idempotent; Workflows adds durable multi-step state and retries. These products add their own operations, retention, observability, and billing. See [Queues retry behavior](https://developers.cloudflare.com/queues/configuration/batching-retries/), [dead-letter queues](https://developers.cloudflare.com/queues/configuration/dead-letter-queues/), and [Workflows](https://developers.cloudflare.com/workflows/).
- Managed PostgreSQL can be drained by an application worker using transactional row claims. The provider does not remove the need for an outbox, retry ceiling, dead-letter/manual-review state, and job correlation. Serverless/edge access may require a transaction pooler or proxy.

No job provider was exercised in this spike. Hold expiry must also be enforced during availability/hold commands, so a delayed cleanup job cannot leave expired nights unavailable.

### Migration and portability

- Both candidates support versioned SQL migrations, forward compatibility checks, and synthetic rehearsal. Neither the existing `backend/migrations/0001_init.sql` nor this spike schema is production-ready.
- D1 is SQLite-compatible but has platform API/limit differences; export and restore procedures need a Wrangler/control-plane rehearsal.
- PostgreSQL offers mature `pg_dump`/`pg_restore` portability and richer transaction/indexing features, but provider extensions, poolers, and operational configuration can still create lock-in.
- Production migration must import only reconciled future reservations/blocks and then run allocation integrity checks before booking opens (`ACC-010`).

### Observability

- D1 exposes query volume, latency, rows read/written, response bytes, and database size through dashboard/GraphQL; documented analytics retention is 31 days. Query text is captured without bound values. See [D1 metrics and analytics](https://developers.cloudflare.com/d1/observability/metrics-analytics/).
- Amazon RDS exposes database/OS metrics, logs, alarms, and query performance through CloudWatch, Enhanced Monitoring, and Database Insights/Performance Insights. See [RDS monitoring](https://docs.aws.amazon.com/AmazonRDS/latest/gettingstartedguide/managing-monitoring-perf.html).
- Neither option supplies business integrity monitoring automatically. The application must alert on allocation invariants, stale outbox work, Stripe/provider gaps, restore reconciliation, and command states that remain indeterminate.

### Cost and operating assumptions

These are comparison assumptions, not an approved budget:

- D1 is usage-priced by rows read/written and storage and scales to zero. Current paid allowances include 25 billion rows read, 50 million rows written, and 5 GB storage before D1 overages; Workers, Queues, Workflows, R2 exports, logs, and support are separate cost surfaces. See [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) and [Queues pricing](https://developers.cloudflare.com/queues/platform/pricing/).
- A small one-property workload is likely to remain within D1 database allowances, but the mandatory longer-retention export and recovery rehearsal add engineering and operations work.
- Managed PostgreSQL normally charges for provisioned/active compute, storage, backup storage, monitoring, and possibly a connection proxy. RDS is pay-as-you-go with region/instance/storage-dependent pricing; no credible monthly amount can be produced until region, availability model, instance class, storage, proxy, monitoring, and backup policy are selected. See [RDS for PostgreSQL pricing](https://aws.amazon.com/rds/postgresql/pricing/).
- Cost cannot outweigh `QAF-002`: if the preferred low-cost configuration cannot demonstrate the recovery targets, M0 requires a human cost/risk decision.

## 6. Exact evidence gaps

### Cloudflare D1

Wrangler `4.155.0` and the local D1 Worker binding now prove the core allocation semantics and local logical export/import. No Cloudflare account, scoped credential, or remote D1 database was used. The exact remaining remote evidence is:

- two globally executed Worker invocations contending on the same remote database, including actual service queueing/overload behavior;
- a remote committed write whose Worker/client response is lost or reset, followed by command-key reconciliation;
- Sessions/bookmark behavior if read replication is enabled;
- migration and rollback/forward recovery through the actual D1 control plane;
- Time Travel bookmark selection, destructive restore duration, undo, and post-restore integrity checks;
- automated export to longer-retention storage and restore from that export;
- GraphQL/query-insight monitoring, alert delivery, and real usage/cost metrics;
- fail-closed post-restore replay/reconciliation against acknowledged reservations, Stripe events, accepted terms, and immutable-document references.

The local `wrangler d1 export --local` pass proves SQL export/import mechanics only. It does not prove remote export consistency, Time Travel, 30-day paid retention, the required separately retained 35-day daily backup, or any restore duration.

### Managed PostgreSQL

PostgreSQL `16.15` now proves engine-level concurrency, atomicity, expiry/retry, ambiguous-result reconciliation, and logical `pg_dump`/restore locally. No managed PostgreSQL account or disposable managed database was provided. The exact remaining managed evidence is:

- pooler/proxy behavior under concurrent serverless connections;
- provider backup/PITR configuration, ≥35-day automated-backup retention, restore-point freshness, and measured restore duration;
- WAL/durability, failover, maintenance, parameter, encryption/key, and regional behavior of the selected service tier;
- provider monitoring, database logs, query insight, backup alarms, and actionable alert routing;
- fail-closed post-restore replay/reconciliation against acknowledged reservations, Stripe events, accepted terms, and immutable-document references;
- actual regional compute/storage/backup/proxy/monitoring cost and support/SLA terms.

Creating a remote Cloudflare D1 database or an RDS/other managed instance changes external state and may incur cost; it requires separate authorization. No local result may be relabeled as provider PITR, HA, SLA, RPO, or RTO evidence.

## 7. Recommendation and exit decision

### Recommended next decision

Keep both candidates open, but use managed PostgreSQL as the **provisional recovery-leading candidate** because standard transactions/tooling and a representative control plane (RDS) can natively match the PRD's 35-day automated-backup retention. This is not an approval of AWS or any purchase.

D1 remains a credible low-operations/low-idle-cost candidate for the one-property workload if a remote follow-up proves transactional behavior and recovery, and if the architecture adds and rehearses a separately retained export because D1 Time Travel alone stops at 30 days. If Cloudflare ecosystem simplicity is preferred, the explicit decision package must include that export workflow, restore path, and its operating owner.

The next authorized evidence should run both comparable provider rehearsals:

1. provide a disposable Cloudflare development account/database with least-privilege credentials, then run remote D1 concurrency, ambiguity, migration, export, Time Travel restore/undo, reconciliation, monitoring, and cost checks; and
2. provide a disposable managed PostgreSQL instance, then run the same allocation contract through its pooler/direct path and perform a provider PITR/restore, reconciliation, monitoring, failover/maintenance, and cost rehearsal.

Candidate selection should occur only after both options have comparable restore-time and operational-cost evidence.

### M0-SPK-02 exit criteria

**Not met, but the local engine portion is complete.** The spike now has reproducible passing evidence on SQLite, the actual local Wrangler D1 binding, and PostgreSQL 16, including logical export/restore. It still does not exercise remote D1, a managed PostgreSQL service, either provider's PITR/backup control plane, post-restore Stripe/inventory reconciliation, or a timed safe-booking RTO. `QAF-002` therefore remains architecture-blocking and cannot be marked passed from local logical backup or documentation.
