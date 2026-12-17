import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createBookingServer } from '../server/app.mjs';
import { createSmoobuReadOnlyPricing } from '../services/smoobu/src/read-only-pricing.mjs';
import { calculateCauteretsTouristTax } from '../services/smoobu/src/cauterets-tourist-tax.mjs';

test('Smoobu provides signed calendar reads and non-payable quotes with a separate synthetic mode', async t => {
  const calls = [];
  let quoteMode = 'priced';
  let maxOccupancy = 4;
  let now = 0;
  const smoobuPricing = createSmoobuReadOnlyPricing({
    key: 'demo-key', secret: 'demo-secret', now: () => now,
    async fetchImpl(url, options) {
      const bodyHash = createHash('sha256').update(options.body ?? '').digest('hex');
      const canonical = [options.method, url.pathname, url.search.slice(1), options.headers['X-Timestamp'],
        options.headers['X-Nonce'], bodyHash, 'demo-key'].join('\n');
      assert.equal(options.headers['X-Signature'], createHmac('sha256', 'demo-secret').update(canonical).digest('base64'));
      assert.equal(url.origin, 'https://login.smoobu.com');
      calls.push(url.pathname);
      if (url.pathname === '/api/me') return Response.json({ id: 8 });
      if (url.pathname === '/api/apartments') {
        return Response.json({ apartments: [{ id: 11, name: 'Chez Nours' }, { id: 12, name: 'Other' }] });
      }
      if (url.pathname === '/api/apartments/11') return Response.json({ currency: 'EUR', rooms: { maxOccupancy } });
      if (url.pathname === '/api/rates') {
        assert.equal(options.method, 'GET');
        assert.equal(url.search, '?apartments%5B%5D=11&end_date=2031-02-02&start_date=2031-02-01');
        return Response.json({ data: { 11: {
          '2031-02-01': { available: 1, price: 109.50 },
          '2031-02-02': { available: 1, price: null },
        } } });
      }
      assert.equal(url.pathname, '/booking/checkApartmentAvailability');
      assert.equal(options.method, 'POST');
      assert.deepEqual(JSON.parse(options.body), {
        arrivalDate: '2031-02-01', departureDate: '2031-02-03', guests: 3, apartments: [11], customerId: 8,
      });
      if (quoteMode === 'failure') return new Response(null, { status: 429 });
      if (quoteMode === 'minimum') return Response.json({ availableApartments: [],
        errorMessages: { 11: { errorCode: 401, minimumLengthOfStay: 3 } } });
      if (quoteMode === 'guests') return Response.json({ availableApartments: [],
        errorMessages: { 11: { errorCode: 400, numberOfGuest: 1 } } });
      return Response.json({ availableApartments: [11],
        ...(quoteMode === 'priced' ? { prices: { 11: { price: 220.25, currency: '€' } } } : {}) });
    },
  });
  let origin;
  const server = createBookingServer({
    bookingDemoService: { maxGuests: 6, unavailableNights: () => [] },
    expectedOrigin: () => origin, smoobuPricing, demoMailKey: 'fixture-key',
    publicDirectory: fileURLToPath(new URL('../public/', import.meta.url)),
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  t.after(() => new Promise(resolve => server.close(resolve)));
  origin = 'http://127.0.0.1:' + server.address().port;

  const calendar = await (await fetch(origin + '/api/v1/availability?view=month&from=2031-02-01&to=2031-02-03')).json();
  assert.equal(calendar.environment, 'SMOOBU_READ_ONLY');
  assert.equal(calendar.nights[0].priceMinor, 10950);
  assert.equal(calendar.nights[1].priceMinor, undefined);
  assert.match(await (await fetch(origin + '/')).text(), /data-max-guests="4"/);

  async function quote(extraHeaders = {}, guestCount = 3) {
    return (await fetch(origin + '/api/v1/quotes', {
      method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', ...extraHeaders },
      body: JSON.stringify({ checkIn: '2031-02-01', checkOut: '2031-02-03', guestCount }),
    })).json();
  }
  const estimate = await quote();
  assert.equal(estimate.totalMinor, 22025);
  assert.equal(estimate.validForPayment, false);
  assert.equal(estimate.bookable, false);
  quoteMode = 'missing';
  assert.equal((await quote()).warningCode, 'PROVIDER_PRICE_NOT_CONFIGURED');
  quoteMode = 'failure';
  const failed = await quote();
  assert.equal(failed.totalMinor, null);
  assert.equal(failed.warningCode, 'PROVIDER_OBSERVATION_UNKNOWN');
  quoteMode = 'minimum';
  const minimum = await quote();
  assert.equal(minimum.warningCode, 'PROVIDER_MINIMUM_STAY');
  assert.equal(minimum.minimumNights, 3);
  quoteMode = 'guests';
  const capacity = await quote();
  assert.equal(capacity.warningCode, 'PROVIDER_GUEST_LIMIT');
  assert.equal(capacity.maxGuests, 1);
  assert.equal((await quote({}, 5)).code, 'GUEST_COUNT_EXCEEDS_CAPACITY');

  const providerCalls = calls.length;
  assert.equal((await quote({ 'X-Demo-Mail-Key': 'fixture-key' })).environment, 'SYNTHETIC_REVIEW_FIXTURE');
  const fixture = await (await fetch(origin + '/api/v1/availability?from=2031-02-01&to=2031-02-03',
    { headers: { 'X-Demo-Mail-Key': 'fixture-key' } })).json();
  assert.equal(fixture.environment, 'SYNTHETIC_REVIEW_FIXTURE');
  assert.equal(calls.length, providerCalls);

  maxOccupancy = 5;
  now += 60_001;
  assert.match(await (await fetch(origin + '/')).text(), /data-max-guests="5"/);
  maxOccupancy = null;
  now += 60_001;
  assert.match(await (await fetch(origin + '/')).text(), /data-max-guests=""/);
  assert.equal((await quote()).code, 'SMOOBU_CAPACITY_UNAVAILABLE');
  assert.match(await (await fetch(origin + '/?local-demo=1')).text(), /data-max-guests="6"/);
});

test('Smoobu separates the deposit and reports cleaning included in the stay', async () => {
  const addon = { id: 42, amount: 300, optional: false, usePercentage: false,
    calculationType: 0, maxQuantity: 1, tax: 0, whereVisible: 1 };
  let inclusivePrice = 736;
  const cleaning = { type: 'cleaningFee', amount: 60, currencyCode: 'EUR' };
  const pricing = createSmoobuReadOnlyPricing({
    key: 'demo-key', secret: 'demo-secret', depositAddonId: 42, touristTaxEnabled: true,
    async fetchImpl(url) {
      switch (url.pathname) {
        case '/api/me': return Response.json({ id: 8 });
        case '/api/apartments': return Response.json({ apartments: [{ id: 11, name: 'Chez Nours' }] });
        case '/api/apartments/11': return Response.json({ currency: 'EUR', rooms: { maxOccupancy: 6 } });
        case '/api/addons/11': return Response.json({ addons: [addon] });
        case '/booking/checkApartmentAvailability': return Response.json({
          availableApartments: [11], prices: { 11: { price: inclusivePrice, currency: 'EUR', priceElements: [
            { type: 'basePrice', currencyCode: 'EUR', amount: inclusivePrice - addon.amount - cleaning.amount },
            cleaning,
            { type: 'addon', currencyCode: 'EUR', amount: addon.amount, additionalInfo: { id: 42 } },
          ] } },
        });
        default: assert.fail('Unexpected provider request: ' + url.pathname);
      }
    },
  });
  const quote = () => pricing.readQuote({ checkIn: '2031-02-01', checkOut: '2031-02-03', guestCount: 2 });
  assert.deepEqual(await quote(), { available: true, totalMinor: 43_600, depositMinor: 30_000, cleaningFeeMinor: 6_000 });
  const taxableQuote = await pricing.readQuote({ checkIn: '2027-02-01', checkOut: '2027-02-03', guestCount: 4, adults: 2 });
  assert.deepEqual(taxableQuote, {
    available: true, totalMinor: 44_956, depositMinor: 30_000, cleaningFeeMinor: 6_000, touristTaxMinor: 1_356,
  });
  cleaning.amount = 75.50;
  inclusivePrice = 751.50;
  assert.deepEqual(await quote(), { available: true, totalMinor: 45_150, depositMinor: 30_000, cleaningFeeMinor: 7_550 });
  cleaning.amount = 0;
  addon.amount = 0;
  inclusivePrice = 436;
  assert.deepEqual(await quote(), { available: true, totalMinor: 43_600, depositMinor: 0 });
  cleaning.amount = 500;
  assert.deepEqual(await quote(), { available: true, totalMinor: 43_600, depositMinor: 0 });
  addon.optional = true;
  await assert.rejects(quote, /SMOOBU_DEPOSIT_ADDON_INVALID/);
  addon.optional = false;
  addon.amount = 436;
  await assert.rejects(quote, /SMOOBU_DEPOSIT_QUOTE_INVALID/);
});

test('Cauterets tourist tax reproduces the municipal rounding, occupancy and cap examples', () => {
  const travelerTax = { checkIn: '2026-12-27', checkOut: '2027-01-03', accommodationMinor: 37_800, guestCount: 4, adults: 3 };
  assert.equal(calculateCauteretsTouristTax(travelerTax), 2_058);
  assert.equal(calculateCauteretsTouristTax({ ...travelerTax, checkOut: '2026-12-28', accommodationMinor: 40_000, adults: 2 }), 1_048);
  assert.throws(() => calculateCauteretsTouristTax({ ...travelerTax, checkOut: '2028-01-02' }), /TOURIST_TAX_UNAVAILABLE/);
});
