import test from 'node:test';
import assert from 'node:assert/strict';
import { assessBeds24Observation, Beds24ReadOnlyClient, Beds24ReadOnlyError } from '../src/read-only-client.mjs';

const SECRET_REFRESH = 'refresh-secret-value-long-enough-for-tests';
const SECRET_ACCESS = 'short-access-secret-value-long-enough';
const BASE = 'https://api.beds24.com/v2';

function client(fetchImpl, extra = {}) {
  return new Beds24ReadOnlyClient({
    refreshToken: SECRET_REFRESH,
    propertyId: '12345',
    roomId: '67890',
    fetchImpl,
    ...extra,
  });
}

function response(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

test('refreshes with refreshToken header and uses only GET/token header for read operations', async () => {
  const requests = [];
  const fetchImpl = async (url, options) => {
    requests.push({ url: new URL(url), options });
    if (String(url).endsWith('/authentication/token')) return response({ token: SECRET_ACCESS, expiresIn: 3600 });
    if (new URL(url).pathname.endsWith('/properties')) return response({ success: true, data: [{
      id: 12345, name: 'Synthetic alpine flat', address: 'must not be returned',
      roomTypes: [{ id: 67890, name: 'Duplex', units: [{ id: 7, name: 'Unit A' }] }],
    }], pages: { nextPageExists: false } });
    if (new URL(url).pathname.endsWith('/calendar')) return response({ success: true, data: [{
      propertyId: 12345, roomId: 67890, calendar: [{ from: '2027-01-01', to: '2027-01-31', numAvail: 1, price1: 125, privateField: 'drop' }],
    }], pages: { nextPageExists: false } });
    if (new URL(url).pathname.endsWith('/availability')) return response({ success: true, data: [{
      propertyId: 12345, roomId: 67890, availability: { '2027-01-01': true, '2027-01-02': false }, guest: 'drop',
    }], pages: { nextPageExists: false } });
    if (new URL(url).pathname.endsWith('/offers')) return response({ success: true, data: [{
      propertyId: 12345, roomId: 67890, offers: [{ offerId: 2, offerName: 'Flexible', price: 250, unitsAvailable: 1, guestEmail: 'drop' }],
    }], pages: { nextPageExists: false } });
    throw new Error('unexpected request');
  };
  const api = client(fetchImpl);

  const identity = await api.readPropertyRoomIdentity();
  const calendar = await api.readCalendar({ startDate: '2027-01-01', endDate: '2027-01-31' });
  const availability = await api.readAvailability({ arrival: '2027-01-01', departure: '2027-01-03' });
  const offers = await api.readOffers({ arrival: '2027-01-01', departure: '2027-01-03', numAdults: 2 });

  assert.deepEqual(identity, { property: { id: '12345', name: 'Synthetic alpine flat' }, room: { id: '67890', name: 'Duplex' } });
  assert.equal(calendar.state, 'fresh');
  assert.deepEqual(calendar.data, { propertyId: '12345', roomId: '67890', calendar: [{ from: '2027-01-01', to: '2027-01-31', numAvail: 1, price1: 125 }] });
  assert.equal(availability.state, 'fresh');
  assert.deepEqual(availability.data, { propertyId: '12345', roomId: '67890', availability: { '2027-01-01': true, '2027-01-02': false } });
  assert.equal(offers.state, 'fresh');
  assert.deepEqual(offers.data, { propertyId: '12345', roomId: '67890', offers: [{ offerId: 2, offerName: 'Flexible', price: 250, unitsAvailable: 1 }] });
  assert.ok(Date.parse(calendar.freshness.observedAt));
  assert.equal(calendar.freshness.maxAgeMs, 60000);
  assert.equal(requests.length, 5);
  assert.equal(requests[0].options.method, 'GET');
  assert.equal(requests[0].options.headers.refreshToken, SECRET_REFRESH);
  assert.equal(requests[1].options.headers.token, SECRET_ACCESS);
  assert.ok(requests.every((entry) => entry.options.method === 'GET'));
  assert.equal(requests[1].url.searchParams.get('id'), '12345');
  assert.equal(requests[1].url.searchParams.get('roomId'), '67890');
  assert.equal(requests[2].url.searchParams.get('includePrices'), 'true');
  assert.equal(requests[3].url.searchParams.get('endDate'), '2027-01-02');
  assert.equal(requests[4].url.searchParams.get('numAdults'), '2');
});

test('reads a bounded booking change window and strips guest and financial fields', async () => {
  const requests = [];
  const api = client(async (url, options) => {
    requests.push({ url: new URL(url), options });
    if (String(url).endsWith('/authentication/token')) return response({ token: SECRET_ACCESS, expiresIn: 3600 });
    return response({ success: true, data: [{
      id: 9001, propertyId: 12345, roomId: 67890, arrival: '2027-03-10', departure: '2027-03-12',
      status: 'confirmed', channel: 'airbnb', bookingTime: '2026-11-01T12:00:00Z', modifiedTime: '2026-11-02T12:00:00Z',
      firstName: 'drop', email: 'drop@example.test', price: 900,
    }], pages: { nextPageExists: false } });
  });
  const observation = await api.readBookings({ modifiedFrom: '2026-11-01T00:00:00Z', modifiedTo: '2026-11-03T00:00:00Z', status: ['confirmed', 'cancelled'] });
  assert.equal(observation.state, 'fresh');
  assert.deepEqual(observation.data.records, [{
    id: 9001, propertyId: '12345', roomId: '67890', arrival: '2027-03-10', departure: '2027-03-12',
    status: 'confirmed', channel: 'airbnb', bookingTime: '2026-11-01T12:00:00.000Z', modifiedTime: '2026-11-02T12:00:00.000Z',
  }]);
  const query = requests[1].url.searchParams;
  assert.equal(query.get('includeGuests'), 'false');
  assert.equal(query.get('includeInvoiceItems'), 'false');
  assert.equal(query.get('includeInfoItems'), 'false');
  assert.equal(query.get('includeBookingGroup'), 'false');
  assert.deepEqual(query.getAll('status'), ['confirmed', 'cancelled']);
  assert.equal(JSON.stringify(observation).includes('drop@example.test'), false);
});

test('requires a bounded booking modification window', async () => {
  const api = client(async (url) => String(url).endsWith('/authentication/token')
    ? response({ token: SECRET_ACCESS, expiresIn: 3600 })
    : response({ success: true, data: [], pages: { nextPageExists: false } }));
  await assert.rejects(() => api.readBookings(), (error) => error.code === 'BOOKING_WINDOW_REQUIRED');
  await assert.rejects(() => api.readBookings({ modifiedFrom: '2026-11-01T00:00:00Z', modifiedTo: '2027-01-01T00:00:00Z' }),
    (error) => error.code === 'INVALID_MODIFIED_RANGE');
});

test('paginates by page number without following provider-supplied links', async () => {
  const calls = [];
  const api = client(async (url) => {
    calls.push(new URL(url));
    if (String(url).endsWith('/authentication/token')) return response({ token: SECRET_ACCESS, expiresIn: 3600 });
    return response({ success: true, data: [{ id: 12345, roomTypes: [{ id: 67890 }] }], pages: {
      nextPageExists: new URL(url).searchParams.get('page') === '1',
      nextPageLink: 'https://attacker.invalid/steal?token=leak',
    } });
  });
  await api.readPropertyRoomIdentity();
  assert.equal(calls.length, 3);
  assert.equal(calls[1].searchParams.get('page'), '1');
  assert.equal(calls[2].searchParams.get('page'), '2');
  assert.ok(calls.every((url) => url.origin === new URL(BASE).origin));
});

test('projects only reviewed multilingual listing content and non-financial stay rules', async () => {
  const requests = [];
  const api = client(async (url, options) => {
    requests.push({ url: new URL(url), options });
    if (String(url).endsWith('/authentication/token')) return response({ token: SECRET_ACCESS, expiresIn: 3600 });
    return response({ success: true, data: [{
      id: 12345,
      name: 'Chez Nours',
      propertyType: 'apartment',
      currency: 'EUR',
      address: 'private street address',
      email: 'owner@example.test',
      latitude: 42.88,
      longitude: -0.11,
      checkInStart: '16:00',
      checkInEnd: '20:00',
      checkOutEnd: '10:00',
      texts: [
        { language: 'fr', headline: 'Un séjour chaleureux', propertyDescription: '<p>Appartement en montagne.</p>', houseRules: 'Pas de fête.' },
        { language: 'en', headline: 'A cozy mountain stay', propertyDescription: 'Access code: 1234' },
        { language: 'es', headline: 'Estancia de montaña', directions: 'private directions', guestAccess: 'Door code 5432' },
        { language: 'de', headline: 'must not be projected' },
      ],
      featureCodes: [['wifi', 'kitchen'], ['ski_storage', 'wifi']],
      paymentGateways: { stripe: { type: 'enable' } },
      webhooks: { url: 'https://private.example.test' },
      roomTypes: [{
        id: 67890,
        name: 'Duplex',
        roomType: 'apartment',
        maxPeople: 6,
        maxAdult: 6,
        maxChildren: 4,
        minStay: 2,
        maxStay: 21,
        restrictionStrategy: 'firstNight',
        roomSize: 74,
        rackRate: 999,
        cleaningFee: 120,
        securityDeposit: 500,
        units: [{ id: 1, name: 'Unit A', note: 'private note' }],
        texts: [{ language: 'fr', displayName: 'Duplex', roomDescription: 'Deux niveaux avec vue.', auxiliary: 'internal note' }],
        featureCodes: [['balcony', 'mountain_view']],
        priceRules: [{ id: 1, name: 'hidden rate rule', extraPerson: 400 }],
      }],
    }], pages: { nextPageExists: false } });
  });

  const projection = await api.readPropertyContentProjection();
  assert.equal(projection.state, 'fresh');
  assert.deepEqual(projection.data, {
    projectionType: 'owner-review-only',
    publicationStatus: 'review-required',
    propertyId: '12345',
    roomId: '67890',
    property: {
      name: 'Chez Nours', propertyType: 'apartment', currency: 'EUR',
      checkInStart: '16:00', checkInEnd: '20:00', checkOutEnd: '10:00',
      featureCodes: ['wifi', 'kitchen', 'ski_storage'],
      texts: [
        { language: 'fr', headline: 'Un séjour chaleureux', propertyDescription: 'Appartement en montagne.', houseRules: 'Pas de fête.' },
        { language: 'en', headline: 'A cozy mountain stay' },
        { language: 'es', headline: 'Estancia de montaña' },
      ],
    },
    room: {
      name: 'Duplex', roomType: 'apartment', maxPeople: 6, maxAdult: 6, maxChildren: 4,
      minStay: 2, maxStay: 21, restrictionStrategy: 'firstNight', roomSize: 74,
      featureCodes: ['balcony', 'mountain_view'],
      texts: [{ language: 'fr', displayName: 'Duplex', roomDescription: 'Deux niveaux avec vue.' }],
    },
  });
  assert.deepEqual(Object.keys(requests[0].options.headers), ['accept', 'refreshToken']);
  assert.equal(requests[1].options.method, 'GET');
  assert.deepEqual(requests[1].url.searchParams.getAll('includeLanguages'), ['fr', 'en', 'es']);
  assert.deepEqual(requests[1].url.searchParams.getAll('includeTexts'), ['property', 'roomType']);
  assert.equal(requests[1].url.searchParams.get('includeAllRooms'), 'true');
  assert.equal(requests[1].url.searchParams.has('includePictures'), false);
  assert.equal(requests[1].url.searchParams.has('includeUnitDetails'), false);
  assert.equal(requests[1].url.searchParams.has('includeOffers'), false);
  assert.equal(requests[1].url.searchParams.has('includePriceRules'), false);
  const serialized = JSON.stringify(projection.data);
  for (const denied of ['Access code: 1234', 'Door code 5432', 'private street address', 'owner@example.test', 'private directions', 'private note', 'hidden rate rule', 'rackRate', 'securityDeposit', 'paymentGateways', 'webhooks']) {
    assert.equal(serialized.includes(denied), false, `projection must omit ${denied}`);
  }
});

test('returns unknown envelopes for missing or malformed required provider fields', async () => {
  const token = { token: SECRET_ACCESS, expiresIn: 3600 };
  const unknownFixture = (url) => {
    const path = new URL(url).pathname;
    if (path.endsWith('/authentication/token')) return response(token);
    if (path.endsWith('/calendar')) return response({ success: true, data: [{ propertyId: 12345, roomId: 67890, calendar: [{ from: '2027-01-01', to: '2027-01-01' }] }], pages: { nextPageExists: false } });
    if (path.endsWith('/availability')) return response({ success: true, data: [{ propertyId: 12345, roomId: 67890, availability: { '2027-01-01': true } }], pages: { nextPageExists: false } });
    if (path.endsWith('/offers')) return response({ success: true, data: [{ propertyId: 12345, roomId: 67890, offers: [{ offerId: 1, offerName: 'Bad', price: 'unknown', unitsAvailable: 1 }] }], pages: { nextPageExists: false } });
    if (path.endsWith('/properties')) return response({ success: true, data: [{ id: 12345, name: 'Flat', roomTypes: [{ id: 67890, name: 'Room', texts: [] }] }], pages: { nextPageExists: false } });
    throw new Error('unexpected request');
  };
  const api = client(unknownFixture);
  for (const observation of [
    await api.readCalendar({ startDate: '2027-01-01', endDate: '2027-01-01' }),
    await api.readAvailability({ arrival: '2027-01-01', departure: '2027-01-03' }),
    await api.readOffers({ arrival: '2027-01-01', departure: '2027-01-02' }),
    await api.readPropertyContentProjection(),
  ]) {
    assert.equal(observation.state, 'unknown');
    assert.equal(observation.data, null);
    assert.equal(observation.freshness.state, 'unknown');
    assert.equal(typeof observation.reason, 'string');
  }
});

test('fails closed on partial calendar coverage and missing or malformed daily prices', async () => {
  const cases = [
    ['partial coverage', { from: '2027-01-01', to: '2027-01-30', numAvail: 1, price1: 100 }],
    ['missing price', { from: '2027-01-01', to: '2027-01-31', numAvail: 1 }],
    ['malformed price', { from: '2027-01-01', to: '2027-01-31', numAvail: 1, price1: '120' }],
    ['negative price', { from: '2027-01-01', to: '2027-01-31', numAvail: 1, price1: -1 }],
  ];
  for (const [label, entry] of cases) {
    const api = client(async (url) => String(url).endsWith('/authentication/token')
      ? response({ token: SECRET_ACCESS, expiresIn: 3600 })
      : response({ success: true, data: [{ propertyId: 12345, roomId: 67890, calendar: [entry] }], pages: { nextPageExists: false } }));
    const observation = await api.readCalendar({ startDate: '2027-01-01', endDate: '2027-01-31' });
    assert.equal(observation.state, 'unknown', label);
    assert.equal(observation.data, null, label);
  }
});

test('fails closed when inventory rows match the room but not the configured property', async () => {
  const token = { token: SECRET_ACCESS, expiresIn: 3600 };
  const makeApi = (row) => client(async (url) => String(url).endsWith('/authentication/token')
    ? response(token)
    : response({ success: true, data: [row], pages: { nextPageExists: false } }));
  const calendar = await makeApi({ propertyId: 11111, roomId: 67890, calendar: [
    { from: '2027-01-01', to: '2027-01-01', numAvail: 1, price1: 100 },
  ] }).readCalendar({ startDate: '2027-01-01', endDate: '2027-01-01' });
  const availability = await makeApi({ propertyId: 11111, roomId: 67890,
    availability: { '2027-01-01': true },
  }).readAvailability({ arrival: '2027-01-01', departure: '2027-01-02' });
  const offers = await makeApi({ propertyId: 11111, roomId: 67890,
    offers: [{ offerId: 1, offerName: 'Stay', price: 100, unitsAvailable: 1 }],
  }).readOffers({ arrival: '2027-01-01', departure: '2027-01-02' });
  for (const observation of [calendar, availability, offers]) {
    assert.equal(observation.state, 'unknown');
    assert.equal(observation.data, null);
  }
});

test('fails closed when availability or offers belong to another property', async () => {
  for (const path of ['/inventory/rooms/availability', '/inventory/rooms/offers']) {
    const api = client(async (url) => {
      if (String(url).endsWith('/authentication/token')) return response({ token: SECRET_ACCESS, expiresIn: 3600 });
      const data = path.endsWith('/availability')
        ? [{ propertyId: 99999, roomId: 67890, availability: { '2027-01-01': true } }]
        : [{ propertyId: 99999, roomId: 67890, offers: [] }];
      return response({ success: true, data, pages: { nextPageExists: false } });
    });
    const observation = path.endsWith('/availability')
      ? await api.readAvailability({ arrival: '2027-01-01', departure: '2027-01-02' })
      : await api.readOffers({ arrival: '2027-01-01', departure: '2027-01-02' });
    assert.equal(observation.state, 'unknown');
  }
});

test('distinguishes explicit no-offer from unknown and marks expired observations stale', async () => {
  const api = client(async (url) => {
    if (String(url).endsWith('/authentication/token')) return response({ token: SECRET_ACCESS, expiresIn: 3600 });
    return response({ success: true, data: [{ propertyId: 12345, roomId: 67890, offers: [] }], pages: { nextPageExists: false } });
  });
  const observation = await api.readOffers({ arrival: '2027-01-01', departure: '2027-01-02' });
  assert.equal(observation.state, 'fresh');
  assert.deepEqual(observation.data.offers, []);
  assert.equal(assessBeds24Observation(observation, Date.parse(observation.freshness.staleAt)).state, 'stale');
  assert.equal(assessBeds24Observation(observation, Date.parse(observation.freshness.staleAt) - 1).state, 'fresh');
  assert.equal(assessBeds24Observation({ state: 'unknown', data: null }, Date.now()).state, 'unknown');
  const observedAt = Date.now();
  const unsafeBase = {
    state: 'fresh', data: {}, freshness: {
      state: 'fresh', observedAt: new Date(observedAt).toISOString(),
      staleAt: new Date(observedAt + 60000).toISOString(), maxAgeMs: 60000,
    },
  };
  assert.equal(assessBeds24Observation({ ...unsafeBase, freshness: {
    ...unsafeBase.freshness,
    observedAt: new Date(observedAt + 1000).toISOString(),
    staleAt: new Date(observedAt + 61000).toISOString(),
  } }, observedAt).state, 'unknown');
  assert.equal(assessBeds24Observation({ ...unsafeBase, freshness: {
    ...unsafeBase.freshness,
    maxAgeMs: Number.MAX_SAFE_INTEGER,
  } }, observedAt).state, 'unknown');
});

test('rejects a successful-looking provider response with missing data envelope', async () => {
  const api = client(async (url) => String(url).endsWith('/authentication/token')
    ? response({ token: SECRET_ACCESS, expiresIn: 3600 })
    : response({ success: true }));
  await assert.rejects(api.readCalendar({ startDate: '2027-01-01', endDate: '2027-01-02' }), (error) => error.code === 'BEDS24_API_RESPONSE_INVALID');
});

test('rejects incomplete pagination metadata instead of returning a partial projection', async () => {
  const api = client(async (url) => String(url).endsWith('/authentication/token')
    ? response({ token: SECRET_ACCESS, expiresIn: 3600 })
    : response({ success: true, data: [{ propertyId: 12345, roomId: 67890, offers: [] }] }));
  await assert.rejects(api.readOffers({ arrival: '2027-01-01', departure: '2027-01-02' }), (error) => error.code === 'BEDS24_PAGINATION_INVALID');
});

test('rejects unsafe base URLs before sending credentials', () => {
  assert.throws(() => client(async () => response({}), { baseUrl: 'https://attacker.invalid/v2' }), (error) => error.code === 'INVALID_API_BASE');
  assert.throws(() => client(async () => response({}), { baseUrl: 'http://api.beds24.com/v2' }), (error) => error.code === 'INVALID_API_BASE');
});

test('provider errors are redacted and do not expose credentials or response bodies', async () => {
  const api = client(async (url) => {
    if (String(url).endsWith('/authentication/token')) return response({ token: SECRET_ACCESS, expiresIn: 3600 });
    return response({ success: false, error: `${SECRET_REFRESH} ${SECRET_ACCESS}` }, 403);
  });
  await assert.rejects(api.readPropertyRoomIdentity(), (error) => {
    assert.ok(error instanceof Beds24ReadOnlyError);
    assert.equal(error.code, 'BEDS24_HTTP_ERROR');
    assert.equal(error.status, 403);
    assert.equal(error.message.includes(SECRET_REFRESH), false);
    assert.equal(error.message.includes(SECRET_ACCESS), false);
    return true;
  });
});

test('uses strict bounded request timeouts and rejects malformed ranges/occupancy', async () => {
  const api = client(async (_url, options) => {
    assert.ok(options.signal);
    const error = new Error('timeout');
    error.name = 'TimeoutError';
    throw error;
  }, { timeoutMs: 750 });
  await assert.rejects(api.readPropertyRoomIdentity(), (error) => error.code === 'BEDS24_TIMEOUT');

  const neverCalled = client(async () => { throw new Error('must not call'); });
  await assert.rejects(neverCalled.readOffers({ arrival: '2027-02-02', departure: '2027-02-02' }), (error) => error.code === 'INVALID_DATE_RANGE');
  await assert.rejects(neverCalled.readOffers({ arrival: '2027-02-01', departure: '2027-02-02', numAdults: 0 }), (error) => error.code === 'INVALID_OCCUPANCY');
});

test('rejects date ranges beyond 730 dates before network access', async () => {
  const neverCalled = client(async () => { throw new Error('must not call'); });
  await assert.rejects(neverCalled.readCalendar({ startDate: '2027-01-01', endDate: '2029-01-01' }), (error) => error.code === 'INVALID_DATE_RANGE');
  await assert.rejects(neverCalled.readAvailability({ arrival: '2027-01-01', departure: '2029-01-02' }), (error) => error.code === 'INVALID_DATE_RANGE');
  await assert.rejects(neverCalled.readOffers({ arrival: '2027-01-01', departure: '2029-01-02' }), (error) => error.code === 'INVALID_DATE_RANGE');
});

test('fails closed when pagination exceeds its configured bound', async () => {
  const api = client(async (url) => String(url).endsWith('/authentication/token')
    ? response({ token: SECRET_ACCESS, expiresIn: 3600 })
    : response({ success: true, data: [], pages: { nextPageExists: true } }), { maxPages: 2 });
  await assert.rejects(api.readPropertyRoomIdentity(), (error) => error.code === 'BEDS24_PAGE_LIMIT_EXCEEDED');
});

test('reads a communication-safe booking projection with info codes and no guest PII', async () => {
  const api = client(async (url) => String(url).endsWith('/authentication/token')
    ? response({ token: SECRET_ACCESS, expiresIn: 3600 })
    : response({ success: true, data: [{
      id: 77, propertyId: 12345, roomId: 67890, status: 'confirmed', channel: 'direct',
      arrival: '2027-12-20', departure: '2027-12-23', modifiedTime: '2027-11-01T12:00:00Z',
      invoiceBalance: 0,
      infoItems: [{ id: 5, code: 'CN_PAYMENT_COMPLETE', text: 'secret should not be returned' }, { id: 6, code: 'CN_POLICE_OK' }],
      firstName: 'Should not leak', email: 'guest@example.invalid',
    }], pages: { nextPageExists: false } }));
  const observed = await api.readBookingForCommunication(77);
  assert.equal(observed.state, 'fresh');
  assert.equal(observed.data.invoiceBalance, 0);
  assert.deepEqual(observed.data.bookingInfoCodes, ['CN_PAYMENT_COMPLETE', 'CN_POLICE_OK']);
  assert.equal('email' in observed.data, false);
  assert.equal(JSON.stringify(observed).includes('secret should not be returned'), false);
});
