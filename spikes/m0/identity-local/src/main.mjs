import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from './database.mjs';
import { LocalMailSink } from './mail-sink.mjs';
import { LocalAuthService } from './service.mjs';
import { createAuthServer } from './server.mjs';
import { assertLocalRuntime, loadOrCreateSecret } from './runtime.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const runtime = assertLocalRuntime();
const stateDirectory = resolve(root, '.tmp');
const pepper = loadOrCreateSecret(stateDirectory, 'pepper');
const ownerTotpSecret = loadOrCreateSecret(stateDirectory, 'owner-totp-secret', 20);
const sinkKey = loadOrCreateSecret(stateDirectory, 'test-sink-key');
const db = openDatabase(resolve(stateDirectory, 'identity.sqlite'), resolve(root, 'migrations'));
const sink = new LocalMailSink();
const service = new LocalAuthService({ db, pepper, mailSink: sink });
const seed = JSON.parse(readFileSync(resolve(root, 'fixtures/seed.json'), 'utf8'));
service.seedFixtures(seed, ownerTotpSecret);
const origin = `http://${runtime.host}:${runtime.port}`;
const server = createAuthServer({ service, mailSink: sink, expectedOrigin: origin, sinkKey, enableTestSink: true });

server.listen(runtime.port, runtime.host, () => {
  console.log(`identity-local listening on ${origin} (disposable evidence; loopback only)`);
});

function close() {
  server.close(() => { db.close(); process.exit(0); });
}
process.once('SIGINT', close);
process.once('SIGTERM', close);
