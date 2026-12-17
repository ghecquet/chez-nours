import { resolve } from 'node:path';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openPostgresDatabase } from '../src/postgres-database.mjs';
import { PostgresSiteConfigRepository } from '../src/postgres-site-config.mjs';

const database = await openPostgresDatabase({
  connectionString: process.env.DATABASE_URL,
  migrationsDirectory: resolve(dirname(fileURLToPath(import.meta.url)), '../migrations-postgres-config'),
});
try {
  await database.migrate();
  const config = new PostgresSiteConfigRepository({ database });
  await config.setSetting('property', { propertyId: process.env.BEDS24_PROPERTY_ID ?? null, roomId: process.env.BEDS24_ROOM_ID ?? null, defaultLocale: 'fr', locales: ['fr', 'en', 'es'] });
  await config.setIntegrationReference('BEDS24', { enabled: true, publicConfig: { propertyId: process.env.BEDS24_PROPERTY_ID ?? null, roomId: process.env.BEDS24_ROOM_ID ?? null }, secretReference: 'staging/beds24' });
  await config.setIntegrationReference('STRIPE', { enabled: true, publicConfig: { mode: 'test', returnOrigin: process.env.PUBLIC_ORIGIN ?? null }, secretReference: 'staging/stripe-test' });
  console.log(JSON.stringify({ state: 'configuration_database_ready', schema: 'configuration-only', tables: ['site_settings', 'site_content_versions', 'integration_config', 'owner_policies'] }));
} finally { await database.close(); }
