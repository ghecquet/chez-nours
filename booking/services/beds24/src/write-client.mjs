const DEFAULT_BASE_URL = 'https://api.beds24.com/v2';
const ALLOWED_BASES = new Set([
  'https://api.beds24.com/v2',
  'https://beds24.com/api/v2',
]);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class Beds24WriteError extends Error {
  constructor(code, status = null) {
    super(code);
    this.name = 'Beds24WriteError';
    this.code = code;
    this.status = status;
  }
}

function fail(code, status = null) { throw new Beds24WriteError(code, status); }

function validateBaseUrl(value) {
  let parsed;
  try { parsed = new URL(value); } catch { fail('INVALID_API_BASE'); }
  const canonical = `${parsed.origin}${parsed.pathname.replace(/\/$/, '')}`;
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash
    || !ALLOWED_BASES.has(canonical)) fail('INVALID_API_BASE');
  return canonical;
}

function id(value, label) {
  const normalized = String(value ?? '');
  const numeric = Number(normalized);
  if (!/^\d{1,16}$/.test(normalized) || !Number.isSafeInteger(numeric) || numeric <= 0) fail(`INVALID_${label}`);
  return normalized;
}

function date(value, label) {
  if (typeof value !== 'string' || !DATE.test(value)) fail(`INVALID_${label}`);
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== value) fail(`INVALID_${label}`);
  return value;
}

function text(value, label, max = 160) {
  if (typeof value !== 'string' || !value.trim() || value.length > max || /[\u0000-\u001f\u007f]/.test(value)) {
    fail(`INVALID_${label}`);
  }
  return value.trim();
}

function infoCode(value) {
  const normalized = String(value ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9_:-]{1,20}$/.test(normalized)) fail('INVALID_INFO_CODE');
  return normalized;
}

function responseBody(response) {
  if (!response || !Number.isInteger(response.status)) fail('BEDS24_RESPONSE_INVALID');
  return response.json().catch(() => fail('BEDS24_RESPONSE_INVALID', response.status));
}

/**
 * Narrow Beds24 API V2 write client. It is deliberately opt-in: callers must
 * pass allowWrites=true, and the token must be a refresh-token-derived token.
 * No production route uses this client until the booking saga is accepted.
 */
export class Beds24WriteClient {
  #refreshToken;
  #accessToken = null;
  #accessTokenExpiresAt = 0;
  #fetch;
  #baseUrl;
  #timeoutMs;

