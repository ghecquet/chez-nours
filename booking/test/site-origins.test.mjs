import assert from 'node:assert/strict';
import { request } from 'node:http';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createBookingServer } from '../server/app.mjs';
import { namedSite, webhookSiteOrigin } from '../server/site-origins.mjs';

test('named tunnel and callback origins distinguish staging, guest and owner hosts', () => {
  assert.deepEqual(namedSite('https://staging.chez-nours.com'), {
    origin: 'https://staging.chez-nours.com',
    ownerOrigin: 'https://owner-staging.chez-nours.com',
  });
  assert.deepEqual(namedSite('https://chez-nours.com/'), {
    origin: 'https://chez-nours.com',
    ownerOrigin: 'https://owner.chez-nours.com',
  });
  for (const invalid of ['http://chez-nours.com', 'https://owner.chez-nours.com', 'https://chez-nours.com.evil.invalid', 'https://chez-nours.com/#test']) {
    assert.equal(namedSite(invalid), null);
    assert.throws(() => webhookSiteOrigin(invalid));
  }
  assert.equal(webhookSiteOrigin(), 'https://staging.chez-nours.com');
  assert.equal(webhookSiteOrigin('https://chez-nours.com/'), 'https://chez-nours.com');
});

test('canonical origin keeps the guest, owner and test surfaces separate', async (t) => {
  const site = namedSite('https://chez-nours.com');
  const server = createBookingServer({
    bookingDemoService: { maxGuests: 6 },
    demoMailKey: 'fixture-key',
    expectedOrigin: site.origin,
    publicOwnerOrigin: site.ownerOrigin,
    publicDirectory: fileURLToPath(new URL('../public/', import.meta.url)),
    demoEnabled: false,
    smoobuPricing: { async readNights() { return []; }, async readMaxGuests() { return 4; } },
  });
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));

  function get(host, path, headers) {
    return new Promise((resolve, reject) => {
      request({ host: '127.0.0.1', port: server.address().port, path, headers: { Host: host, ...headers } }, res => {
        const chunks = [];
        res.on('data', chunk => chunks.push(chunk));
        res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
        res.on('error', reject);
      }).on('error', reject).end();
    });
  }

  const guest = await get('chez-nours.com', '/?local-demo=1');
  assert.equal(guest.status, 200);
  assert.match(guest.body, /data-pricing-source="smoobu"/);
  assert.doesNotMatch(guest.body, /data-owner-host|window\.__CN_LOCAL_DEMO__/);
  const owner = await get('owner.chez-nours.com', '/?local-demo=1');
  assert.equal(owner.status, 200);
  assert.match(owner.body, /data-owner-host="true"/);
  assert.doesNotMatch(owner.body, /data-pricing-source|window\.__CN_LOCAL_DEMO__/);
  assert.equal((await get('staging.chez-nours.com', '/')).status, 403);
  assert.equal((await get('chez-nours.com', '/__test/mail/latest', { 'X-Demo-Mail-Key': 'fixture-key' })).status, 404);
  assert.equal((await get('owner.chez-nours.com', '/api/v1/availability')).status, 404);
});
