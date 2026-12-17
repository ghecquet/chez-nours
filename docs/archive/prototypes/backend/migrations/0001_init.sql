PRAGMA foreign_keys = ON;

CREATE TABLE properties (id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, locale TEXT NOT NULL, timezone TEXT NOT NULL, currency TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'DRAFT', booking_configured INTEGER NOT NULL DEFAULT 0 CHECK(booking_configured IN (0, 1)), content_json TEXT NOT NULL DEFAULT '{}');
CREATE TABLE rate_rules (property_id TEXT PRIMARY KEY REFERENCES properties(id), nightly_amount INTEGER NOT NULL CHECK(nightly_amount >= 0), fee_amount INTEGER NOT NULL DEFAULT 0 CHECK(fee_amount >= 0), minimum_stay INTEGER NOT NULL CHECK(minimum_stay >= 1));
CREATE TABLE quotes (id TEXT PRIMARY KEY, property_id TEXT NOT NULL REFERENCES properties(id), check_in TEXT NOT NULL, check_out TEXT NOT NULL, guests INTEGER NOT NULL, snapshot_json TEXT NOT NULL, expires_at TEXT NOT NULL);
CREATE TABLE holds (id TEXT PRIMARY KEY, property_id TEXT NOT NULL REFERENCES properties(id), quote_id TEXT NOT NULL REFERENCES quotes(id), guest_json TEXT NOT NULL, status TEXT NOT NULL, payment_status TEXT NOT NULL, checkout_id TEXT UNIQUE, reservation_id TEXT, expires_at TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE night_allocations (property_id TEXT NOT NULL REFERENCES properties(id), night TEXT NOT NULL, kind TEXT NOT NULL, owner_id TEXT NOT NULL, expires_at TEXT, PRIMARY KEY(property_id, night));
CREATE TABLE reservations (id TEXT PRIMARY KEY, property_id TEXT NOT NULL REFERENCES properties(id), origin TEXT NOT NULL, check_in TEXT NOT NULL, check_out TEXT NOT NULL, status TEXT NOT NULL, guest_json TEXT, total_amount INTEGER NOT NULL, currency TEXT NOT NULL, external_reference TEXT UNIQUE, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE manual_blocks (id TEXT PRIMARY KEY, property_id TEXT NOT NULL REFERENCES properties(id), check_in TEXT NOT NULL, check_out TEXT NOT NULL, reason TEXT, created_at TEXT NOT NULL);
CREATE TABLE traveler_access_tokens (token_hash TEXT PRIMARY KEY, reservation_id TEXT NOT NULL REFERENCES reservations(id), expires_at TEXT NOT NULL, revoked_at TEXT);
CREATE TABLE processed_webhooks (provider TEXT NOT NULL, event_id TEXT NOT NULL, processed_at TEXT NOT NULL, PRIMARY KEY(provider, event_id));
CREATE TABLE email_outbox (reservation_id TEXT PRIMARY KEY REFERENCES reservations(id), email TEXT NOT NULL, token_ciphertext TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('PENDING', 'SENT')), attempts INTEGER NOT NULL DEFAULT 0, last_error TEXT, created_at TEXT NOT NULL, sent_at TEXT);
CREATE TABLE payment_reconciliations (event_id TEXT PRIMARY KEY, hold_id TEXT NOT NULL REFERENCES holds(id), state TEXT NOT NULL CHECK(state IN ('MANUAL_REVIEW', 'RESOLVED')), reason TEXT NOT NULL, created_at TEXT NOT NULL, resolved_at TEXT);
CREATE TABLE idempotency_keys (key TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, response_json TEXT NOT NULL, status INTEGER NOT NULL, expires_at TEXT NOT NULL);
CREATE TABLE ical_sources (property_id TEXT NOT NULL REFERENCES properties(id), provider TEXT NOT NULL, encrypted_url TEXT NOT NULL, source_hint TEXT NOT NULL, enabled INTEGER NOT NULL, configured_at TEXT NOT NULL, last_success_at TEXT, last_error_code TEXT, imported_event_count INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(property_id, provider));
CREATE TABLE ical_events (property_id TEXT NOT NULL REFERENCES properties(id), provider TEXT NOT NULL, external_uid TEXT NOT NULL, check_in TEXT NOT NULL, check_out TEXT NOT NULL, fingerprint TEXT NOT NULL, last_seen_at TEXT NOT NULL, PRIMARY KEY(property_id, provider, external_uid));
CREATE TABLE sync_runs (id TEXT PRIMARY KEY, property_id TEXT NOT NULL REFERENCES properties(id), state TEXT NOT NULL, requested_at TEXT NOT NULL, completed_at TEXT, sources_json TEXT NOT NULL);
CREATE TABLE audit_events (id TEXT PRIMARY KEY, actor TEXT NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL, occurred_at TEXT NOT NULL, metadata_json TEXT NOT NULL DEFAULT '{}');

CREATE INDEX idx_allocations_owner ON night_allocations(owner_id);
CREATE INDEX idx_reservations_property_dates ON reservations(property_id, check_in, check_out);
