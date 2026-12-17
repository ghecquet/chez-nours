const DEFAULT_BASE_URL = 'https://api.beds24.com/v2';
const ALLOWED_BASES = new Set([
  'https://api.beds24.com/v2',
  'https://beds24.com/api/v2',
]);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?Z$/;
const BOOKING_STATES = new Set(['confirmed', 'request', 'new', 'cancelled', 'black', 'inquiry']);
const CALENDAR_FIELDS = new Set([
  'from', 'to', 'numAvail',
  ...Array.from({ length: 16 }, (_, index) => `price${index + 1}`),
]);
const PROPERTY_TEXT_FIELDS = [
  'headline', 'propertyDescription', 'propertyDescription1', 'propertyDescription2',
  'houseRules', 'generalPolicy', 'cancellationPolicy', 'locationDescription',
];
const ROOM_TEXT_FIELDS = [
  'displayName', 'accommodationType', 'roomDescription', 'contentHeadline', 'contentDescription', 'marketing',
];
const SENSITIVE_TEXT = /\b(?:access|door|entry|key\s*box|keybox|lockbox|keypad|pin|password|wifi|wi-fi|code|porte|acces|acceso|entree|entrada|clef?|boite\s+(?:a|aux)\s+cles|digicode|mot\s+de\s+passe|codigo|puerta|clave|llave|caja\s+de\s+llaves|contrasena)\b/i;
const TEXT_LIMIT = 4000;
const OBSERVATION_MAX_AGE_MS = 60_000;
const MAX_BOOKING_WINDOW_MS = 31 * 86400000;

export class Beds24ReadOnlyError extends Error {
  constructor(code, status = null) {
    super(code);
    this.name = 'Beds24ReadOnlyError';
    this.code = code;
    this.status = status;
  }
}

function fail(code, status = null) {
  throw new Beds24ReadOnlyError(code, status);
}

function id(value, label) {
  const normalized = String(value ?? '');
  const numeric = Number(normalized);
  if (!/^\d{1,16}$/.test(normalized) || !Number.isSafeInteger(numeric) || numeric <= 0) fail(`INVALID_${label}`);
  return normalized;
}

function validDate(value, label) {
  if (typeof value !== 'string' || !DATE.test(value)) fail(`INVALID_${label}`);
  const instant = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(instant.valueOf()) || instant.toISOString().slice(0, 10) !== value) fail(`INVALID_${label}`);
  return value;
}

function validDateTime(value, label) {
  if (typeof value !== 'string' || !DATE_TIME.test(value) || !validDate(value.slice(0, 10), label)) fail(`INVALID_${label}`);
  return new Date(value).toISOString();
}

function nextDate(value, deltaDays) {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + deltaDays);
  return date.toISOString().slice(0, 10);
}

function validateBaseUrl(value) {
  let parsed;
  try { parsed = new URL(value); } catch { fail('INVALID_API_BASE'); }
  const canonical = `${parsed.origin}${parsed.pathname.replace(/\/$/, '')}`;
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash
    || !ALLOWED_BASES.has(canonical)) fail('INVALID_API_BASE');
  return canonical;
}

function records(body) {
  if (!body || typeof body !== 'object' || body.success === false) fail('BEDS24_API_RESPONSE_INVALID');
  if (!Array.isArray(body.data)) fail('BEDS24_API_RESPONSE_INVALID');
  return body.data;
}

function observedEnvelope(data, observedAtMs = Date.now(), context = undefined) {
  const observedAt = new Date(observedAtMs).toISOString();
  const staleAt = new Date(observedAtMs + OBSERVATION_MAX_AGE_MS).toISOString();
  return Object.freeze({
    state: 'fresh',
    freshness: Object.freeze({ state: 'fresh', observedAt, staleAt, maxAgeMs: OBSERVATION_MAX_AGE_MS }),
    ...(context ? { context: Object.freeze(context) } : {}),
    data,
  });
}

function unknownEnvelope(reason, observedAtMs = Date.now()) {
  const observedAt = new Date(observedAtMs).toISOString();
  return Object.freeze({
    state: 'unknown',
    freshness: Object.freeze({ state: 'unknown', observedAt, staleAt: null, maxAgeMs: OBSERVATION_MAX_AGE_MS }),
    reason,
    data: null,
  });
}

