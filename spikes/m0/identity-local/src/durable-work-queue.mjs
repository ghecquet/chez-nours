import { randomUUID } from 'node:crypto';
import { transaction } from './database.mjs';

const MAX_ATTEMPTS = 3;
const BASE_RETRY_MS = 1_000;
const MAX_RETRY_MS = 60_000;

export class WorkQueueError extends Error {
  constructor(code, status = 409) {
    super(code);
    this.name = 'WorkQueueError';
    this.code = code;
    this.status = status;
  }
}

function view(row) {
  return {
    workItemId: row.work_item_id,
    workType: row.work_type,
    schemaVersion: Number(row.schema_version),
    aggregateType: row.aggregate_type,
    aggregateId: row.aggregate_id,
    correlationId: row.correlation_id,
    status: row.status,
    attemptCount: Number(row.attempt_count),
    maxAttempts: Number(row.max_attempts),
    availableAt: new Date(Number(row.available_at)).toISOString(),
    ...(row.lease_token ? { leaseToken: row.lease_token } : {}),
    leaseUntil: row.lease_until === null ? null : new Date(Number(row.lease_until)).toISOString(),
    lastErrorCode: row.last_error_code,
  };
}

export class DurableWorkQueue {
  constructor({ db, now = () => Date.now() }) {
    if (!db || typeof db.prepare !== 'function') throw new TypeError('db is required');
    this.db = db;
    this.now = now;
  }

  enqueuePaymentReconciliationInTransaction({ flowId, holdId, eventId, outcome, correlationId, now = this.now() }) {
    if (!['SUCCEEDED', 'FAILED'].includes(outcome)) throw new WorkQueueError('INVALID_WORK_OUTCOME', 400);
    const id = randomUUID();
    const correlation = correlationId || randomUUID();
    const payload = JSON.stringify({ flowId, holdId, eventId, outcome });
    this.db.prepare(
      `INSERT OR IGNORE INTO local_demo_work_items
       (work_item_id, work_type, schema_version, idempotency_key, aggregate_type, aggregate_id,
        payload_json, correlation_id, status, attempt_count, max_attempts, available_at,
        lease_owner, lease_until, last_error_code, created_at, updated_at)
       VALUES (?, 'SIMULATED_PAYMENT_EVENT_RECONCILIATION', 1, ?, 'DEMO_HOLD', ?, ?, ?, 'PENDING', 0, ?, ?, NULL, NULL, NULL, ?, ?)`,
    ).run(id, `payment-event:${flowId}:${eventId}`, holdId, payload, correlation, MAX_ATTEMPTS, now, now, now);
    return this.db.prepare('SELECT * FROM local_demo_work_items WHERE idempotency_key = ?')
      .get(`payment-event:${flowId}:${eventId}`);
  }

  claimNext(workerId, { leaseMs = 30_000 } = {}) {
    if (typeof workerId !== 'string' || !/^[A-Za-z0-9._:-]{1,80}$/.test(workerId)) throw new WorkQueueError('INVALID_WORKER_ID', 400);
    if (!Number.isSafeInteger(leaseMs) || leaseMs < 1_000 || leaseMs > 300_000) throw new WorkQueueError('INVALID_LEASE', 400);
    return transaction(this.db, () => {
      const now = this.now();
      const expired = this.db.prepare(
        "SELECT * FROM local_demo_work_items WHERE status = 'RUNNING' AND lease_until <= ?",
      ).all(now);
      for (const item of expired) {
        const dead = Number(item.attempt_count) >= MAX_ATTEMPTS;
        this.db.prepare(
          `INSERT INTO local_demo_work_attempts
           (attempt_id, work_item_id, attempt_number, worker_id, outcome, safe_error_code, correlation_id, created_at)
           VALUES (?, ?, ?, ?, 'LEASE_EXPIRED', 'WORKER_LEASE_EXPIRED', ?, ?)`,
        ).run(randomUUID(), item.work_item_id, item.attempt_count, item.lease_owner, item.correlation_id, now);
        this.db.prepare(
          `UPDATE local_demo_work_items SET status = ?, available_at = ?, lease_owner = NULL, lease_token = NULL, lease_until = NULL,
             last_error_code = 'WORKER_LEASE_EXPIRED', updated_at = ? WHERE work_item_id = ? AND status = 'RUNNING'`,
        ).run(dead ? 'DEAD_LETTER' : 'RETRY_WAIT', now, now, item.work_item_id);
      }
      const next = this.db.prepare(
        `SELECT * FROM local_demo_work_items
         WHERE status IN ('PENDING', 'RETRY_WAIT') AND available_at <= ? AND attempt_count < max_attempts
         ORDER BY available_at, created_at LIMIT 1`,
      ).get(now);
      if (!next) return null;
      const attempt = Number(next.attempt_count) + 1;
      const leaseToken = randomUUID();
      this.db.prepare(
        `UPDATE local_demo_work_items SET status = 'RUNNING', attempt_count = ?, lease_owner = ?, lease_token = ?,
           lease_until = ?, updated_at = ? WHERE work_item_id = ? AND status IN ('PENDING', 'RETRY_WAIT')`,
      ).run(attempt, workerId, leaseToken, now + leaseMs, now, next.work_item_id);
      return view(this.db.prepare('SELECT * FROM local_demo_work_items WHERE work_item_id = ?').get(next.work_item_id));
    });
  }

