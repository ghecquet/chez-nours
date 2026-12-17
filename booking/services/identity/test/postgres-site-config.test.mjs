import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openPostgresDatabase } from '../src/postgres-database.mjs';
import { PostgresSiteConfigRepository } from '../src/postgres-site-config.mjs';

const connectionString = process.env.DATABASE_URL;
const migrationsDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '../migrations-postgres');

test('postgres site configuration repository stores only configuration facts', { skip: !connectionString }, async () => {
  const database = await openPostgresDatabase({ connectionString, migrationsDirectory });
  try {
    await database.migrate();
    await database.query('TRUNCATE site_content_versions, site_settings, integration_config, owner_policies');
    const config = new PostgresSiteConfigRepository({ database });
    await config.setSetting('capacity', { guests: 6 });
    assert.deepEqual(await config.getSetting('capacity'), { guests: 6 });
    const published = await config.publishContent({ contentId: 'welcome', locale: 'fr', title: 'Bienvenue', body: 'À bientôt', version: 1 });
    assert.equal(published.status, 'PUBLISHED');
    assert.equal((await config.getPublishedContent('welcome', 'fr')).content_sha256.length, 64);
    const integration = await config.setIntegrationReference('BEDS24', { enabled: true, publicConfig: { propertyId: '900001', roomId: '900002' }, secretReference: 'staging/beds24' });
    assert.equal(integration.secret_reference, 'staging/beds24');
  } finally { await database.close(); }
});