/** Re-evaluate an observation at consumption time. Callers must use data only when state is fresh. */
export function assessBeds24Observation(envelope, now = Date.now()) {
  const observedAt = Date.parse(envelope?.freshness?.observedAt ?? '');
  const staleAt = Date.parse(envelope?.freshness?.staleAt ?? '');
  const maxAgeMs = envelope?.freshness?.maxAgeMs;
  const validNow = Number.isSafeInteger(now) && now >= 0 && Number.isFinite(new Date(now).valueOf());
  if (envelope?.state !== 'fresh' || envelope?.freshness?.state !== 'fresh' || envelope?.data === null
    || !Number.isFinite(observedAt) || !Number.isFinite(staleAt) || !validNow || observedAt > now
    || !Number.isSafeInteger(maxAgeMs) || maxAgeMs < 1 || maxAgeMs > OBSERVATION_MAX_AGE_MS
    || staleAt !== observedAt + maxAgeMs) {
    if (envelope?.state === 'stale') return envelope;
    return unknownEnvelope('invalid_or_unknown_observation', validNow ? now : Date.now());
  }
  if (now - observedAt >= maxAgeMs) {
    return Object.freeze({
      ...envelope,
      state: 'stale',
      freshness: Object.freeze({ ...envelope.freshness, state: 'stale' }),
    });
  }
  return envelope;
}

function finiteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function safeText(value) {
  if (typeof value !== 'string') return undefined;
  const text = value.replace(/<[^>]*>/g, ' ').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  const normalized = text.normalize('NFD').replace(/\p{M}/gu, '');
  if (!text || text.length > TEXT_LIMIT || SENSITIVE_TEXT.test(normalized)) return undefined;
  return text;
}

function projectTexts(value, allowedFields) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 12).flatMap((entry) => {
    if (!entry || typeof entry !== 'object' || !['fr', 'en', 'es'].includes(entry.language)) return [];
    const texts = Object.fromEntries(allowedFields.flatMap((field) => {
      const text = safeText(entry[field]);
      return text === undefined ? [] : [[field, text]];
    }));
    return Object.keys(texts).length ? [{ language: entry.language, ...texts }] : [];
  });
}

function projectFeatureCodes(value) {
  if (!Array.isArray(value)) return null;
  const codes = value.flatMap((group) => Array.isArray(group) ? group : [group]);
  if (codes.length > 100 || codes.some((item) => typeof item !== 'string' || !/^[a-zA-Z0-9_.:-]{1,64}$/.test(item))) return null;
  return [...new Set(codes)];
}

function copyNumber(source, key) {
  const value = finiteNumber(source?.[key]);
  return value === undefined ? {} : { [key]: value };
}

function copyString(source, key, maxLength = 80) {
  const value = source?.[key];
  return typeof value === 'string' && value.length <= maxLength && value.trim()
    ? { [key]: value.trim() }
    : {};
}

function projectPropertyConfig(property, room, propertyId, roomId) {
  const propertyTexts = projectTexts(property.texts, PROPERTY_TEXT_FIELDS);
  const roomTexts = projectTexts(room.texts, ROOM_TEXT_FIELDS);
  return Object.freeze({
    projectionType: 'owner-review-only',
    publicationStatus: 'review-required',
    propertyId,
    roomId,
    property: Object.freeze({
      ...copyString(property, 'name', 200),
      ...copyString(property, 'propertyType', 80),
      ...copyString(property, 'currency', 3),
      ...copyString(property, 'checkInStart', 5),
      ...copyString(property, 'checkInEnd', 5),
      ...copyString(property, 'checkOutEnd', 5),
      featureCodes: projectFeatureCodes(property.featureCodes),
      texts: propertyTexts,
    }),
    room: Object.freeze({
      ...copyString(room, 'name', 200),
      ...copyString(room, 'roomType', 80),
      ...copyNumber(room, 'maxPeople'),
      ...copyNumber(room, 'maxAdult'),
      ...copyNumber(room, 'maxChildren'),
      ...copyNumber(room, 'minStay'),
      ...copyNumber(room, 'maxStay'),
      ...copyString(room, 'restrictionStrategy', 40),
      ...copyNumber(room, 'roomSize'),
      featureCodes: projectFeatureCodes(room.featureCodes),
      texts: roomTexts,
    }),
  });
}

