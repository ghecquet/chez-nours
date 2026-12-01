import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGuestDiscoveryProjection } from '../src/guest-discovery-projection.mjs';

const ARRIVAL = '2027-02-10';
const DEPARTURE = '2027-02-12';

function freshEnvelope(data, context, now = Date.now()) {
  const observedAtMs = now - 1000;
  return {
    state: 'fresh',
    freshness: {
      state: 'fresh',
      observedAt: new Date(observedAtMs).toISOString(),
      staleAt: new Date(observedAtMs + 60000).toISOString(),
      maxAgeMs: 60000,
    },
    context,
    data,
  };
}

function inputs(overrides = {}) {
  const now = Date.now();
  return {
    availabilityObservation: freshEnvelope({ availability: { [ARRIVAL]: true, '2027-02-11': true } }, {
      kind: 'availability', arrival: ARRIVAL, departure: DEPARTURE,
    }, now),
    offersObservation: freshEnvelope({ offers: [
      { offerId: 7, offerName: 'Flexible stay', price: 240, unitsAvailable: 1 },
      { offerId: 8, offerName: '', price: 220, unitsAvailable: 1 },
      { offerId: 9, offerName: 'Code de la porte', price: 210, unitsAvailable: 1 },
      { offerId: 10, offerName: 'Clave de acceso', price: 200, unitsAvailable: 1 },
    ] }, { kind: 'offers', arrival: ARRIVAL, departure: DEPARTURE, numAdults: 2, numChildren: 1 }, now),
    arrival: ARRIVAL,
    departure: DEPARTURE,
    numAdults: 2,
    numChildren: 1,
    configuredMaxGuests: 6,
    currency: 'EUR',
    now,
    ...overrides,
  };
}

test('projects fresh daily availability and explainable provider offer prices without provider IDs', () => {
  const result = buildGuestDiscoveryProjection(inputs());
  assert.equal(result.state, 'fresh');
  assert.equal(result.data.stay.status, 'available');
  assert.equal(result.data.stay.guestCount, 3);
  assert.deepEqual(result.data.dates, [
    { date: ARRIVAL, available: true },
    { date: '2027-02-11', available: true },
  ]);
  assert.equal(result.data.offerStatus, 'priced');
  assert.deepEqual(result.data.offers.map((entry) => entry.label), [
    'Flexible stay', 'Stay option 2', 'Stay option 3', 'Stay option 4',
  ]);
  assert.deepEqual(result.data.offers.map((entry) => entry.quote.total), [
    { amount: 240, currency: 'EUR' }, { amount: 220, currency: 'EUR' },
    { amount: 210, currency: 'EUR' }, { amount: 200, currency: 'EUR' },
  ]);
  assert.deepEqual(result.data.offers[0].quote, {
    status: 'indicative',
    total: { amount: 240, currency: 'EUR' },
    basis: 'provider_offer_for_requested_dates_and_occupancy',
    arrival: ARRIVAL,
    departure: DEPARTURE,
    nights: 2,
    adults: 2,
    children: 1,
    guestCount: 3,
    itemizedFeesAndTaxes: false,
  });
  assert.equal(JSON.stringify(result).includes('offerId'), false);
  assert.equal(JSON.stringify(result).includes('beds24'), false);
});

test('does not project stale or unknown availability or offer observations', () => {
  const base = inputs();
  const staleAvailability = {
    ...base.availabilityObservation,
    freshness: {
      ...base.availabilityObservation.freshness,
      observedAt: new Date(base.now - 120000).toISOString(),
      staleAt: new Date(base.now - 60000).toISOString(),
    },
  };
  assert.equal(buildGuestDiscoveryProjection({ ...base, availabilityObservation: staleAvailability }).state, 'unknown');
  assert.equal(buildGuestDiscoveryProjection({ ...base, offersObservation: { state: 'unknown', data: null } }).state, 'unknown');
});

test('requires observation query context to match the exact stay and occupancy', () => {
  const base = inputs();
  const wrongDates = freshEnvelope({ offers: [] }, {
    kind: 'offers', arrival: ARRIVAL, departure: '2027-02-13', numAdults: 2, numChildren: 1,
  }, base.now);
  assert.equal(buildGuestDiscoveryProjection({ ...base, offersObservation: wrongDates }).state, 'unknown');
  const wrongOccupancy = freshEnvelope({ offers: [] }, {
    kind: 'offers', arrival: ARRIVAL, departure: DEPARTURE, numAdults: 2, numChildren: 0,
  }, base.now);
  assert.equal(buildGuestDiscoveryProjection({ ...base, offersObservation: wrongOccupancy }).state, 'unknown');
});

