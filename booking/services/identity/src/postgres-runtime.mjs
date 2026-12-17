import { openPostgresDatabase } from './postgres-database.mjs';
import { PostgresBookingAllocationService } from './postgres-booking-allocation-service.mjs';

/**
 * Explicit staging-only opt-in. The regular application remains SQLite until
 * the complete async service port is accepted.
 */
export async function openPostgresAllocationRuntime({ env = process.env } = {}) {
  if (env.CHEZ_NOURS_POSTGRES_ALLOCATION !== '1') throw new Error('POSTGRES_ALLOCATION_NOT_ENABLED');
  const database = await openPostgresDatabase({
    connectionString: env.DATABASE_URL,
    migrationsDirectory: env.POSTGRES_MIGRATIONS_DIRECTORY,
    max: Number(env.PG_POOL_MAX ?? 10),
  });
  await database.migrate();
  return { database, allocation: new PostgresBookingAllocationService({ database }) };
}
