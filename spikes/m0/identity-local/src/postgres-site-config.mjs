import { createHash } from 'node:crypto';

function hash(value) { return createHash('sha256').update(value).digest('hex'); }

export class PostgresSiteConfigRepository {
  constructor({ database } = {}) {
    if (!database || typeof database.query !== 'function' || typeof database.transaction !== 'function') throw new TypeError('database is required');
    this.database = database;
  }

  async getSetting(key) {
    const row = (await this.database.query('SELECT setting_value FROM site_settings WHERE setting_key = $1', [key])).rows[0];
    return row?.setting_value ?? null;
  }

  async setSetting(key, value) {
    await this.database.query(
      `INSERT INTO site_settings(setting_key, setting_value, updated_at) VALUES ($1, $2::jsonb, clock_timestamp())
       ON CONFLICT (setting_key) DO UPDATE SET setting_value = EXCLUDED.setting_value, updated_at = clock_timestamp()`,
      [key, JSON.stringify(value)],
    );
    return value;
  }

  async publishContent({ contentId, locale, title, body, version }) {
    if (!['fr', 'en', 'es'].includes(locale)) throw new Error('UNSUPPORTED_LOCALE');
    if (!Number.isSafeInteger(version) || version < 1) throw new Error('INVALID_CONTENT_VERSION');
    const contentSha256 = hash(`${title}\n${body}`);
    return this.database.transaction(async (tx) => {
      await tx.query("UPDATE site_content_versions SET status = 'RETIRED' WHERE content_id = $1 AND locale = $2 AND status = 'PUBLISHED'", [contentId, locale]);
      const row = (await tx.query(
        `INSERT INTO site_content_versions(content_id, version, locale, title, body, status, content_sha256, published_at)
         VALUES ($1, $2, $3, $4, $5, 'PUBLISHED', $6, clock_timestamp()) RETURNING *`,
        [contentId, version, locale, title, body, contentSha256],
      )).rows[0];
      return row;
    });
  }

  async getPublishedContent(contentId, locale) {
    return (await this.database.query(
      "SELECT * FROM site_content_versions WHERE content_id = $1 AND locale = $2 AND status = 'PUBLISHED' ORDER BY version DESC LIMIT 1",
      [contentId, locale],
    )).rows[0] ?? null;
  }

  async setIntegrationReference(name, { enabled = false, publicConfig = {}, secretReference = null } = {}) {
    await this.database.query(
      `INSERT INTO integration_config(integration_name, enabled, public_config, secret_reference, updated_at)
       VALUES ($1, $2, $3::jsonb, $4, clock_timestamp())
       ON CONFLICT (integration_name) DO UPDATE SET enabled = EXCLUDED.enabled, public_config = EXCLUDED.public_config, secret_reference = EXCLUDED.secret_reference, updated_at = clock_timestamp()`,
      [name, enabled, JSON.stringify(publicConfig), secretReference],
    );
    return this.getIntegrationReference(name);
  }

  async getIntegrationReference(name) {
    return (await this.database.query('SELECT integration_name, enabled, public_config, secret_reference FROM integration_config WHERE integration_name = $1', [name])).rows[0] ?? null;
  }
}
