import test from 'node:test';
import assert from 'node:assert/strict';
import { Beds24WriteClient, Beds24WriteError } from '../src/write-client.mjs';

const REFRESH = 'refresh-secret-value-long-enough-for-tests';
const ACCESS = 'access-secret-value-long-enough-for-tests';

function response(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

function client(fetchImpl, extra = {}) {
  return new Beds24WriteClient({ refreshToken: REFRESH, propertyId: '365750', roomId: '753106', fetchImpl, allowWrites: true, ...extra });
}

test('cannot be constructed without explicit write opt-in', () => {
  assert.throws(() => new Beds24WriteClient({ refreshToken: REFRESH, propertyId: '1', roomId: '2' }), (error) => error.code === 'WRITE_DISABLED');
});

test('creates a scoped booking using a stable api reference and never sends refresh token on write', async () => {
  const requests = [];
  const api = client(async (url, options) => {
    requests.push({ url: new URL(url), options });
    if (String(url).endsWith('/authentication/token')) return response({ token: ACCESS, expiresIn: 3600 });
    return response({ success: true, data: [{ id: 991122, new: true }] }, 201);
  });
  const result = await api.createBooking({
    arrival: '2027-06-10', departure: '2027-06-13', numAdults: 4, numChildren: 1,
    firstName: 'Camille', lastName: 'Nours', email: 'camille@example.test', country: 'FRA',
    commandId: 'hold-abc-123',
  });
  assert.equal(result.state, 'provider_acknowledged');
  assert.equal(requests.length, 2);
  assert.equal(requests[1].options.method, 'POST');
  assert.equal(requests[1].options.headers.token, ACCESS);
  assert.equal(requests[1].options.headers.refreshToken, undefined);
  const payload = JSON.parse(requests[1].options.body);
  assert.deepEqual(payload, [{
    propertyId: 365750, roomId: 753106, status: 'confirmed', arrival: '2027-06-10', departure: '2027-06-13', allowWebhooks: true,
    numAdult: 4, numChild: 1, firstName: 'Camille', lastName: 'Nours', email: 'camille@example.test', country: 'FRA',
    reference: 'chez-nours:hold-abc-123',
    apiReference: 'chez-nours:hold-abc-123',
  }]);
});

test('cancels by provider id and validates booking inputs', async () => {
  let body;
  const api = client(async (url, options) => {
    if (String(url).endsWith('/authentication/token')) return response({ token: ACCESS, expiresIn: 3600 });
    body = JSON.parse(options.body);
    return response({ success: true, data: [{ id: 991122, modified: true }] }, 201);
  });
  const result = await api.cancelBooking({ bookingId: '991122', commandId: 'cancel-1' });
  assert.equal(result.bookingId, '991122');
  assert.deepEqual(body, [{ id: 991122, status: 'cancelled', comment: 'Cancelled by Chez Nours reconciliation [cancel-1]' }]);
  await assert.rejects(() => api.createBooking({ arrival: '2027-06-10', departure: '2027-06-11', numAdults: 1, firstName: 'A', lastName: 'B', email: 'bad', country: 'FRA', commandId: 'x' }), (error) => error.code === 'INVALID_EMAIL');
});

test('reads back a booking by the integration reference, including legacy double-prefix records', async () => {
  const api = client(async (url) => {
    if (String(url).endsWith('/authentication/token')) return response({ token: ACCESS, expiresIn: 3600 });
    const requestUrl = new URL(url);
    assert.equal(requestUrl.searchParams.get('propertyId'), '365750');
    assert.equal(requestUrl.searchParams.get('roomId'), '753106');
    return response({ success: true, data: [{ id: 991122, propertyId: 365750, roomId: 753106, status: 'confirmed', reference: 'chez-nours:chez-nours:hold-abc-123', arrival: '2027-06-10', departure: '2027-06-13' }] });
  });
  const result = await api.findBookingByReference('hold-abc-123');
  assert.deepEqual(result, { state: 'found', commandId: 'hold-abc-123', bookingId: '991122', roomId: '753106', arrival: '2027-06-10', departure: '2027-06-13', status: 'confirmed', reference: 'chez-nours:chez-nours:hold-abc-123' });
});

test('applies a namespaced info-code plan without changing unrelated booking info', async () => {
  const requests = [];
  const api = client(async (url, options) => {
    requests.push({ url: new URL(url), options });
    if (String(url).endsWith('/authentication/token')) return response({ token: ACCESS, expiresIn: 3600 });
    return response({ success: true, data: [{ id: 42, modified: true }] }, 201);
  });
  const result = await api.applyInfoCodePlan({
    bookingId: 42,
    currentInfoItems: [{ id: 9, code: 'GUEST_REQUEST', text: 'Keep me' }, { id: 10, code: 'CN_ACCESS_REVOKED' }],
    addCodes: ['CN_ACCESS_RELEASED'],
    removeCodes: ['CN_ACCESS_REVOKED'],
    commandId: 'communication-42',
  });
  assert.equal(result.state, 'provider_acknowledged');
  const payload = JSON.parse(requests.at(-1).options.body);
  assert.deepEqual(payload, [{ id: 42, infoItems: [
    { id: 9, code: 'GUEST_REQUEST' },
    { code: 'CN_ACCESS_RELEASED' },
    { id: 10 },
  ] }]);
});

