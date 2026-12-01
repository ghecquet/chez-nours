import { randomUUID } from 'node:crypto';

const PROPERTY_ID = 'chez-nours';
const HOLD_TTL_MS = 30 * 60 * 1000;

function nightsBetween(checkIn, checkOut) {
  const first = Date.parse(`${checkIn}T12:00:00Z`);
  const last = Date.parse(`${checkOut}T12:00:00Z`);
  if (!Number.isFinite(first) || !Number.isFinite(last) || last <= first) throw new Error('INVALID_DATE_RANGE');
  const dates = [];
  for (let instant = first; instant < last; instant += 86_400_000) dates.push(new Date(instant).toISOString().slice(0, 10));
  return dates;
}

export class PostgresBookingAllocationService {
  constructor({ database, now = () => Date.now(), propertyId = PROPERTY_ID } = {}) {
    if (!database || typeof database.transaction !== 'function') throw new TypeError('database is required');
    this.database = database;
    this.now = now;
    this.propertyId = propertyId;
  }

  async createHold({ commandKey, fingerprint, checkIn, checkOut, quote = {} } = {}) {
    if (!commandKey || !fingerprint) throw new Error('COMMAND_IDEMPOTENCY_REQUIRED');
    const nights = nightsBetween(checkIn, checkOut);
    const expiresAt = new Date(this.now() + HOLD_TTL_MS);
    return this.database.transaction(async (tx) => {
      const prior = await tx.query('SELECT hold_id, fingerprint, result_json FROM command_results WHERE command_key = $1', [commandKey]);
      if (prior.rowCount) {
        if (prior.rows[0].fingerprint !== fingerprint) throw new Error('IDEMPOTENCY_CONFLICT');
        return prior.rows[0].result_json;
      }
      const holdId = randomUUID();
      await tx.query('INSERT INTO holds(id, status, expires_at) VALUES ($1, $2, $3)', [holdId, 'ACTIVE', expiresAt]);
      try {
        for (const night of nights) {
          await tx.query(
            'INSERT INTO night_allocations(property_id, night, kind, owner_id, expires_at) VALUES ($1, $2, $3, $4, $5)',
            [this.propertyId, night, 'HOLD', holdId, expiresAt],
          );
        }
      } catch (error) {
        if (error.code === '23505') throw new Error('STAY_UNAVAILABLE', { cause: error });
        throw error;
      }
      const result = { holdId, status: 'ACTIVE', checkIn, checkOut, nights, expiresAt: expiresAt.toISOString(), quote };
      await tx.query(
        'INSERT INTO command_results(command_key, fingerprint, hold_id, result_json) VALUES ($1, $2, $3, $4::jsonb)',
        [commandKey, fingerprint, holdId, JSON.stringify(result)],
      );
      return result;
    });
  }
}