  constructor({ refreshToken, propertyId, roomId, fetchImpl = globalThis.fetch,
    baseUrl = DEFAULT_BASE_URL, timeoutMs = 10000, allowWrites = false } = {}) {
    if (typeof refreshToken !== 'string' || refreshToken.trim().length < 20) fail('MISSING_REFRESH_TOKEN');
    if (typeof fetchImpl !== 'function') fail('FETCH_UNAVAILABLE');
    if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 500 || timeoutMs > 30000) fail('INVALID_TIMEOUT');
    if (allowWrites !== true) fail('WRITE_DISABLED');
    this.#refreshToken = refreshToken;
    this.#fetch = fetchImpl;
    this.#baseUrl = validateBaseUrl(baseUrl);
    this.#timeoutMs = timeoutMs;
    this.propertyId = id(propertyId, 'PROPERTY_ID');
    this.roomId = id(roomId, 'ROOM_ID');
  }

  async #token() {
    if (this.#accessToken && Date.now() < this.#accessTokenExpiresAt - 30000) return this.#accessToken;
    const url = `${this.#baseUrl}/authentication/token`;
    let response;
    try {
      response = await this.#fetch(url, { method: 'GET', headers: { accept: 'application/json', refreshToken: this.#refreshToken }, redirect: 'error', signal: AbortSignal.timeout(this.#timeoutMs) });
    } catch (error) {
      if (error?.name === 'TimeoutError' || error?.name === 'AbortError') fail('BEDS24_TIMEOUT');
      fail('BEDS24_NETWORK_ERROR');
    }
    const body = await responseBody(response);
    if (!response.ok || body?.success === false) fail('BEDS24_HTTP_ERROR', response.status);
    if (typeof body?.token !== 'string' || body.token.length < 20 || !Number.isFinite(body.expiresIn) || body.expiresIn <= 0) fail('BEDS24_TOKEN_RESPONSE_INVALID');
    this.#accessToken = body.token;
    this.#accessTokenExpiresAt = Date.now() + body.expiresIn * 1000;
    return this.#accessToken;
  }

  async #post(path, payload) {
    const token = await this.#token();
    let response;
    try {
      response = await this.#fetch(`${this.#baseUrl}${path}`, {
        method: 'POST',
        headers: { accept: 'application/json', 'content-type': 'application/json', token },
        body: JSON.stringify(payload),
        redirect: 'error',
        signal: AbortSignal.timeout(this.#timeoutMs),
      });
    } catch (error) {
      if (error?.name === 'TimeoutError' || error?.name === 'AbortError') fail('BEDS24_TIMEOUT');
      fail('BEDS24_NETWORK_ERROR');
    }
    const body = await responseBody(response);
    if (!response.ok || body?.success === false) fail('BEDS24_HTTP_ERROR', response.status);
    return body;
  }

  async #get(path, params = {}) {
    const token = await this.#token();
    const url = new URL(`${this.#baseUrl}${path}`);
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) for (const item of value) url.searchParams.append(key, String(item));
      else url.searchParams.set(key, String(value));
    }
    let response;
    try {
      response = await this.#fetch(url, {
        method: 'GET',
        headers: { accept: 'application/json', token },
        redirect: 'error',
        signal: AbortSignal.timeout(this.#timeoutMs),
      });
    } catch (error) {
      if (error?.name === 'TimeoutError' || error?.name === 'AbortError') fail('BEDS24_TIMEOUT');
      fail('BEDS24_NETWORK_ERROR');
    }
    return responseBody(response);
  }

  async createBooking({ arrival, departure, numAdults, numChildren = 0, firstName, lastName, email,
    country, mobile, commandId, status = 'confirmed' } = {}) {
    date(arrival, 'ARRIVAL');
    date(departure, 'DEPARTURE');
    if (arrival >= departure) fail('INVALID_DATE_RANGE');
    if (!Number.isSafeInteger(numAdults) || numAdults < 1 || numAdults > 99) fail('INVALID_NUM_ADULTS');
    if (!Number.isSafeInteger(numChildren) || numChildren < 0 || numChildren > 99) fail('INVALID_NUM_CHILDREN');
    if (!['confirmed', 'request', 'black'].includes(status)) fail('INVALID_STATUS');
    text(firstName, 'FIRST_NAME'); text(lastName, 'LAST_NAME');
    if (typeof email !== 'string' || !EMAIL.test(email) || email.length > 254) fail('INVALID_EMAIL');
    text(country, 'COUNTRY', 3);
    if (mobile !== undefined) text(mobile, 'MOBILE', 40);
    const command = text(commandId, 'COMMAND_ID', 120);
    const providerReference = command.startsWith('chez-nours:') ? command : `chez-nours:${command}`;
    const booking = {
      propertyId: Number(this.propertyId), roomId: Number(this.roomId), status, arrival, departure,
      allowWebhooks: true,
      numAdult: numAdults, numChild: numChildren, firstName: text(firstName, 'FIRST_NAME'),
      lastName: text(lastName, 'LAST_NAME'), email, country: text(country, 'COUNTRY', 3),
      reference: providerReference,
      apiReference: providerReference,
      ...(mobile === undefined ? {} : { mobile: text(mobile, 'MOBILE', 40) }),
    };
    const body = await this.#post('/bookings', [booking]);
    return Object.freeze({ state: 'provider_acknowledged', commandId: command, response: body });
  }

  /** Read back a booking created by this integration. The method is read-only. */
  async findBookingByReference(commandId) {
    const command = text(commandId, 'COMMAND_ID', 120);
    const candidates = [...new Set([
      command,
      command.startsWith('chez-nours:') ? command : `chez-nours:${command}`,
      command.startsWith('chez-nours:') ? `chez-nours:${command}` : `chez-nours:chez-nours:${command}`,
    ])];
    const body = await this.#get('/bookings', {
      propertyId: [this.propertyId],
      roomId: [this.roomId],
      reference: candidates,
      includeGuests: false,
      includeInvoiceItems: false,
      includeInfoItems: false,
      includeBookingGroup: false,
    });
    const rows = Array.isArray(body?.data) ? body.data
      : Array.isArray(body?.bookings) ? body.bookings
        : Array.isArray(body?.records) ? body.records : [];
    const match = rows.find((row) => {
      if (!row || String(row.propertyId) !== this.propertyId || String(row.roomId) !== this.roomId) return false;
      return candidates.includes(String(row.reference ?? '')) || candidates.includes(String(row.apiReference ?? ''));
    });
    if (!match || !Number.isSafeInteger(Number(match.id)) || Number(match.id) < 1) {
      return Object.freeze({ state: 'missing', commandId: command });
    }
    return Object.freeze({
      state: 'found', commandId: command, bookingId: String(match.id),
      roomId: this.roomId, arrival: match.arrival, departure: match.departure,
      status: match.status, reference: match.reference ?? match.apiReference ?? null,
    });
  }

  async cancelBooking({ bookingId, commandId, reason = 'Cancelled by Chez Nours reconciliation' } = {}) {
    const numericId = id(bookingId, 'BOOKING_ID');
    const command = text(commandId, 'COMMAND_ID', 120);
    const body = await this.#post('/bookings', [{ id: Number(numericId), status: 'cancelled', comment: `${reason} [${command}]`.slice(0, 500) }]);
    return Object.freeze({ state: 'provider_acknowledged', bookingId: numericId, commandId: command, response: body });
  }

  /**
   * Apply only namespaced control codes to an existing Beds24 booking.
   * `currentInfoItems` must come from an authoritative Beds24 read; this
   * method never invents or overwrites non-Chez-Nours info items.
   */
  async applyInfoCodePlan({ bookingId, currentInfoItems = [], addCodes = [], removeCodes = [], commandId } = {}) {
    const numericId = id(bookingId, 'BOOKING_ID');
    if (!Array.isArray(currentInfoItems)) fail('INVALID_INFO_ITEMS');
    const command = text(commandId, 'COMMAND_ID', 120);
    const add = [...new Set(addCodes.map(infoCode))];
    const remove = new Set(removeCodes.map(infoCode));
    const existing = currentInfoItems.flatMap((item) => {
      if (!item || typeof item !== 'object') return [];
      const code = infoCode(item.code);
      const itemId = String(item.id ?? '');
      return /^\d{1,16}$/.test(itemId) ? [{ id: Number(itemId), code }] : [{ code }];
    });
    const existingCodes = new Set(existing.map((item) => item.code));
    const infoItems = [
      ...existing.filter((item) => !remove.has(item.code)).map(({ id: itemId, code }) => ({ ...(itemId ? { id: itemId } : {}), code })),
      ...add.filter((code) => !existingCodes.has(code)).map((code) => ({ code })),
      ...existing.filter((item) => remove.has(item.code) && item.id).map((item) => ({ id: item.id })),
    ];
    const body = await this.#post('/bookings', [{ id: Number(numericId), infoItems }]);
    return Object.freeze({ state: 'provider_acknowledged', bookingId: numericId, commandId: command, add, remove: [...remove], response: body });
  }
}

export function createBeds24WriteClientFromEnv(env = process.env, fetchImpl = globalThis.fetch) {
  return new Beds24WriteClient({
    refreshToken: env.BEDS24_WRITE_REFRESH_TOKEN,
    propertyId: env.BEDS24_PROPERTY_ID,
    roomId: env.BEDS24_ROOM_ID,
    baseUrl: env.BEDS24_API_BASE_URL || DEFAULT_BASE_URL,
    fetchImpl,
    allowWrites: env.BEDS24_ENABLE_WRITES === 'true',
  });
}