function hasRequiredContentFields(property, room) {
  return typeof property.name === 'string' && property.name.trim()
    && typeof property.propertyType === 'string' && property.propertyType.trim()
    && typeof property.currency === 'string' && /^[A-Z]{3}$/.test(property.currency)
    && /^\d{2}:\d{2}$/.test(property.checkInStart ?? '')
    && /^\d{2}:\d{2}$/.test(property.checkInEnd ?? '')
    && /^\d{2}:\d{2}$/.test(property.checkOutEnd ?? '')
    && typeof room.name === 'string' && room.name.trim()
    && typeof room.roomType === 'string' && room.roomType.trim()
    && Number.isSafeInteger(room.maxPeople) && room.maxPeople >= 1 && room.maxPeople <= 99
    && [room.maxAdult, room.maxChildren, room.minStay, room.maxStay].every((value) => value === null || Number.isSafeInteger(value))
    && (room.maxAdult === null || (room.maxAdult >= 1 && room.maxAdult <= room.maxPeople))
    && (room.maxChildren === null || (room.maxChildren >= 0 && room.maxChildren <= room.maxPeople))
    && (room.minStay === null || (room.minStay >= 1 && room.minStay <= 365))
    && (room.maxStay === null || (room.maxStay >= 1 && room.maxStay <= 365))
    && Array.isArray(property.texts) && Array.isArray(room.texts)
    && (projectTexts(property.texts, PROPERTY_TEXT_FIELDS).length > 0 || projectTexts(room.texts, ROOM_TEXT_FIELDS).length > 0)
    && projectFeatureCodes(property.featureCodes) !== null && projectFeatureCodes(room.featureCodes) !== null;
}

function projectCalendarRow(row, propertyId, roomId, expectedDates) {
  if (!row || String(row.propertyId) !== propertyId || String(row.roomId) !== roomId
    || !Array.isArray(row.calendar) || row.calendar.length === 0) return null;
  const calendar = [];
  const covered = new Set();
  for (const entry of row.calendar) {
    if (!entry || typeof entry !== 'object' || !isValidDate(entry.from) || !isValidDate(entry.to) || entry.from > entry.to
      || !Number.isSafeInteger(entry.numAvail) || entry.numAvail < 0) return null;
    const priceFields = Object.entries(entry).filter(([key]) => /^price(?:[1-9]|1[0-6])$/.test(key));
    if (priceFields.length === 0 || priceFields.some(([, value]) => finiteNumber(value) === undefined || value < 0)) return null;
    const rangeLength = (Date.parse(`${entry.to}T00:00:00.000Z`) - Date.parse(`${entry.from}T00:00:00.000Z`)) / 86400000 + 1;
    if (!Number.isSafeInteger(rangeLength) || rangeLength < 1 || rangeLength > 730) return null;
    for (const date of datesInclusive(entry.from, entry.to)) {
      if (covered.has(date)) return null;
      covered.add(date);
    }
    calendar.push(pickCalendarEntry(entry));
  }
  if (expectedDates.some((date) => !covered.has(date))) return null;
  return { propertyId, roomId, calendar };
}

function datesInclusive(start, end) {
  const span = (Date.parse(`${end}T00:00:00.000Z`) - Date.parse(`${start}T00:00:00.000Z`)) / 86400000 + 1;
  if (!Number.isSafeInteger(span) || span < 1 || span > 730) fail('INVALID_DATE_RANGE');
  const dates = [];
  for (let date = start; date <= end; date = nextDate(date, 1)) dates.push(date);
  return dates;
}

function isValidDate(value) {
  try { validDate(value, 'DATE'); return true; } catch { return false; }
}