test('enforces configured guest capacity and unavailable nights before exposing offers', () => {
  const base = inputs();
  const overCapacity = buildGuestDiscoveryProjection({ ...base, numAdults: 6, numChildren: 1,
    offersObservation: freshEnvelope({ offers: [{ offerId: 7, offerName: 'Stay', price: 200, unitsAvailable: 1 }] }, {
      kind: 'offers', arrival: ARRIVAL, departure: DEPARTURE, numAdults: 6, numChildren: 1,
    }, base.now) });
  assert.equal(overCapacity.data.stay.status, 'unavailable');
  assert.equal(overCapacity.data.stay.reason, 'configured_capacity_exceeded');
  assert.deepEqual(overCapacity.data.offers, []);

  const unavailableObservation = freshEnvelope({ availability: { [ARRIVAL]: true, '2027-02-11': false } }, {
    kind: 'availability', arrival: ARRIVAL, departure: DEPARTURE,
  }, base.now);
  const unavailable = buildGuestDiscoveryProjection({ ...base, availabilityObservation: unavailableObservation });
  assert.equal(unavailable.data.stay.status, 'unavailable');
  assert.equal(unavailable.data.stay.reason, 'one_or_more_nights_unavailable');
  assert.deepEqual(unavailable.data.offers, []);
});

test('reconciles provider room capacity when content is supplied', () => {
  const base = inputs({ contentObservation: freshEnvelope({ room: { maxPeople: 4 } }, { kind: 'property-content' }) });
  const result = buildGuestDiscoveryProjection(base);
  assert.equal(result.data.stay.maxGuests, 4);
  const overProviderCapacity = buildGuestDiscoveryProjection({ ...base, numAdults: 5, numChildren: 0,
    offersObservation: freshEnvelope({ offers: [{ offerId: 7, offerName: 'Stay', price: 200, unitsAvailable: 1 }] }, {
      kind: 'offers', arrival: ARRIVAL, departure: DEPARTURE, numAdults: 5, numChildren: 0,
    }, base.now) });
  assert.equal(overProviderCapacity.data.stay.status, 'unavailable');
  assert.equal(overProviderCapacity.data.stay.reason, 'configured_capacity_exceeded');
  const missingContent = buildGuestDiscoveryProjection({ ...inputs({ contentObservation: freshEnvelope({ room: {} }, { kind: 'property-content' }) }) });
  assert.equal(missingContent.state, 'unknown');
});

test('uses the lower fresh provider room capacity when it is available', () => {
  const base = inputs();
  const providerCapacity = freshEnvelope({ room: { maxPeople: 2 } }, undefined, base.now);
  const result = buildGuestDiscoveryProjection({ ...base, contentObservation: providerCapacity });
  assert.equal(result.data.stay.status, 'unavailable');
  assert.equal(result.data.stay.maxGuests, 2);
  assert.equal(result.data.stay.reason, 'configured_capacity_exceeded');
  assert.deepEqual(result.data.offers, []);
  assert.equal(buildGuestDiscoveryProjection({ ...base, contentObservation: { state: 'unknown', data: null } }).state, 'unknown');
});

test('fails closed on incomplete availability, invalid request, or absent offers', () => {
  const base = inputs();
  const incomplete = freshEnvelope({ availability: { [ARRIVAL]: true } }, {
    kind: 'availability', arrival: ARRIVAL, departure: DEPARTURE,
  }, base.now);
  assert.equal(buildGuestDiscoveryProjection({ ...base, availabilityObservation: incomplete }).state, 'unknown');
  assert.equal(buildGuestDiscoveryProjection({ ...base, configuredMaxGuests: 0 }).state, 'unknown');

  const noOffers = freshEnvelope({ offers: [] }, {
    kind: 'offers', arrival: ARRIVAL, departure: DEPARTURE, numAdults: 2, numChildren: 1,
  }, base.now);
  const result = buildGuestDiscoveryProjection({ ...base, offersObservation: noOffers });
  assert.equal(result.state, 'fresh');
  assert.equal(result.data.stay.status, 'available');
  assert.equal(result.data.offerStatus, 'no_offer');
  assert.deepEqual(result.data.offers, []);
});

test('replaces multilingual access-like offer labels with safe fallback labels', () => {
  for (const [index, label] of ['Code d’accès immeuble', 'Código de entrada', 'Wifi / contraseña'].entries()) {
    const base = inputs({ offersObservation: freshEnvelope({ offers: [{ offerId: 20 + index, offerName: label, price: 100, unitsAvailable: 1 }] }, {
      kind: 'offers', arrival: ARRIVAL, departure: DEPARTURE, numAdults: 2, numChildren: 1,
    }) });
    const result = buildGuestDiscoveryProjection(base);
    assert.equal(result.state, 'fresh');
    assert.equal(result.data.offers[0].label, 'Stay option 1');
  }
});
