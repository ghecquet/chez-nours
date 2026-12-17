import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from '../src/database.mjs';
import { LocalMailSink } from '../src/mail-sink.mjs';
import { LocalAuthService } from '../src/service.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const seed = JSON.parse(readFileSync(resolve(root, 'fixtures/seed.json'), 'utf8'));

export function fixture(options = {}) {
  const directory = mkdtempSync(resolve(tmpdir(), 'chez-nours-identity-'));
  const databasePath = resolve(directory, 'identity.sqlite');
  const db = openDatabase(databasePath, resolve(root, 'migrations'));
  const clock = { value: 2_000_000_000_000 };
  const sink = new LocalMailSink();
  const pepper = 'test-pepper-never-production';
  const ownerSecret = 'bG9jYWwtdGVzdC1vd25lci1zZWNyZXQ';
  const service = new LocalAuthService({ db, pepper, mailSink: sink, now: () => clock.value, ...options });
  const ids = service.seedFixtures(seed, ownerSecret);
  const context = {
    root, directory, databasePath, db, clock, sink, pepper, ownerSecret, service, ids,
    close() { context.db.close(); rmSync(directory, { recursive: true, force: true }); },
  };
  return context;
}

export function login(context, email = 'camille.chez-nours@example.com') {
  context.service.startOtp(email, '127.0.0.1');
  const code = context.sink.latestFor(email).code;
  return context.service.verifyOtp(email, code, { ipAddress: '127.0.0.1', deviceLabel: 'Test browser' });
}