function projectAvailabilityRow(row, propertyId, roomId, expectedDates, { requireComplete = true } = {}) {
  if (!row || String(row.propertyId) !== propertyId || String(row.roomId) !== roomId || !row.availability || typeof row.availability !== 'object'
    || Array.isArray(row.availability)) return null;
  const availability = {};
  for (const [day, available] of Object.entries(row.availability)) {
    if (!isValidDate(day) || typeof available !== 'boolean') return null;
    availability[day] = available;
  }
  if (!Object.keys(availability).length || (requireComplete && expectedDates.some((day) => typeof availability[day] !== 'boolean'))) return null;
  return { propertyId, roomId, availability };
}

function projectOffersRow(row, propertyId, roomId) {
  if (!row || String(row.propertyId) !== propertyId || String(row.roomId) !== roomId || !Array.isArray(row.offers)) return null;
  const offers = [];
  for (const offer of row.offers) {
    if (!offer || !Number.isSafeInteger(offer.offerId) || offer.offerId < 1
      || (offer.offerName !== undefined && typeof offer.offerName !== 'string')
      || finiteNumber(offer.price) === undefined || offer.price < 0
      || !Number.isSafeInteger(offer.unitsAvailable) || offer.unitsAvailable < 0) return null;
    offers.push({ offerId: offer.offerId, offerName: offer.offerName?.trim() ?? '', price: offer.price, unitsAvailable: offer.unitsAvailable });
  }
  return { propertyId, roomId, offers };
}

function projectBookingRow(row, propertyId, roomId) {
  if (!row || String(row.propertyId) !== propertyId || String(row.roomId) !== roomId) return null;
  if (!Number.isSafeInteger(row.id) || row.id < 1 || !BOOKING_STATES.has(row.status)
    || typeof row.channel !== 'string' || !/^[a-z][a-z0-9]{0,31}$/.test(row.channel)
    || !isValidDate(row.arrival) || !isValidDate(row.departure) || row.arrival >= row.departure
    || typeof row.modifiedTime !== 'string' || !DATE_TIME.test(row.modifiedTime) || !isValidDate(row.modifiedTime.slice(0, 10))) return null;
  const booking = {
    id: row.id,
    propertyId,
    roomId,
    arrival: row.arrival,
    departure: row.departure,
    status: row.status,
    channel: row.channel,
    modifiedTime: new Date(row.modifiedTime).toISOString(),
    ...(typeof row.bookingTime === 'string' ? { bookingTime: row.bookingTime } : {}),
    ...(typeof row.cancelTime === 'string' ? { cancelTime: row.cancelTime } : {}),
  };
  for (const key of ['bookingTime', 'cancelTime']) {
    if (booking[key] !== undefined) {
      if (!DATE_TIME.test(booking[key]) || !isValidDate(booking[key].slice(0, 10))) return null;
      booking[key] = new Date(booking[key]).toISOString();
    }
  }
  return booking;
}

function projectCommunicationBooking(row, propertyId, roomId) {
  const base = projectBookingRow(row, propertyId, roomId);
  if (!base) return null;
  const infoItems = Array.isArray(row.infoItems) ? row.infoItems.flatMap((item) => {
    if (!item || typeof item !== 'object' || typeof item.code !== 'string' || !/^[A-Z0-9_:-]{1,20}$/i.test(item.code)) return [];
    const itemId = Number(item.id);
    return [{ ...(Number.isSafeInteger(itemId) && itemId > 0 ? { id: itemId } : {}), code: item.code.trim().toUpperCase() }];
  }) : [];
  const invoiceBalance = finiteNumber(row.invoiceBalance ?? row.balance);
  return Object.freeze({
    ...base,
    ...(invoiceBalance === undefined ? {} : { invoiceBalance }),
    infoItems: Object.freeze(infoItems),
    bookingInfoCodes: Object.freeze(infoItems.map((item) => item.code)),
  });
}

function pickCalendarEntry(entry) {
  if (!entry || typeof entry !== 'object') return null;
  return Object.fromEntries(Object.entries(entry).filter(([key]) => CALENDAR_FIELDS.has(key)));
}

/** Beds24 API V2 reader. This class has no method capable of sending a write. */
export class Beds24ReadOnlyClient {
  #refreshToken;
  #accessToken = null;
  #accessTokenExpiresAt = 0;
  #fetch;
  #baseUrl;
  #timeoutMs;
  #maxPages;