  complete(workItemId, workerId, leaseToken) {
    return transaction(this.db, () => {
      const now = this.now();
      const row = this.#leasedItem(workItemId, workerId, leaseToken, now);
      this.db.prepare(
        `INSERT INTO local_demo_work_attempts
         (attempt_id, work_item_id, attempt_number, worker_id, outcome, safe_error_code, correlation_id, created_at)
         VALUES (?, ?, ?, ?, 'COMPLETED', NULL, ?, ?)`,
      ).run(randomUUID(), workItemId, row.attempt_count, workerId, row.correlation_id, now);
      this.db.prepare(
        `UPDATE local_demo_work_items SET status = 'COMPLETED', lease_owner = NULL, lease_token = NULL, lease_until = NULL, updated_at = ?
         WHERE work_item_id = ? AND status = 'RUNNING' AND lease_owner = ? AND lease_token = ?`,
      ).run(now, workItemId, workerId, leaseToken);
      return view(this.db.prepare('SELECT * FROM local_demo_work_items WHERE work_item_id = ?').get(workItemId));
    });
  }

  fail(workItemId, workerId, leaseToken, safeErrorCode) {
    if (typeof safeErrorCode !== 'string' || !/^[A-Z][A-Z0-9_]{0,63}$/.test(safeErrorCode)) throw new WorkQueueError('INVALID_SAFE_ERROR_CODE', 400);
    return transaction(this.db, () => {
      const now = this.now();
      const row = this.#leasedItem(workItemId, workerId, leaseToken, now);
      const attempts = Number(row.attempt_count);
      const dead = attempts >= MAX_ATTEMPTS;
      const retryAt = now + Math.min(MAX_RETRY_MS, BASE_RETRY_MS * (2 ** Math.max(0, attempts - 1)));
      const status = dead ? 'DEAD_LETTER' : 'RETRY_WAIT';
      this.db.prepare(
        `INSERT INTO local_demo_work_attempts
         (attempt_id, work_item_id, attempt_number, worker_id, outcome, safe_error_code, correlation_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(randomUUID(), workItemId, attempts, workerId, status, safeErrorCode, row.correlation_id, now);
      this.db.prepare(
        `UPDATE local_demo_work_items SET status = ?, available_at = ?, lease_owner = NULL, lease_token = NULL, lease_until = NULL,
           last_error_code = ?, updated_at = ? WHERE work_item_id = ? AND status = 'RUNNING' AND lease_owner = ? AND lease_token = ?`,
      ).run(status, retryAt, safeErrorCode, now, workItemId, workerId, leaseToken);
      return view(this.db.prepare('SELECT * FROM local_demo_work_items WHERE work_item_id = ?').get(workItemId));
    });
  }

  ownerProjection() {
    return this.db.prepare(
      `SELECT work_item_id, work_type, schema_version, aggregate_type, aggregate_id, correlation_id, status,
              attempt_count, max_attempts, available_at, lease_until, last_error_code
       FROM local_demo_work_items ORDER BY created_at DESC LIMIT 100`,
    ).all().map((row) => ({
      ...view(row),
      availableAt: new Date(Number(row.available_at)).toISOString(),
    }));
  }

  attempts(workItemId) {
    return this.db.prepare(
      `SELECT attempt_number AS attemptNumber, worker_id AS workerId, outcome, safe_error_code AS safeErrorCode,
              correlation_id AS correlationId, created_at AS createdAt
       FROM local_demo_work_attempts WHERE work_item_id = ? ORDER BY attempt_number`,
    ).all(workItemId).map((row) => ({ ...row, createdAt: new Date(Number(row.createdAt)).toISOString() }));
  }

  #leasedItem(workItemId, workerId, leaseToken, now) {
    const row = this.db.prepare('SELECT * FROM local_demo_work_items WHERE work_item_id = ?').get(workItemId);
    if (!row) throw new WorkQueueError('WORK_ITEM_NOT_FOUND', 404);
    if (row.status !== 'RUNNING' || row.lease_owner !== workerId || row.lease_token !== leaseToken || Number(row.lease_until) <= now) {
      throw new WorkQueueError('WORK_LEASE_LOST', 409);
    }
    return row;
  }
}
