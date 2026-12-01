import { assessBeds24Observation } from './read-only-client.mjs';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_STAY_DATES = 730;
const SENSITIVE_LABEL = /\b(?:access|door|entry|key\s*box|keybox|lockbox|keypad|pin|password|wifi|wi-fi|code|codes|acces|acceso|entrada|puerta|clave|llave|clef?|boite\s+(?:a|aux)\s+cles|digicode|mot\s+de\s+passe|contrasena|caja\s+de\s+llaves)\b/i;

function unknown(reason) {
  return Object.freeze({ state: 'unknown', reason, data: null });
}

function isDate(value) {
  if (typeof value !== 'string' || !DATE.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function addDate(value, days) {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function stayDates(arrival, departure) {
  if (!isDate(arrival) || !isDate(departure) || arrival >= departure) return null;
  const dates = [];
  for (let date = arrival; date < departure; date = addDate(date, 1)) {
    dates.push(date);
    if (dates.length > MAX_STAY_DATES) return null;
  }
  return dates;
}

function projectedFreshness(observations) {
  const observedAtMs = Math.min(...observations.map((item) => Date.parse(item.freshness.observedAt)));
  const staleAtMs = Math.min(...observations.map((item) => Date.parse(item.freshness.staleAt)));
  const maxAgeMs = Math.min(...observations.map((item) => item.freshness.maxAgeMs));
  return Object.freeze({
    state: 'fresh',
    observedAt: new Date(observedAtMs).toISOString(),
    staleAt: new Date(staleAtMs).toISOString(),
    maxAgeMs,
  });
}

function validContext(observation, kind, arrival, departure) {
  return observation.context?.kind === kind
    && observation.context.arrival === arrival
    && observation.context.departure === departure;
}

function parseAvailability(observation, dates) {
  const availability = observation.data?.availability;
  if (!availability || typeof availability !== 'object' || Array.isArray(availability)) return null;
  const keys = Object.keys(availability);
  if (keys.length !== dates.length || dates.some((date) => typeof availability[date] !== 'boolean')
    || keys.some((date) => !dates.includes(date))) return null;
  return availability;
}

function safeOfferLabel(value) {
  if (typeof value !== 'string') return null;
  const label = value.replace(/<[^>]*>/g, ' ').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  const normalized = label.normalize('NFD').replace(/\p{M}/gu, '');
  if (!label || label.length > 120 || SENSITIVE_LABEL.test(normalized)) return null;
  return label;
}

/**
 * Builds a read-only guest discovery result. It never creates a hold, reservation,
 * checkout session, or payment. The price remains an unitemized provider estimate.
 */
export function buildGuestDiscoveryProjection({ availabilityObservation, offersObservation, contentObservation,
  arrival, departure, numAdults, numChildren = 0, configuredMaxGuests, currency, now = Date.now() } = {}) {
  const dates = stayDates(arrival, departure);
  if (!dates || !Number.isSafeInteger(numAdults) || numAdults < 1 || numAdults > 99
    || !Number.isSafeInteger(numChildren) || numChildren < 0 || numChildren > 99
    || !Number.isSafeInteger(configuredMaxGuests) || configuredMaxGuests < 1 || configuredMaxGuests > 99
    || typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) return unknown('invalid_discovery_request');

  const availabilityFresh = assessBeds24Observation(availabilityObservation, now);
  if (availabilityFresh.state !== 'fresh') return unknown('availability_observation_not_fresh');
  const offersFresh = assessBeds24Observation(offersObservation, now);
  if (offersFresh.state !== 'fresh') return unknown('offer_observation_not_fresh');
  if (!validContext(availabilityFresh, 'availability', arrival, departure)) return unknown('availability_context_mismatch');
  if (!validContext(offersFresh, 'offers', arrival, departure)
    || offersFresh.context.numAdults !== numAdults || offersFresh.context.numChildren !== numChildren) {
    return unknown('offer_context_mismatch');
  }

  const observations = [availabilityFresh, offersFresh];
  let effectiveMaxGuests = configuredMaxGuests;
  if (contentObservation !== undefined) {
    const contentFresh = assessBeds24Observation(contentObservation, now);
    if (contentFresh.state !== 'fresh') return unknown('capacity_observation_not_fresh');
    const providerMaxGuests = contentFresh.data?.room?.maxPeople;
    if (!Number.isSafeInteger(providerMaxGuests) || providerMaxGuests < 1 || providerMaxGuests > 99) {
      return unknown('provider_capacity_missing');
    }
    effectiveMaxGuests = Math.min(configuredMaxGuests, providerMaxGuests);
    observations.push(contentFresh);
  }

  const nightlyAvailability = parseAvailability(availabilityFresh, dates);
  if (!nightlyAvailability) return unknown('availability_projection_incomplete');
  const offers = offersFresh.data?.offers;
  if (!Array.isArray(offers)) return unknown('offer_projection_incomplete');
  const labels = offers.map((offer, index) => safeOfferLabel(offer?.offerName) ?? `Stay option ${index + 1}`);
  if (offers.some((offer) => !Number.isSafeInteger(offer?.offerId) || offer.offerId < 1
    || typeof offer.offerName !== 'string' || !Number.isFinite(offer.price) || offer.price < 0
    || !Number.isSafeInteger(offer.unitsAvailable) || offer.unitsAvailable < 0)) return unknown('offer_fields_invalid');

  const guestCount = numAdults + numChildren;
  const datesAvailable = dates.map((date) => Object.freeze({ date, available: nightlyAvailability[date] }));
  const allDatesAvailable = datesAvailable.every((day) => day.available);
  const withinConfiguredCapacity = guestCount <= effectiveMaxGuests;
  const stayStatus = !withinConfiguredCapacity || !allDatesAvailable ? 'unavailable' : 'available';
  const reason = !withinConfiguredCapacity ? 'configured_capacity_exceeded'
    : !allDatesAvailable ? 'one_or_more_nights_unavailable' : undefined;
  const quoteOptions = [];
  if (stayStatus === 'available') {
    offers.forEach((offer, index) => {
      if (offer.unitsAvailable <= 0) return;
      quoteOptions.push({
        option: quoteOptions.length + 1,
        label: labels[index],
        quote: Object.freeze({
        status: 'indicative',
        total: Object.freeze({ amount: offer.price, currency }),
        basis: 'provider_offer_for_requested_dates_and_occupancy',
        arrival,
        departure,
        nights: dates.length,
        adults: numAdults,
        children: numChildren,
        guestCount,
        itemizedFeesAndTaxes: false,
        }),
      });
    });
  }
  const offerStatus = stayStatus !== 'available' ? 'not_available'
    : quoteOptions.length > 0 ? 'priced' : 'no_offer';

  const data = Object.freeze({
    dates: Object.freeze(datesAvailable),
    stay: Object.freeze({ arrival, departure, nights: dates.length, guestCount, maxGuests: effectiveMaxGuests, status: stayStatus, ...(reason ? { reason } : {}) }),
    offerStatus,
    offers: Object.freeze(quoteOptions.map((option) => Object.freeze(option))),
  });
  return Object.freeze({
    state: 'fresh',
    freshness: projectedFreshness(observations),
    data,
  });
}