  constructor({ refreshToken, propertyId, roomId, fetchImpl = globalThis.fetch,
    baseUrl = DEFAULT_BASE_URL, timeoutMs = 10000, maxPages = 20 } = {}) {
    if (typeof refreshToken !== 'string' || refreshToken.trim().length < 20) fail('MISSING_REFRESH_TOKEN');
    if (typeof fetchImpl !== 'function') fail('FETCH_UNAVAILABLE');
    if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 500 || timeoutMs > 30000) fail('INVALID_TIMEOUT');
    if (!Number.isSafeInteger(maxPages) || maxPages < 1 || maxPages > 100) fail('INVALID_MAX_PAGES');
    this.#refreshToken = refreshToken;
    this.#fetch = fetchImpl;
    this.#baseUrl = validateBaseUrl(baseUrl);
    this.#timeoutMs = timeoutMs;
    this.#maxPages = maxPages;
    this.propertyId = id(propertyId, 'PROPERTY_ID');
    this.roomId = id(roomId, 'ROOM_ID');
  }

  async #request(path, params = {}, { auth = 'access' } = {}) {
    if (!path.startsWith('/') || path.includes('..')) fail('INVALID_API_PATH');
    const url = new URL(`${this.#baseUrl}${path}`);
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) for (const item of value) url.searchParams.append(key, String(item));
      else url.searchParams.set(key, String(value));
    }
    const headers = { accept: 'application/json' };
    if (auth === 'refresh') headers.refreshToken = this.#refreshToken;
    else if (auth === 'access') {
      const token = await this.#getAccessToken();
      headers.token = token;
    }
    let response;
    try {
      response = await this.#fetch(url, {
        method: 'GET',
        headers,
        redirect: 'error',
        signal: AbortSignal.timeout(this.#timeoutMs),
      });
    } catch (error) {
      if (error?.name === 'TimeoutError' || error?.name === 'AbortError') fail('BEDS24_TIMEOUT');
      fail('BEDS24_NETWORK_ERROR');
    }
    if (!response || !Number.isInteger(response.status)) fail('BEDS24_RESPONSE_INVALID');
    if (!response.ok) fail('BEDS24_HTTP_ERROR', response.status);
    let body;
    try { body = await response.json(); } catch { fail('BEDS24_RESPONSE_INVALID', response.status); }
    if (!body || typeof body !== 'object' || body.success === false) fail('BEDS24_API_RESPONSE_INVALID', response.status);
    return body;
  }

  async #getAccessToken() {
    if (this.#accessToken && Date.now() < this.#accessTokenExpiresAt - 30000) return this.#accessToken;
    const body = await this.#request('/authentication/token', {}, { auth: 'refresh' });
    if (typeof body.token !== 'string' || body.token.length < 20
      || typeof body.expiresIn !== 'number' || !Number.isFinite(body.expiresIn) || body.expiresIn <= 0) {
      fail('BEDS24_TOKEN_RESPONSE_INVALID');
    }
    this.#accessToken = body.token;
    this.#accessTokenExpiresAt = Date.now() + body.expiresIn * 1000;
    return this.#accessToken;
  }

  async #getAll(path, params) {
    const data = [];
    for (let page = 1; page <= this.#maxPages; page += 1) {
      const body = await this.#request(path, { ...params, page });
      data.push(...records(body));
      if (!body.pages || typeof body.pages.nextPageExists !== 'boolean') fail('BEDS24_PAGINATION_INVALID');
      if (body.pages.nextPageExists === false) return data;
    }
    fail('BEDS24_PAGE_LIMIT_EXCEEDED');
  }

  async readPropertyRoomIdentity() {
    const properties = await this.#getAll('/properties', {
      id: this.propertyId,
      roomId: this.roomId,
      includeAllRooms: true,
    });
    const property = properties.find((item) => String(item?.id) === this.propertyId);
    if (!property) fail('BEDS24_PROPERTY_NOT_FOUND');
    const rooms = Array.isArray(property.roomTypes) ? property.roomTypes : [];
    const room = rooms.find((item) => String(item?.id) === this.roomId);
    if (!room) fail('BEDS24_ROOM_NOT_FOUND');
    return Object.freeze({
      property: Object.freeze({ id: this.propertyId, ...(typeof property.name === 'string' ? { name: property.name } : {}) }),
      room: Object.freeze({ id: this.roomId, ...(typeof room.name === 'string' ? { name: room.name } : {}) }),
    });
  }

  /**
   * Fetches bounded listing copy and non-financial stay constraints for local owner review.
   * This is a draft projection, never a publication or access-instruction authority.
   */
  async readPropertyContentProjection() {
    const properties = await this.#getAll('/properties', {
      id: this.propertyId,
      roomId: this.roomId,
      includeAllRooms: true,
      includeLanguages: ['fr', 'en', 'es'],
      includeTexts: ['property', 'roomType'],
    });
    const property = properties.find((item) => String(item?.id) === this.propertyId);
    if (!property) return unknownEnvelope('property_not_returned');
    const rooms = Array.isArray(property.roomTypes) ? property.roomTypes : [];
    const room = rooms.find((item) => String(item?.id) === this.roomId);
    if (!room) return unknownEnvelope('room_not_returned');
    if (!hasRequiredContentFields(property, room)) return unknownEnvelope('content_or_config_fields_missing');
    return observedEnvelope(projectPropertyConfig(property, room, this.propertyId, this.roomId));
  }

  async readCalendar({ startDate, endDate }) {
    validDate(startDate, 'START_DATE');
    validDate(endDate, 'END_DATE');
    if (startDate > endDate) fail('INVALID_DATE_RANGE');
    const expectedDates = datesInclusive(startDate, endDate);
    const rows = await this.#getAll('/inventory/rooms/calendar', {
      propertyId: this.propertyId,
      roomId: this.roomId,
      startDate,
      endDate,
      includeNumAvail: true,
      includeMinStay: true,
      includeMaxStay: true,
      includeOverride: true,
      includePrices: true,
    });
    const matching = rows.filter((row) => String(row?.propertyId) === this.propertyId && String(row?.roomId) === this.roomId);
    if (matching.length !== 1) return unknownEnvelope('calendar_room_missing_or_ambiguous');
    const data = projectCalendarRow(matching[0], this.propertyId, this.roomId, expectedDates);
    return data ? observedEnvelope(data, Date.now(), { kind: 'calendar', startDate, endDate })
      : unknownEnvelope('calendar_fields_missing_or_malformed');
  }

  async readAvailability({ arrival, departure }) {
    validDate(arrival, 'ARRIVAL');
    validDate(departure, 'DEPARTURE');
    if (arrival >= departure) fail('INVALID_DATE_RANGE');
    const expectedDates = datesInclusive(arrival, nextDate(departure, -1));
    const rows = await this.#getAll('/inventory/rooms/availability', {
      propertyId: this.propertyId,
      roomId: this.roomId,
      startDate: arrival,
      endDate: nextDate(departure, -1),
    });
    const matching = rows.filter((row) => String(row?.propertyId) === this.propertyId && String(row?.roomId) === this.roomId);
    if (matching.length !== 1) return unknownEnvelope('availability_room_missing_or_ambiguous');
    const data = projectAvailabilityRow(matching[0], this.propertyId, this.roomId, expectedDates);
    return data ? observedEnvelope(data, Date.now(), { kind: 'availability', arrival, departure })
      : unknownEnvelope('availability_fields_missing_or_malformed');
  }

  async readAvailabilityCalendar({ startDate, endDate }) {
    validDate(startDate, 'START_DATE');
    validDate(endDate, 'END_DATE');
    if (startDate > endDate) fail('INVALID_DATE_RANGE');
    const expectedDates = datesInclusive(startDate, endDate);
    const rows = await this.#getAll('/inventory/rooms/availability', {
      propertyId: this.propertyId,
      roomId: this.roomId,
      startDate,
      endDate,
    });
    const matching = rows.filter((row) => String(row?.propertyId) === this.propertyId && String(row?.roomId) === this.roomId);
    if (matching.length !== 1) return unknownEnvelope('availability_room_missing_or_ambiguous');
    const data = projectAvailabilityRow(matching[0], this.propertyId, this.roomId, expectedDates, { requireComplete: false });
    return data ? observedEnvelope(data, Date.now(), { kind: 'availability-calendar', startDate, endDate })
      : unknownEnvelope('availability_fields_missing_or_malformed');
  }

  async readOffers({ arrival, departure, numAdults = 2, numChildren = 0 }) {
    validDate(arrival, 'ARRIVAL');
    validDate(departure, 'DEPARTURE');
    if (arrival >= departure) fail('INVALID_DATE_RANGE');
    datesInclusive(arrival, nextDate(departure, -1));
    if (!Number.isSafeInteger(numAdults) || numAdults < 1 || numAdults > 99
      || !Number.isSafeInteger(numChildren) || numChildren < 0 || numChildren > 99) fail('INVALID_OCCUPANCY');
    const rows = await this.#getAll('/inventory/rooms/offers', {
      propertyId: this.propertyId,
      roomId: this.roomId,
      arrival,
      departure,
      numAdults,
      numChildren,
    });
    const matching = rows.filter((row) => String(row?.propertyId) === this.propertyId && String(row?.roomId) === this.roomId);
    if (matching.length !== 1) return unknownEnvelope('offers_room_missing_or_ambiguous');
    const data = projectOffersRow(matching[0], this.propertyId, this.roomId);
    return data ? observedEnvelope(data, Date.now(), { kind: 'offers', arrival, departure, numAdults, numChildren })
      : unknownEnvelope('offers_fields_missing_or_malformed');
  }

  /** Read a bounded booking change window and return only sync-safe fields. */
  async readBookings({ modifiedFrom, modifiedTo, status } = {}) {
    if (modifiedFrom === undefined || modifiedTo === undefined) fail('BOOKING_WINDOW_REQUIRED');
    const from = validDateTime(modifiedFrom, 'MODIFIED_FROM');
    const to = validDateTime(modifiedTo, 'MODIFIED_TO');
    const windowMs = Date.parse(to) - Date.parse(from);
    if (windowMs < 0 || windowMs > MAX_BOOKING_WINDOW_MS) fail('INVALID_MODIFIED_RANGE');
    if (status !== undefined && (!Array.isArray(status) || status.length < 1 || status.some((value) => !BOOKING_STATES.has(value)))) {
      fail('INVALID_BOOKING_STATUS');
    }
    const rows = await this.#getAll('/bookings', {
      propertyId: [this.propertyId],
      roomId: [this.roomId],
      modifiedFrom: from,
      modifiedTo: to,
      status,
      includeGuests: false,
      includeInvoiceItems: false,
      includeInfoItems: false,
      includeBookingGroup: false,
    });
    const records = rows.map((row) => projectBookingRow(row, this.propertyId, this.roomId));
    return records.every(Boolean)
      ? observedEnvelope({ records })
      : unknownEnvelope('bookings_fields_missing_or_malformed');
  }

  /** Read one authoritative booking with only communication-control fields. */
  async readBookingForCommunication(bookingId) {
    const numericId = id(bookingId, 'BOOKING_ID');
    const rows = await this.#getAll('/bookings', {
      id: numericId,
      propertyId: [this.propertyId],
      roomId: [this.roomId],
      includeGuests: false,
      includeInvoiceItems: true,
      includeInfoItems: true,
      includeBookingGroup: false,
    });
    const matching = rows.filter((row) => String(row?.id) === numericId);
    if (matching.length !== 1) return unknownEnvelope('booking_missing_or_ambiguous');
    const data = projectCommunicationBooking(matching[0], this.propertyId, this.roomId);
    return data ? observedEnvelope(data, Date.now(), { kind: 'communication-booking', bookingId: numericId })
      : unknownEnvelope('booking_fields_missing_or_malformed');
  }
}

export function createBeds24ReadOnlyClientFromEnv(env = process.env, fetchImpl = globalThis.fetch) {
  return new Beds24ReadOnlyClient({
    refreshToken: env.BEDS24_REFRESH_TOKEN,
    propertyId: env.BEDS24_PROPERTY_ID,
    roomId: env.BEDS24_ROOM_ID,
    baseUrl: env.BEDS24_API_BASE_URL || DEFAULT_BASE_URL,
    fetchImpl,
  });
}

export const beds24ApiDefaults = Object.freeze({ baseUrl: DEFAULT_BASE_URL, timeoutMs: 10000 });
