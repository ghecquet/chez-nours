import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { AuthError, GENERIC_VERIFY_FAILURE } from '../../spikes/m0/identity-local/src/service.mjs';
import { BookingDemoError } from '../../spikes/m0/identity-local/src/booking-demo-service.mjs';
import { StripeTestBookingError } from '../../spikes/m0/identity-local/src/stripe-test-booking-service.mjs';
import { PostgresAuthError } from '../../spikes/m0/identity-local/src/postgres-auth-service.mjs';
import { PostgresBookingFlowError } from '../../spikes/m0/identity-local/src/postgres-booking-flow-service.mjs';
import { PostgresStripeBookingError } from '../../spikes/m0/identity-local/src/postgres-stripe-booking-service.mjs';
import { clearSessionCookie, readSessionCookie, sessionCookie } from '../../spikes/m0/identity-local/src/cookies.mjs';
import { normalizeEmail, safeEqualHex, sha256 } from '../../spikes/m0/identity-local/src/security.mjs';
import { buildGuestDiscoveryProjection } from '../../spikes/m0/channel-beds24/src/guest-discovery-projection.mjs';
import { projectBeds24ReservationSync } from '../../spikes/m0/channel-beds24/src/reservation-sync-projection.mjs';
import { ensureBeds24SyncSchema, persistBeds24ReservationSync, readBeds24SyncState } from '../../spikes/m0/channel-beds24/src/durable-reservation-sync.mjs';
import { projectOwnerCalendar } from '../../spikes/m0/channel-beds24/src/owner-calendar.mjs';
import { listChannelCommands } from '../../spikes/m0/identity-local/src/m7-channel-command-store.mjs';
import { buildBeds24InfoCodePlan, mapBeds24WebhookToCommunicationEvent } from '../../spikes/m0/channel-beds24/src/communication-orchestrator.mjs';

const MAX_BODY = 16 * 1024;
const MAX_STRIPE_WEBHOOK_BODY = 2 * 1024 * 1024;
const BEDS24_MONTH_CACHE = new WeakMap();
const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const API_PREFIXES = ['/api/v1/', '/auth/', '/account/', '/reservations/', '/owner/', '/maintenance/', '/__test/'];
const OWNER_ONLY_ROUTES = new Set([
  '/api/v1/auth/owner/password',
  '/owner/mfa/verify',
  '/api/v1/owner/operations',
  '/api/v1/owner/beds24/status',
  '/api/v1/owner/beds24/sync',
  '/api/v1/owner/beds24/commands',
  '/api/v1/owner/calendar',
  '/api/v1/owner/continuity/export',
  '/api/v1/owner/content/welcome',
  '/api/v1/owner/content/welcome/publish',
  '/api/v1/owner/content/welcome/rollback',
  '/owner/high-impact',
  '/maintenance/cleanup',
]);
const LEGACY_ROUTE_MAP = Object.freeze({
  '/auth/otp/start': '/api/v1/auth/customer/otp/start',
  '/auth/otp/verify': '/api/v1/auth/customer/otp/complete',
  '/auth/logout': '/api/v1/auth/customer/logout',
  '/account/sessions': '/api/v1/me/sessions',
});

function isIsoDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T12:00:00Z`)) && new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value;
}

function availabilityProjection(from, to) {
  if (!isIsoDate(from) || !isIsoDate(to) || from >= to) throw new AuthError('INVALID_DATE_RANGE', 400);
  const first = new Date(`${from}T12:00:00Z`);
  const last = new Date(`${to}T12:00:00Z`);
  if ((last - first) / 86_400_000 > 31) throw new AuthError('DATE_RANGE_TOO_LARGE', 400);
  const nights = [];
  for (const current = new Date(first); current < last; current.setUTCDate(current.getUTCDate() + 1)) {
    const date = current.toISOString().slice(0, 10);
    const closed = Number(date.slice(-2)) % 5 === 0;
    nights.push({ date, status: closed ? 'UNAVAILABLE' : 'AVAILABLE', reasonCode: closed ? 'SYNTHETIC_BLOCK' : null });
  }
  return {
    environment: 'SYNTHETIC_REVIEW_FIXTURE',
    bookable: false,
    bookingClosedReason: 'LIVE_INVENTORY_NOT_CONFIGURED',
    generatedAt: '2028-01-01T12:00:00.000Z',
    nights,
  };
}

function quoteProjection(body) {
  if (!isIsoDate(body.checkIn) || !isIsoDate(body.checkOut) || body.checkIn >= body.checkOut) throw new AuthError('INVALID_DATE_RANGE', 400);
  const nights = (Date.parse(`${body.checkOut}T12:00:00Z`) - Date.parse(`${body.checkIn}T12:00:00Z`)) / 86_400_000;
  if (nights < 1 || nights > 31) throw new AuthError('INVALID_DATE_RANGE', 400);
  return {
    environment: 'SYNTHETIC_REVIEW_FIXTURE',
    bookable: false,
    validForPayment: false,
    warningCode: 'ILLUSTRATIVE_ONLY_NOT_A_PRICE',
    stay: { checkIn: body.checkIn, checkOut: body.checkOut, nights },
    lineItems: [
      { code: 'ACCOMMODATION_SAMPLE', label: 'Illustrative accommodation amount', amountMinor: 68000, currency: 'EUR' },
      { code: 'FEES_SAMPLE', label: 'Illustrative mandatory-fees amount', amountMinor: 6000, currency: 'EUR' },
    ],
    totalMinor: 74000,
  };
}

function localOccupancySnapshot(db, now = Date.now()) {
  if (!db?.prepare) return [];
  const rows = [];
  for (const row of db.prepare('SELECT id, itinerary_json FROM reservations').all()) {
    try {
      const itinerary = JSON.parse(row.itinerary_json);
      if (isIsoDate(itinerary.checkIn) && isIsoDate(itinerary.checkOut) && itinerary.checkIn < itinerary.checkOut) {
        rows.push({ id: String(row.id), authority: 'local', arrival: itinerary.checkIn, departure: itinerary.checkOut, state: 'confirmed', occupies: true });
      }
    } catch { /* Ignore malformed fixture rows; the durable planner remains fail-closed. */ }
  }
  for (const row of db.prepare(`SELECT h.hold_id, h.expires_at, q.check_in, q.check_out
    FROM booking_demo_holds h JOIN booking_demo_quotes q ON q.quote_id = h.quote_id
    WHERE h.status = 'ACTIVE' AND h.expires_at > ?`).all(now)) {
    if (isIsoDate(row.check_in) && isIsoDate(row.check_out) && row.check_in < row.check_out) {
      rows.push({ id: String(row.hold_id), authority: 'local', arrival: row.check_in, departure: row.check_out, state: 'pending', occupies: true });
    }
  }
  return rows;
}

async function postgresOwnerCalendarData(database) {
  if (!database) return { localReservations: [], localHolds: [], beds24Reservations: [], channelState: 'unknown' };
  const [bookings, holds, provider, cursor] = await Promise.all([
    database.query(`SELECT booking_id AS id, check_in, check_out, status FROM bookings`),
    database.query(`SELECT h.hold_id AS id, q.check_in, q.check_out, h.status FROM booking_holds h JOIN booking_quotes q ON q.quote_id = h.quote_id WHERE h.status = 'ACTIVE' AND h.expires_at > clock_timestamp()`),
    database.query(`SELECT external_reservation_id, arrival, departure, state, source FROM provider_reservations WHERE provider = 'beds24'`),
    database.query(`SELECT cursor FROM provider_sync_state WHERE provider = 'beds24'`),
  ]);
  return {
    localReservations: bookings.rows.map((row) => ({ id: row.id, checkIn: row.check_in instanceof Date ? row.check_in.toISOString().slice(0, 10) : String(row.check_in).slice(0, 10), checkOut: row.check_out instanceof Date ? row.check_out.toISOString().slice(0, 10) : String(row.check_out).slice(0, 10), status: row.status })),
    localHolds: holds.rows.map((row) => ({ id: row.id, checkIn: row.check_in instanceof Date ? row.check_in.toISOString().slice(0, 10) : String(row.check_in).slice(0, 10), checkOut: row.check_out instanceof Date ? row.check_out.toISOString().slice(0, 10) : String(row.check_out).slice(0, 10), status: row.status })),
    beds24Reservations: provider.rows.map((row) => ({ id: `beds24-${row.external_reservation_id}`, arrival: row.arrival instanceof Date ? row.arrival.toISOString().slice(0, 10) : String(row.arrival).slice(0, 10), departure: row.departure instanceof Date ? row.departure.toISOString().slice(0, 10) : String(row.departure).slice(0, 10), state: row.state, source: row.source })),
    channelState: cursor.rows[0]?.cursor ? 'fresh' : 'unknown',
  };
}

async function beds24AvailabilityProjection(client, from, to, monthView = false) {
  const cacheKey = `${from}:${to}`;
  const cache = monthView ? (BEDS24_MONTH_CACHE.get(client) ?? new Map()) : null;
  if (cache) {
    const cached = cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) return cached.value;
    cache.delete(cacheKey);
  }
  const finish = (value) => {
    if (cache) {
      cache.set(cacheKey, { expiresAt: Date.now() + 60_000, value });
      BEDS24_MONTH_CACHE.set(client, cache);
    }
    return value;
  };
  let observation;
  try {
    observation = monthView
      ? await client.readAvailabilityCalendar({ startDate: from, endDate: new Date(Date.parse(`${to}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10) })
      : await client.readAvailability({ arrival: from, departure: to });
  } catch {
    return finish({ environment: 'BEDS24_READ_ONLY', bookable: false, bookingClosedReason: 'PROVIDER_READ_FAILED', providerState: 'unknown', nights: [] });
  }
  if (observation.state !== 'fresh') {
    return finish({ environment: 'BEDS24_READ_ONLY', bookable: false, bookingClosedReason: observation.reason ?? 'PROVIDER_OBSERVATION_UNKNOWN', providerState: observation.state, nights: [] });
  }
  let pricesByDate = new Map();
  if (monthView && typeof client.readCalendar === 'function') {
    const calendarEnd = new Date(Date.parse(`${to}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
    const today = new Date().toISOString().slice(0, 10);
    const calendarStart = from < today ? today : from;
    let calendar = { state: 'unknown' };
    if (calendarStart <= calendarEnd) {
      try { calendar = await client.readCalendar({ startDate: calendarStart, endDate: calendarEnd }); }
      catch { calendar = { state: 'unknown' }; }
    }
    if (calendar.state === 'fresh') {
      for (const entry of calendar.data?.calendar ?? []) {
        const priceKey = Object.keys(entry).filter((key) => /^price(?:[1-9]|1[0-6])$/.test(key)).sort()[0];
        const price = Number(entry[priceKey]);
        if (!priceKey || !Number.isFinite(price) || price < 0) continue;
        for (let current = new Date(`${entry.from}T12:00:00Z`); current <= new Date(`${entry.to}T12:00:00Z`); current.setUTCDate(current.getUTCDate() + 1)) {
          pricesByDate.set(current.toISOString().slice(0, 10), Math.round(price * 100));
        }
      }
    }
  }
  return finish({
    environment: 'BEDS24_READ_ONLY', bookable: false, bookingClosedReason: 'READ_ONLY_DEMO_NO_CHECKOUT',
    providerState: observation.state, nights: Object.entries(observation.data.availability).map(([date, available]) => ({
      date, status: available ? 'AVAILABLE' : 'UNAVAILABLE', reasonCode: available ? null : 'PROVIDER_UNAVAILABLE',
      ...(pricesByDate.has(date) ? { priceMinor: pricesByDate.get(date), priceCurrency: 'EUR' } : {}),
    })),
  });
}

async function beds24QuoteProjection(client, body, maxGuests, mergedStagingDemo = false) {
  if (!isIsoDate(body.checkIn) || !isIsoDate(body.checkOut) || body.checkIn >= body.checkOut) throw new AuthError('INVALID_DATE_RANGE', 400);
  const guestCount = Number(body.guestCount ?? 1);
  if (!Number.isSafeInteger(guestCount) || guestCount < 1 || guestCount > 99) throw new AuthError('INVALID_GUEST_COUNT', 400);
  let availabilityObservation;
  let offersObservation;
  try {
    [availabilityObservation, offersObservation] = await Promise.all([
      client.readAvailability({ arrival: body.checkIn, departure: body.checkOut }),
      client.readOffers({ arrival: body.checkIn, departure: body.checkOut, numAdults: guestCount, numChildren: 0 }),
    ]);
  } catch {
    return { environment: 'BEDS24_READ_ONLY', bookable: false, validForPayment: false,
      warningCode: 'PROVIDER_OBSERVATION_UNKNOWN', providerState: 'unknown', stay: { checkIn: body.checkIn, checkOut: body.checkOut, nights: 0 }, lineItems: [], totalMinor: null };
  }
  const projection = buildGuestDiscoveryProjection({
    availabilityObservation, offersObservation, arrival: body.checkIn, departure: body.checkOut,
    numAdults: guestCount, numChildren: 0, configuredMaxGuests: maxGuests, currency: 'EUR',
  });
  if (projection.state !== 'fresh' || projection.data.stay.status !== 'available' || !projection.data.offers.length) {
    return { environment: 'BEDS24_READ_ONLY', bookable: false, validForPayment: false,
      warningCode: projection.state !== 'fresh' ? 'PROVIDER_OBSERVATION_UNKNOWN' : 'NO_BOOKABLE_PROVIDER_OFFER',
      providerState: projection.state, stay: { checkIn: body.checkIn, checkOut: body.checkOut, nights: 0 }, lineItems: [], totalMinor: null,
    };
  }
  const quote = projection.data.offers[0].quote;
  return { environment: mergedStagingDemo ? 'STAGING_BEDS24_STRIPE_TEST' : 'BEDS24_READ_ONLY', bookable: mergedStagingDemo, validForPayment: mergedStagingDemo,
    warningCode: mergedStagingDemo ? null : 'INDICATIVE_PROVIDER_QUOTE_NOT_PAYABLE', providerState: 'fresh',
    stay: { checkIn: body.checkIn, checkOut: body.checkOut, nights: quote.nights }, lineItems: [
      { code: 'PROVIDER_INDICATIVE_TOTAL', label: 'Indicative accommodation total', amountMinor: Math.round(quote.total.amount * 100), currency: quote.total.currency },
    ], totalMinor: Math.round(quote.total.amount * 100),
  };
}
const MIME = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.woff2', 'font/woff2'],
]);

async function bodyJson(request) {
  const chunks = [];
  let length = 0;
  for await (const chunk of request) {
    length += chunk.length;
    if (length > MAX_BODY) throw new AuthError('BODY_TOO_LARGE', 413);
    chunks.push(chunk);
  }
  if (!length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new AuthError('INVALID_JSON', 400); }
}

async function bodyBuffer(request, maxBytes = MAX_STRIPE_WEBHOOK_BODY) {
  const chunks = [];
  let length = 0;
  for await (const chunk of request) {
    length += chunk.length;
    if (length > maxBytes) throw new AuthError('BODY_TOO_LARGE', 413);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function securityHeaders({ noStore = false, nonce } = {}) {
  const scriptSource = nonce ? `'self' 'nonce-${nonce}'` : "'self'";
  return {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': `default-src 'self'; script-src ${scriptSource}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'`,
    ...(noStore ? { 'Cache-Control': 'no-store' } : { 'Cache-Control': 'no-cache' }),
  };
}

function secretMatches(actual, expected) {
  if (typeof actual !== 'string' || typeof expected !== 'string' || !actual || !expected) return false;
  const left = Buffer.from(actual);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

function sendJson(response, status, value, extra = {}) {
  const body = JSON.stringify(value);
  response.writeHead(status, {
    ...securityHeaders({ noStore: true }),
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    ...extra,
  });
  response.end(body);
}

function sendHtmlAttachment(response, status, html, filename) {
  const body = Buffer.from(html, 'utf8');
  response.writeHead(status, {
    ...securityHeaders({ noStore: true }),
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Disposition': `attachment; filename="${filename}"`,
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    'Content-Length': body.length,
  });
  response.end(body);
}

function assertBrowserRequest(request, expectedOrigin) {
  if (!UNSAFE.has(request.method)) return;
  if (request.headers.origin !== expectedOrigin) throw new AuthError('ORIGIN_REJECTED', 403);
  const fetchSite = request.headers['sec-fetch-site'];
  if (fetchSite && fetchSite !== 'same-origin') throw new AuthError('FETCH_METADATA_REJECTED', 403);
}

function capabilityMatches(candidate, expected) {
  return Boolean(candidate && expected) && safeEqualHex(sha256(candidate), sha256(expected));
}

function decodePathSegment(value) {
  try { return decodeURIComponent(value); }
  catch { throw new AuthError('NOT_FOUND', 404); }
}

async function serveStatic(request, response, url, publicDirectory, demoMailKey, ownerHost, stripeTestEnabled, maxGuests, mergedStagingDemo = false, stripeTestAllowRealEmail = false) {
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); }
  catch { throw new AuthError('NOT_FOUND', 404); }
  if (pathname.includes('\0')) throw new AuthError('NOT_FOUND', 404);
  const root = resolve(publicDirectory);
  const requested = pathname === '/' ? '/index.html' : pathname;
  const candidate = resolve(root, `.${requested}`);
  if (candidate !== root && !candidate.startsWith(`${root}${sep}`)) throw new AuthError('NOT_FOUND', 404);
  let filePath = candidate;
  let content;
  try {
    content = await readFile(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT' || extname(pathname)) throw new AuthError('NOT_FOUND', 404);
    filePath = resolve(root, 'index.html');
    try { content = await readFile(filePath); }
    catch { throw new AuthError('NOT_FOUND', 404); }
  }
  const extension = extname(filePath).toLowerCase();
  const headers = { ...securityHeaders(), 'Content-Type': MIME.get(extension) ?? 'application/octet-stream' };
  if (extension === '.html') {
    const localDemoRequested = mergedStagingDemo || url.searchParams.get('local-demo') === '1'
      || (stripeTestEnabled && ['/payment/return', '/payment/cancel'].includes(url.pathname));
    const htmlWithPropertyFacts = content.toString('utf8').replace('<html', `<html data-max-guests="${maxGuests}"`);
    if (localDemoRequested) {
      const nonce = randomBytes(18).toString('base64url');
      const demoConfig = ownerHost ? '{syntheticOnly:true}' : `{mailKey:${JSON.stringify(demoMailKey)},syntheticOnly:true,stripeTestEnabled:${Boolean(stripeTestEnabled)},stripeTestAllowRealEmail:${Boolean(stripeTestAllowRealEmail)},maxGuests:${maxGuests}}`;
      const bootstrap = `<script nonce="${nonce}">window.__CN_LOCAL_DEMO__=Object.freeze(${demoConfig});</script>`;
      content = Buffer.from(htmlWithPropertyFacts.includes('</head>') ? htmlWithPropertyFacts.replace('</head>', `${bootstrap}</head>`) : `${bootstrap}${htmlWithPropertyFacts}`);
      Object.assign(headers, securityHeaders({ noStore: true, nonce }));
    } else {
      content = Buffer.from(htmlWithPropertyFacts);
      Object.assign(headers, securityHeaders({ noStore: true }));
    }
  } else if (extension === '.js') {
    // Frontend capability flags and staging copy can change independently of
    // the HTML shell; do not let a CDN/browser retain an older test build.
    Object.assign(headers, securityHeaders({ noStore: true }));
  }
  headers['Content-Length'] = content.length;
  response.writeHead(200, headers);
  response.end(request.method === 'HEAD' ? undefined : content);
}

export function createWalkingSkeletonServer({ service, postgresGuestService = null, postgresOwnerAuth = null, bookingDemoService, postgresBookingFlowService = null, postgresStripeBookingService = null, stripeTestBookingService = null, postgresOperationalDatabase = null, postgresBeds24SyncWorker = null, beds24Client = null, beds24WriteClient = null, beds24WebhookSecret = null, beds24SyncDb = null, mailSink, expectedOrigin, ownerOrigin, demoMailKey, publicDirectory, mergedStagingDemo = false, stripeTestAllowRealEmail = false, configurationSource = 'sqlite', operationalStore = 'sqlite' }) {
  if (!demoMailKey) throw new Error('demoMailKey is required');
  if (!bookingDemoService) throw new Error('bookingDemoService is required');
  if (beds24SyncDb) ensureBeds24SyncSchema(beds24SyncDb);
  const originSources = [expectedOrigin, ownerOrigin].filter((origin) => origin !== undefined && origin !== null);
  if (!originSources.length) throw new Error('At least one loopback origin is required');
  function currentAllowedOrigins() {
    const allowed = new Map();
    for (const source of originSources) {
      const value = typeof source === 'function' ? source() : source;
      if (!value) continue;
      let parsed;
      try { parsed = new URL(value); }
      catch { throw new Error('Configured origin must be an absolute URL'); }
      const loopback = parsed.protocol === 'http:'
        && ['127.0.0.1', '::1', 'owner.chez-nours.localhost'].includes(parsed.hostname);
      const publicStaging = parsed.protocol === 'https:'
        && /(^|\.)chez-nours\.com$/i.test(parsed.hostname);
      if (!loopback && !publicStaging) throw new Error('Only configured loopback or Chez Nours HTTPS origins are supported');
      allowed.set(parsed.host.toLowerCase(), parsed.origin);
    }
    if (!allowed.size) throw new Error('At least one loopback origin is required');
    return allowed;
  }
  for (const source of originSources) if (typeof source !== 'function') currentAllowedOrigins();
  function bookingHoldView(hold) {
    return {
      ...hold,
      checkIn: hold.quote.stay.checkIn,
      checkOut: hold.quote.stay.checkOut,
      guestCount: hold.quote.guestCount,
      totalMinor: hold.quote.totalMinor,
      currency: hold.quote.currency,
    };
  }

  return createServer(async (request, response) => {
    try {
      const requestHost = String(request.headers.host ?? '').toLowerCase();
      const allowedOrigins = currentAllowedOrigins();
      const origin = allowedOrigins.get(requestHost);
      if (!origin) throw new AuthError('HOST_REJECTED', 403);
      const ownerHost = origin === (ownerOrigin ? (typeof ownerOrigin === 'function' ? ownerOrigin() : ownerOrigin) : null);
      const url = new URL(request.url, origin);
      const routePath = LEGACY_ROUTE_MAP[url.pathname]
        ?? (url.pathname.startsWith('/reservations/') ? url.pathname.replace('/reservations/', '/api/v1/me/reservations/') : url.pathname);
      const ownerExceptionReviewRoute = /^\/api\/v1\/owner\/stripe-exceptions\/[0-9a-f-]{36}\/review$/i.test(routePath);
      if (request.method === 'POST' && url.pathname === '/api/v1/webhooks/stripe-test') {
        const guestOrigin = typeof expectedOrigin === 'function' ? expectedOrigin() : expectedOrigin;
        if (ownerHost || origin !== guestOrigin || url.search) throw new AuthError('NOT_FOUND', 404);
        if (!postgresStripeBookingService && !stripeTestBookingService) throw new AuthError('NOT_FOUND', 404);
        const rawBody = await bodyBuffer(request);
        const result = await (postgresStripeBookingService ?? stripeTestBookingService).ingestWebhook(rawBody, request.headers['stripe-signature']);
        return sendJson(response, 200, { received: true, ...result });
      }
      if (request.method === 'POST' && url.pathname === '/api/v1/webhooks/beds24/auto-action') {
        const suppliedSecret = request.headers['x-beds24-webhook-secret'] ?? url.searchParams.get('secret');
        if (!beds24WebhookSecret || !secretMatches(String(suppliedSecret ?? ''), beds24WebhookSecret)) throw new AuthError('NOT_FOUND', 404);
        if (!operationalDatabase || !beds24Client || !beds24WriteClient) throw new AuthError('NOT_FOUND', 404);
        const body = await bodyJson(request);
        const bookingId = body?.bookingId ?? body?.bookId ?? body?.booking?.id ?? body?.bookingData?.bookId;
        if (!/^\d{1,16}$/.test(String(bookingId ?? ''))) throw new AuthError('INVALID_BOOKING_ID', 400);
        const eventType = String(body?.eventType ?? body?.event ?? body?.action ?? 'AUTO_ACTION').trim().slice(0, 80) || 'AUTO_ACTION';
        const templateId = body?.templateId === undefined ? null : String(body.templateId).trim().slice(0, 120);
        const occurredAt = body?.occurredAt === undefined ? null : String(body.occurredAt).trim().slice(0, 80);
        const eventKey = String(body?.eventKey ?? body?.idempotencyKey ?? `beds24:auto:${bookingId}:${eventType}:${occurredAt ?? 'unspecified'}`).trim().slice(0, 240);
        if (!eventKey) throw new AuthError('INVALID_EVENT_KEY', 400);
        const inserted = await operationalDatabase.query(
          `INSERT INTO communication_auto_action_events(event_key, booking_id, event_type, template_id, payload)
           VALUES ($1, $2, $3, $4, $5::jsonb)
           ON CONFLICT (event_key) DO NOTHING RETURNING event_key`,
          [eventKey, String(bookingId), eventType, templateId, JSON.stringify({ eventType, templateId, occurredAt })],
        );
        if (!inserted.rowCount) return sendJson(response, 200, { accepted: true, duplicate: true, eventKey });
        const observed = await beds24Client.readBookingForCommunication(bookingId);
        if (observed.state !== 'fresh' || !observed.data) {
          await operationalDatabase.query(`UPDATE communication_auto_action_events SET state = 'UNKNOWN', result = $2::jsonb, processed_at = clock_timestamp() WHERE event_key = $1`, [eventKey, JSON.stringify({ state: observed.state, reason: observed.reason ?? 'provider_read_failed' })]);
          return sendJson(response, 202, { accepted: true, eventKey, state: observed.state, reason: observed.reason ?? 'provider_read_failed' });
        }
        const plan = buildBeds24InfoCodePlan(observed.data);
        const applied = await beds24WriteClient.applyInfoCodePlan({
          bookingId,
          currentInfoItems: observed.data.infoItems,
          addCodes: plan.add,
          removeCodes: plan.remove,
          commandId: `auto-action:${eventKey}`,
        });
        const result = { event: eventType, templateId, accessReleased: plan.access.released, accessReasons: plan.access.reasons, applied: { add: plan.add, remove: plan.remove }, provider: applied.state };
        await operationalDatabase.query(`UPDATE communication_auto_action_events SET state = 'APPLIED', result = $2::jsonb, processed_at = clock_timestamp() WHERE event_key = $1`, [eventKey, JSON.stringify(result)]);
        return sendJson(response, 200, { accepted: true, duplicate: false, eventKey, ...result });
      }
      if (request.method === 'POST' && url.pathname === '/api/v1/webhooks/beds24') {
        const suppliedSecret = request.headers['x-beds24-webhook-secret'] ?? url.searchParams.get('secret');
        if (!beds24WebhookSecret || !secretMatches(String(suppliedSecret ?? ''), beds24WebhookSecret)) throw new AuthError('NOT_FOUND', 404);
        if (!beds24Client || !beds24WriteClient) throw new AuthError('NOT_FOUND', 404);
        const body = await bodyJson(request);
        const bookingId = body?.id ?? body?.bookingId ?? body?.bookid;
        if (!/^\d{1,16}$/.test(String(bookingId ?? ''))) throw new AuthError('INVALID_BOOKING_ID', 400);
        const observed = await beds24Client.readBookingForCommunication(bookingId);
        if (observed.state !== 'fresh' || !observed.data) return sendJson(response, 202, { accepted: true, state: observed.state, reason: observed.reason ?? 'provider_read_failed' });
        const plan = buildBeds24InfoCodePlan(observed.data);
        const result = await beds24WriteClient.applyInfoCodePlan({
          bookingId,
          currentInfoItems: observed.data.infoItems,
          addCodes: plan.add,
          removeCodes: plan.remove,
          commandId: `communication:${bookingId}:${observed.data.modifiedTime}`,
        });
        return sendJson(response, 200, {
          accepted: true,
          event: mapBeds24WebhookToCommunicationEvent(body),
          state: observed.state,
          accessReleased: plan.access.released,
          accessReasons: plan.access.reasons,
          applied: { add: plan.add, remove: plan.remove },
          provider: result.state,
        });
      }
      assertBrowserRequest(request, origin);
      const ipAddress = request.socket.remoteAddress ?? 'unknown';

      if (!ownerHost && (OWNER_ONLY_ROUTES.has(routePath) || ownerExceptionReviewRoute)) throw new AuthError('NOT_FOUND', 404);

      if (ownerHost) {
        const ownerApiAllowed = (request.method === 'POST' && ([
          '/api/v1/auth/owner/password',
          '/owner/mfa/verify',
          '/api/v1/owner/content/welcome/publish',
          '/api/v1/owner/content/welcome/rollback',
          '/api/v1/owner/beds24/sync',
          ...(ownerExceptionReviewRoute ? [routePath] : []),
          '/owner/high-impact',
          '/api/v1/auth/customer/logout',
        ].includes(routePath) || ownerExceptionReviewRoute)) || (request.method === 'GET' && [
          '/api/v1/owner/operations',
          '/api/v1/owner/reservations',
          '/api/v1/owner/calendar',
          '/api/v1/owner/continuity/export',
          '/api/v1/owner/beds24/status',
          '/api/v1/owner/beds24/sync',
          '/api/v1/owner/beds24/commands',
          '/api/v1/owner/content/welcome',
        ].includes(routePath));
        const staticAllowed = ['GET', 'HEAD'].includes(request.method)
          && !API_PREFIXES.some((prefix) => url.pathname.startsWith(prefix));
        const healthAllowed = request.method === 'GET' && url.pathname === '/health';
        if (!ownerApiAllowed && !staticAllowed && !healthAllowed) throw new AuthError('NOT_FOUND', 404);
      }

      if (request.method === 'GET' && url.pathname === '/health') return sendJson(response, 200, { ok: true, mode: 'm1-walking-skeleton', configurationSource, operationalStore });
      if (request.method === 'GET' && routePath === '/api/v1/availability') {
        const from = url.searchParams.get('from');
        const to = url.searchParams.get('to');
        const localDemo = capabilityMatches(request.headers['x-demo-mail-key'], demoMailKey);
        if (beds24Client && !localDemo) return sendJson(response, 200, await beds24AvailabilityProjection(beds24Client, from, to, url.searchParams.get('view') === 'month'));
        const projection = availabilityProjection(from, to);
        const unavailable = bookingDemoService.unavailableNights(from, to);
        for (const night of projection.nights) {
          if (unavailable[night.date]) {
            night.status = 'UNAVAILABLE';
            night.reasonCode = unavailable[night.date];
          }
        }
        return sendJson(response, 200, projection);
      }
      if (request.method === 'POST' && routePath === '/api/v1/quotes') {
        const body = await bodyJson(request);
        const localDemo = capabilityMatches(request.headers['x-demo-mail-key'], demoMailKey);
        if (beds24Client && (!localDemo || mergedStagingDemo)) return sendJson(response, 200, await beds24QuoteProjection(beds24Client, body, bookingDemoService.maxGuests, mergedStagingDemo));
        return sendJson(response, 200, quoteProjection(body));
      }
      if (request.method === 'POST' && routePath === '/api/v1/auth/customer/otp/start') {
        const body = await bodyJson(request);
        return sendJson(response, 202, await (postgresGuestService ?? service).startOtp(body.email, ipAddress));
      }
      if (request.method === 'POST' && routePath === '/api/v1/auth/customer/otp/complete') {
        const body = await bodyJson(request);
        const session = await (postgresGuestService ?? service).verifyOtp(body.email, body.code, { ipAddress, deviceLabel: body.deviceLabel });
        if (!session) return sendJson(response, 401, GENERIC_VERIFY_FAILURE);
        const authenticated = await (postgresGuestService ?? service).authenticate(session.token, { touch: false });
        if (authenticated.role === 'owner') {
          await (postgresGuestService ?? service).logout(authenticated);
          return sendJson(response, 401, GENERIC_VERIFY_FAILURE);
        }
        const workspace = authenticated.role === 'owner' ? 'owner' : 'guest';
        return sendJson(response, 200, { ok: true, csrfToken: session.csrfToken, workspace }, { 'Set-Cookie': sessionCookie({ token: session.token }) });
      }
      if (request.method === 'POST' && routePath === '/api/v1/auth/owner/password') {
        const body = await bodyJson(request);
        try {
          const session = await (postgresOwnerAuth ?? service).authenticateOwnerPassword(body.email, body.password, { ipAddress, deviceLabel: body.deviceLabel });
          return sendJson(response, 200, { ok: true, csrfToken: session.csrfToken }, { 'Set-Cookie': sessionCookie({ token: session.token }) });
        } catch (error) {
          if (error instanceof AuthError && error.code === 'OWNER_LOGIN_FAILED') {
            return sendJson(response, 401, { code: 'OWNER_LOGIN_FAILED', message: 'Owner credentials could not be verified.' });
          }
          throw error;
        }
      }
      if (request.method === 'POST' && url.pathname === '/__test/checkout/flows') {
        if (!capabilityMatches(request.headers['x-demo-mail-key'], demoMailKey)) throw new AuthError('NOT_FOUND', 404);
        const body = await bodyJson(request);
        if (postgresBookingFlowService) return sendJson(response, 201, await postgresBookingFlowService.createFlow({
          guestEmail: body.bookerEmail ?? null, guestFirstName: body.bookerFirstName ?? null,
          guestLastName: body.bookerLastName ?? null, guestPhone: body.bookerPhone ?? null,
          guestNationality: body.bookerNationality ?? null, travellerNames: body.travellerNames ?? [],
        }));
        return sendJson(response, 201, bookingDemoService.createFlow({
          bookerEmail: body.bookerEmail ?? null,
          bookerFirstName: body.bookerFirstName ?? null,
          bookerLastName: body.bookerLastName ?? null,
          bookerPhone: body.bookerPhone ?? null,
          bookerNationality: body.bookerNationality ?? null,
          travellerNames: body.travellerNames ?? [],
        }));
      }
      const demoQuoteRoute = url.pathname.match(/^\/__test\/checkout\/flows\/([0-9a-f-]{36})\/quotes$/i);
      if (demoQuoteRoute && request.method === 'POST') {
        if (!capabilityMatches(request.headers['x-demo-mail-key'], demoMailKey)) throw new AuthError('NOT_FOUND', 404);
        const body = await bodyJson(request);
        if (postgresBookingFlowService) return sendJson(response, 201, await postgresBookingFlowService.createQuote(decodePathSegment(demoQuoteRoute[1]), body));
        const quote = bookingDemoService.createQuote(decodePathSegment(demoQuoteRoute[1]), body);
        return sendJson(response, 201, quote);
      }
      const demoHoldCreateRoute = url.pathname.match(/^\/__test\/checkout\/flows\/([0-9a-f-]{36})\/holds$/i);
      if (demoHoldCreateRoute && request.method === 'POST') {
        if (!capabilityMatches(request.headers['x-demo-mail-key'], demoMailKey)) throw new AuthError('NOT_FOUND', 404);
        const body = await bodyJson(request);
        if (postgresBookingFlowService) return sendJson(response, 201, await postgresBookingFlowService.createHold(decodePathSegment(demoHoldCreateRoute[1]), body.quoteId, request.headers['idempotency-key']));
        const hold = bookingDemoService.createHold(
          decodePathSegment(demoHoldCreateRoute[1]), body.quoteId, request.headers['idempotency-key'],
        );
        return sendJson(response, 201, bookingHoldView(hold));
      }
      const stripeSessionRoute = url.pathname.match(/^\/__test\/checkout\/flows\/([0-9a-f-]{36})\/holds\/([0-9a-f-]{36})\/stripe-session$/i);
      if (request.method === 'POST' && stripeSessionRoute) {
        if (!capabilityMatches(request.headers['x-demo-mail-key'], demoMailKey)) throw new AuthError('NOT_FOUND', 404);
        if (!postgresStripeBookingService && !stripeTestBookingService) throw new AuthError('NOT_FOUND', 404);
        const result = await (postgresStripeBookingService ?? stripeTestBookingService).startCheckout(
          decodePathSegment(stripeSessionRoute[1]), decodePathSegment(stripeSessionRoute[2]),
        );
        return sendJson(response, 200, result);
      }
      const stripeAttemptRoute = url.pathname.match(/^\/__test\/stripe\/attempts\/([0-9a-f-]{36})$/i);
      if (request.method === 'GET' && stripeAttemptRoute) {
        if (!capabilityMatches(request.headers['x-demo-mail-key'], demoMailKey)) throw new AuthError('NOT_FOUND', 404);
        if (!postgresStripeBookingService && !stripeTestBookingService) throw new AuthError('NOT_FOUND', 404);
        return sendJson(response, 200, await (postgresStripeBookingService ?? stripeTestBookingService).getAttemptStatus(decodePathSegment(stripeAttemptRoute[1])));
      }
      const demoHoldRoute = url.pathname.match(/^\/__test\/checkout\/flows\/([0-9a-f-]{36})\/holds\/([0-9a-f-]{36})(?:\/(payment-events))?$/i);
      if (demoHoldRoute && request.method === 'GET' && !demoHoldRoute[3]) {
        if (!capabilityMatches(request.headers['x-demo-mail-key'], demoMailKey)) throw new AuthError('NOT_FOUND', 404);
        if (postgresBookingFlowService) return sendJson(response, 200, await postgresBookingFlowService.getHold(decodePathSegment(demoHoldRoute[1]), decodePathSegment(demoHoldRoute[2])));
        return sendJson(response, 200, bookingHoldView(bookingDemoService.getHold(decodePathSegment(demoHoldRoute[1]), decodePathSegment(demoHoldRoute[2]))));
      }
      if (demoHoldRoute && request.method === 'POST' && demoHoldRoute[3]) {
        if (!capabilityMatches(request.headers['x-demo-mail-key'], demoMailKey)) throw new AuthError('NOT_FOUND', 404);
        const body = await bodyJson(request);
        if (postgresBookingFlowService) return sendJson(response, 200, await postgresBookingFlowService.appendSimulatedPaymentEvent(
          decodePathSegment(demoHoldRoute[1]), decodePathSegment(demoHoldRoute[2]), body,
        ));
        return sendJson(response, 200, bookingHoldView(bookingDemoService.appendSimulatedPaymentEvent(
          decodePathSegment(demoHoldRoute[1]), decodePathSegment(demoHoldRoute[2]), body,
        )));
      }
      if (request.method === 'POST' && url.pathname === '/api/v1/shared-invites/redeem') {
        const body = await bodyJson(request);
        return sendJson(response, 200, await (postgresGuestService && !ownerHost ? postgresGuestService : service).redeemTravelerInvite(body.token));
      }

      if (request.method === 'GET' || request.method === 'HEAD') {
        if (!API_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
          return await serveStatic(request, response, url, publicDirectory, demoMailKey, ownerHost, Boolean(postgresStripeBookingService ?? stripeTestBookingService), bookingDemoService.maxGuests, mergedStagingDemo, stripeTestAllowRealEmail);
        }
      }

      const guestService = ownerHost ? (postgresOwnerAuth ?? service) : (postgresGuestService ?? service);
      const ownerService = ownerHost ? (postgresOwnerAuth ?? service) : service;
      const session = await guestService.authenticate(readSessionCookie(request.headers.cookie));
      if (UNSAFE.has(request.method)) await guestService.assertCsrf(session, request.headers['x-csrf-token']);
      if (request.method === 'GET' && routePath === '/api/v1/me/reservations') {
        return sendJson(response, 200, { reservations: await guestService.reservationHistory(session) });
      }
      const stayRequestRoute = routePath.match(/^\/api\/v1\/me\/reservations\/([^/]+)\/requests$/);
      if (request.method === 'GET' && stayRequestRoute) {
        return sendJson(response, 200, await guestService.customerStayRequestsProjection(session, decodePathSegment(stayRequestRoute[1])));
      }
      if (request.method === 'POST' && stayRequestRoute) {
        const body = await bodyJson(request);
        return sendJson(response, 201, await guestService.createStayRequest(session, decodePathSegment(stayRequestRoute[1]), body));
      }
      const inviteRoute = routePath.match(/^\/api\/v1\/me\/reservations\/([^/]+)\/traveler-invites$/);
      if (request.method === 'GET' && inviteRoute) {
        return sendJson(response, 200, await guestService.customerTravelerInvitesProjection(session, decodePathSegment(inviteRoute[1])));
      }
      if (request.method === 'POST' && inviteRoute) {
        const body = await bodyJson(request);
        return sendJson(response, 201, await guestService.createTravelerInvite(session, decodePathSegment(inviteRoute[1]), body));
      }
      const inviteRevokeRoute = routePath.match(/^\/api\/v1\/me\/traveler-invites\/([^/]+)\/revoke$/);
      if (request.method === 'POST' && inviteRevokeRoute) {
        return sendJson(response, 200, await guestService.revokeTravelerInvite(session, decodePathSegment(inviteRevokeRoute[1])));
      }
      if (request.method === 'GET' && routePath === '/api/v1/me/privacy') {
        return sendJson(response, 200, await guestService.privacyProjection(session));
      }
      if (request.method === 'POST' && routePath === '/api/v1/me/privacy-requests') {
        const body = await bodyJson(request);
        return sendJson(response, 201, await guestService.requestPrivacyAction(session, body.kind));
      }
      if (request.method === 'GET' && routePath === '/api/v1/me/privacy/export') {
        return sendJson(response, 200, await guestService.customerDataExport(session), {
          'Content-Disposition': 'attachment; filename="chez-nours-data-export.json"',
        });
      }
      const policeFormsRoute = routePath.match(/^\/api\/v1\/me\/reservations\/([^/]+)\/police-forms$/);
      if (request.method === 'GET' && policeFormsRoute) {
        return sendJson(response, 200, await guestService.customerPoliceFormsProjection(session, decodePathSegment(policeFormsRoute[1])));
      }
      const policeFormSubmitRoute = routePath.match(/^\/api\/v1\/me\/reservations\/([^/]+)\/police-forms\/([1-9]\d*)$/);
      if (request.method === 'POST' && policeFormSubmitRoute) {
        const body = await bodyJson(request);
        return sendJson(response, 200, await guestService.submitPoliceForm(
          session, decodePathSegment(policeFormSubmitRoute[1]), Number(policeFormSubmitRoute[2]), body,
        ));
      }
      const specimenCreateRoute = routePath.match(/^\/api\/v1\/me\/reservations\/([^/]+)\/documents\/specimen$/);
      if (request.method === 'POST' && specimenCreateRoute) {
        const reservationId = decodePathSegment(specimenCreateRoute[1]);
        const body = await bodyJson(request);
        return sendJson(response, 200, await guestService.createStayConfirmationSpecimen(session, reservationId, body.locale));
      }
      const financialDocumentsRoute = routePath.match(/^\/api\/v1\/me\/reservations\/([^/]+)\/financial-documents$/);
      if (request.method === 'GET' && financialDocumentsRoute) {
        return sendJson(response, 200, await guestService.reservationFinancialDocuments(session, decodePathSegment(financialDocumentsRoute[1])));
      }
      const customerWelcomeRoute = routePath.match(/^\/api\/v1\/me\/reservations\/([^/]+)\/welcome$/);
      if (request.method === 'GET' && customerWelcomeRoute) {
        const reservationId = decodePathSegment(customerWelcomeRoute[1]);
        const demoState = url.searchParams.get('demoState');
        if (demoState && demoState !== 'released') throw new AuthError('INVALID_DEMO_STATE', 400);
        const forceRelease = demoState === 'released'
          && capabilityMatches(request.headers['x-demo-mail-key'], demoMailKey);
        if (demoState === 'released' && !forceRelease) throw new AuthError('NOT_FOUND', 404);
        return sendJson(response, 200, await guestService.customerWelcomeProjection(
          session, reservationId, url.searchParams.get('locale'), { forceRelease },
        ));
      }
      const specimenDownloadRoute = routePath.match(/^\/api\/v1\/me\/reservations\/([^/]+)\/documents\/([^/]+)$/);
      if (request.method === 'GET' && specimenDownloadRoute) {
        const reservationId = decodePathSegment(specimenDownloadRoute[1]);
        const documentId = decodePathSegment(specimenDownloadRoute[2]);
        const specimen = await guestService.getStayConfirmationSpecimen(session, reservationId, documentId);
        const filename = `stay-specimen-${specimen.locale}-${specimen.sequence}.html`;
        return sendHtmlAttachment(response, 200, specimen.html, filename);
      }
      if (request.method === 'GET' && routePath === '/api/v1/owner/operations') {
        const operations = await ownerService.ownerOperationsProjection(session);
        const currentInventory = bookingDemoService.ownerOperationsSnapshot();
        const stripeOperations = stripeTestBookingService?.ownerOperationsSnapshot()
          ?? { stripeTestAttempts: [], stripeTestExceptions: [] };
        return sendJson(response, 200, { ...operations, ...currentInventory, ...stripeOperations });
      }
      if (request.method === 'GET' && routePath === '/api/v1/owner/reservations') {
        return sendJson(response, 200, await ownerService.ownerReservationsProjection(session, url.searchParams.get('search')));
      }
      const ownerReservationDetailRoute = routePath.match(/^\/api\/v1\/owner\/reservations\/([^/]+)$/);
      if (request.method === 'GET' && ownerReservationDetailRoute) {
        return sendJson(response, 200, await ownerService.ownerReservationDetailProjection(session, decodePathSegment(ownerReservationDetailRoute[1])));
      }
      if (request.method === 'GET' && routePath === '/api/v1/owner/stay-requests') {
        return sendJson(response, 200, await ownerService.ownerStayRequestsProjection(session));
      }
      const ownerStayRequestRoute = routePath.match(/^\/api\/v1\/owner\/stay-requests\/([^/]+)\/review$/);
      if (request.method === 'POST' && ownerStayRequestRoute) {
        const body = await bodyJson(request);
        return sendJson(response, 200, await ownerService.reviewStayRequest(session, decodePathSegment(ownerStayRequestRoute[1]), body));
      }
      if (request.method === 'GET' && routePath === '/api/v1/owner/alerts') {
        return sendJson(response, 200, await ownerService.ownerAlertsProjection(session));
      }
      const ownerAlertRoute = routePath.match(/^\/api\/v1\/owner\/alerts\/([^/]+)\/(acknowledge|resolve)$/);
      if (request.method === 'POST' && ownerAlertRoute) {
        return sendJson(response, 200, await ownerService.acknowledgeOwnerAlert(session, decodePathSegment(ownerAlertRoute[1]), { resolve: ownerAlertRoute[2] === 'resolve' }));
      }
      if (request.method === 'GET' && routePath === '/api/v1/owner/beds24/status') {
        await ownerService.assertOwnerWelcomeAccess(session, { fresh: true });
        if (!beds24Client) return sendJson(response, 200, { configured: false, state: 'not_configured' });
        const today = new Date();
        const date = (offset) => {
          const value = new Date(today);
          value.setUTCDate(value.getUTCDate() + offset);
          return value.toISOString().slice(0, 10);
        };
        const arrival = date(1);
        const departure = date(3);
        const modifiedFrom = new Date(Date.now() - 30 * 86400000).toISOString().replace(/\.\d{3}Z$/, 'Z');
        const modifiedTo = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
        const [identity, availability, offers, bookings, content] = await Promise.all([
          beds24Client.readPropertyRoomIdentity(),
          beds24Client.readAvailability({ arrival, departure }),
          beds24Client.readOffers({ arrival, departure, numAdults: 2, numChildren: 0 }),
          beds24Client.readBookings({ modifiedFrom, modifiedTo, status: ['confirmed', 'request', 'new', 'cancelled', 'black', 'inquiry'] }),
          typeof beds24Client.readPropertyContentProjection === 'function'
            ? beds24Client.readPropertyContentProjection()
            : Promise.resolve({ state: 'unknown', reason: 'content_reader_unavailable' }),
        ]);
        return sendJson(response, 200, {
          configured: true,
          identityMatched: Boolean(identity?.property && identity?.room),
          availability: { state: availability.state, reason: availability.reason ?? null, nights: availability.data?.availability ? Object.keys(availability.data.availability).length : 0 },
          offers: { state: offers.state, reason: offers.reason ?? null, count: offers.data?.offers?.length ?? 0 },
          bookings: { state: bookings.state, reason: bookings.reason ?? null, count: bookings.data?.records?.length ?? 0 },
          content: { state: content.state, reason: content.reason ?? null, available: Boolean(content.data) },
        });
      }
      if (request.method === 'GET' && routePath === '/api/v1/owner/beds24/commands') {
        await ownerService.assertOwnerWelcomeAccess(session, { fresh: true });
        if (postgresOperationalDatabase) {
          const result = await postgresOperationalDatabase.query(
            `SELECT outbox_id, aggregate_id, payload, state, attempts, last_error, updated_at
             FROM application_outbox WHERE topic = 'beds24.booking.create' ORDER BY updated_at DESC LIMIT 200`,
          );
          return sendJson(response, 200, { configured: true, commands: result.rows.map((row) => ({
            commandId: row.outbox_id,
            bookingId: row.aggregate_id,
            operation: 'CREATE_BOOKING',
            state: row.state,
            attempts: row.attempts,
            providerBookingId: row.payload?.providerBookingId ?? null,
            lastError: row.last_error,
            updatedAt: row.updated_at,
          })) });
        }
        if (!beds24SyncDb) return sendJson(response, 200, { configured: false, commands: [] });
        const commands = listChannelCommands(beds24SyncDb).map((command) => ({
          commandId: command.commandId,
          holdId: command.holdId,
          operation: command.operation,
          arrival: command.arrival,
          departure: command.departure,
          state: command.state,
          attempts: command.attempts,
          providerBookingId: command.providerBookingId,
          lastError: command.lastError,
          updatedAt: command.updatedAt,
          observedAt: command.observedAt,
        }));
        return sendJson(response, 200, { configured: true, commands });
      }
      if (request.method === 'GET' && routePath === '/api/v1/owner/calendar') {
        await ownerService.assertOwnerWelcomeAccess(session, { fresh: true });
        if (postgresOperationalDatabase) return sendJson(response, 200, projectOwnerCalendar(await postgresOwnerCalendarData(postgresOperationalDatabase)));
        const operations = await ownerService.ownerOperationsProjection(session);
        const syncState = beds24SyncDb ? readBeds24SyncState(beds24SyncDb) : null;
        const channelState = syncState?.cursor ? 'fresh' : 'unknown';
        const calendar = projectOwnerCalendar({
          localReservations: operations.reservations,
          localHolds: operations.holds,
          beds24Reservations: syncState?.reservations ?? [],
          channelState,
        });
        return sendJson(response, 200, calendar);
      }
      if (request.method === 'GET' && routePath === '/api/v1/owner/continuity/export') {
        await ownerService.assertOwnerWelcomeAccess(session, { fresh: true });
        if (postgresOperationalDatabase) {
          const calendar = projectOwnerCalendar(await postgresOwnerCalendarData(postgresOperationalDatabase));
          return sendJson(response, 200, {
            generatedAt: calendar.generatedAt,
            sourcePolicy: calendar.sourcePolicy,
            state: calendar.state,
            salesState: calendar.salesState,
            channel: calendar.channel,
            counts: { calendarItems: calendar.items.length, conflicts: calendar.conflicts.length, openAlerts: 0, syncReservations: calendar.items.filter((item) => String(item.id).startsWith('beds24-')).length },
          });
        }
        const syncState = beds24SyncDb ? readBeds24SyncState(beds24SyncDb) : null;
        const operations = await ownerService.ownerOperationsProjection(session);
        const calendar = projectOwnerCalendar({
          localReservations: operations.reservations,
          localHolds: operations.holds,
          beds24Reservations: syncState?.reservations ?? [],
          channelState: syncState?.cursor ? 'fresh' : 'unknown',
        });
        return sendJson(response, 200, {
          generatedAt: calendar.generatedAt,
          sourcePolicy: calendar.sourcePolicy,
          state: calendar.state,
          salesState: calendar.salesState,
          channel: calendar.channel,
          counts: {
            calendarItems: calendar.items.length,
            conflicts: calendar.conflicts.length,
            openAlerts: (await ownerService.ownerAlertsProjection(session)).alerts.filter((alert) => alert.status !== 'RESOLVED').length,
            syncReservations: syncState?.reservations.length ?? 0,
          },
          // Export is intentionally evidence-only: no guests, provider payloads or secrets.
        });
      }
      if ((request.method === 'GET' || request.method === 'POST') && routePath === '/api/v1/owner/beds24/sync') {
        await ownerService.assertOwnerWelcomeAccess(session, { fresh: true });
        if (postgresOperationalDatabase && postgresBeds24SyncWorker) {
          if (request.method === 'POST') {
            return sendJson(response, 200, await postgresBeds24SyncWorker.runOnce());
          }
          const state = (await postgresOperationalDatabase.query(`SELECT cursor FROM provider_sync_state WHERE provider = 'beds24'`)).rows[0] ?? null;
          const reservations = await postgresOperationalDatabase.query(`SELECT count(*)::int AS count FROM provider_reservations WHERE provider = 'beds24'`);
          const conflicts = await postgresOperationalDatabase.query(`SELECT count(*)::int AS count FROM provider_sync_conflicts WHERE provider = 'beds24' AND created_at > clock_timestamp() - interval '30 days'`);
          return sendJson(response, 200, { configured: true, cursor: state?.cursor ? { updatedAt: state.cursor } : null, reservations: reservations.rows[0]?.count ?? 0, inbox: {}, outbox: {}, conflicts: { count: conflicts.rows[0]?.count ?? 0, lastReason: null } });
        }
        if (!beds24Client || !beds24SyncDb) throw new AuthError('NOT_FOUND', 404);
        if (request.method === 'GET') {
          const state = readBeds24SyncState(beds24SyncDb);
          const conflictRows = state.inbox.filter((row) => row.state === 'CONFLICT');
          return sendJson(response, 200, {
            configured: true,
            cursor: state.cursor ? { updatedAt: state.cursor.updatedAt } : null,
            reservations: state.reservations.length,
            inbox: state.inbox.reduce((summary, row) => ({ ...summary, [row.state]: (summary[row.state] ?? 0) + 1 }), {}),
            outbox: state.outbox.reduce((summary, row) => ({ ...summary, [row.state]: (summary[row.state] ?? 0) + 1 }), {}),
            conflicts: { count: conflictRows.length, lastReason: conflictRows.at(-1)?.errorCode ?? null },
          });
        }
        const now = new Date();
        const modifiedTo = now.toISOString().replace(/\.\d{3}Z$/, 'Z');
        const modifiedFrom = new Date(now.getTime() - 30 * 86400000).toISOString().replace(/\.\d{3}Z$/, 'Z');
        const observed = await beds24Client.readBookings({ modifiedFrom, modifiedTo, status: ['confirmed', 'request', 'new', 'cancelled', 'black', 'inquiry'] });
        if (observed.state !== 'fresh') return sendJson(response, 200, { state: observed.state, reason: observed.reason ?? 'provider_observation_unknown', decisions: 0, conflicts: 0 });
        const sync = projectBeds24ReservationSync({ records: observed.data.records, mapping: { propertyId: beds24Client.propertyId, roomId: beds24Client.roomId } });
        if (sync.state !== 'fresh') return sendJson(response, 200, { state: sync.state, reason: sync.reason ?? 'reservation_sync_unknown', decisions: 0, conflicts: sync.conflicts?.length ?? 0 });
        const plan = persistBeds24ReservationSync({ db: beds24SyncDb, cursor: modifiedTo, sync, observedAt: modifiedTo, localReservations: localOccupancySnapshot(beds24SyncDb) });
        return sendJson(response, 200, { state: plan.state, reason: plan.reason ?? null, decisions: plan.decisions.length, conflicts: plan.conflicts.length, cursorUpdatedAt: modifiedTo });
      }
      const stripeExceptionReviewRoute = routePath.match(/^\/api\/v1\/owner\/stripe-exceptions\/([0-9a-f-]{36})\/review$/i);
      if (request.method === 'POST' && stripeExceptionReviewRoute) {
        await ownerService.assertOwnerWelcomeAccess(session, { fresh: true });
        if (!stripeTestBookingService) throw new AuthError('NOT_FOUND', 404);
        const body = await bodyJson(request);
        const result = stripeTestBookingService.reviewUnlinkedEventException(
          decodePathSegment(stripeExceptionReviewRoute[1]), session.customer_id, body.note,
        );
        return sendJson(response, 200, result);
      }
      if (request.method === 'GET' && routePath === '/api/v1/owner/content/welcome') {
        return sendJson(response, 200, await ownerService.ownerWelcomeContentProjection(session));
      }
      const ownerCopyRoute = routePath.match(/^\/api\/v1\/owner\/content\/([a-z0-9][a-z0-9._-]{0,79})$/);
      if (request.method === 'GET' && ownerCopyRoute) {
        return sendJson(response, 200, await ownerService.ownerSiteCopyProjection(session, ownerCopyRoute[1]));
      }
      const ownerCopyPublishRoute = routePath.match(/^\/api\/v1\/owner\/content\/([a-z0-9][a-z0-9._-]{0,79})\/publish$/);
      if (request.method === 'POST' && ownerCopyPublishRoute) {
        const body = await bodyJson(request);
        return sendJson(response, 200, await ownerService.publishOwnerSiteCopy(
          session, ownerCopyPublishRoute[1], body.expectedVersion, body.content,
        ));
      }
      if (request.method === 'GET' && routePath === '/api/v1/owner/police-forms') {
        return sendJson(response, 200, await ownerService.ownerPoliceFormsProjection(session));
      }
      if (request.method === 'GET' && routePath === '/api/v1/owner/privacy-requests') {
        return sendJson(response, 200, await ownerService.ownerPrivacyRequestsProjection(session));
      }
      const ownerPrivacyRoute = routePath.match(/^\/api\/v1\/owner\/privacy-requests\/([^/]+)\/review$/);
      if (request.method === 'POST' && ownerPrivacyRoute) {
        const body = await bodyJson(request);
        return sendJson(response, 200, await ownerService.reviewPrivacyRequest(session, decodePathSegment(ownerPrivacyRoute[1]), body));
      }
      if (request.method === 'GET' && routePath === '/api/v1/owner/stay-policy') {
        return sendJson(response, 200, await ownerService.ownerStayPolicyProjection(session));
      }
      if (request.method === 'POST' && routePath === '/api/v1/owner/stay-policy') {
        const body = await bodyJson(request);
        return sendJson(response, 200, await ownerService.updateStayPolicyConfig(session, body));
      }
      const ownerPoliceFormRoute = routePath.match(/^\/api\/v1\/owner\/reservations\/([^/]+)\/police-forms\/([1-9]\d*)\/validate$/);
      if (request.method === 'POST' && ownerPoliceFormRoute) {
        return sendJson(response, 200, await ownerService.validatePoliceForm(
          session, decodePathSegment(ownerPoliceFormRoute[1]), Number(ownerPoliceFormRoute[2]),
        ));
      }
      if (request.method === 'POST' && routePath === '/api/v1/owner/content/welcome/publish') {
        const body = await bodyJson(request);
        const snapshot = await ownerService.publishOwnerWelcomeContent(session, body.expectedVersion, body.content);
        return sendJson(response, 200, snapshot);
      }
      if (request.method === 'POST' && routePath === '/api/v1/owner/content/welcome/rollback') {
        const body = await bodyJson(request);
        const snapshot = await ownerService.rollbackOwnerWelcomeContent(session, body.expectedVersion, body.targetVersion);
        return sendJson(response, 200, snapshot);
      }
      if (request.method === 'GET' && routePath === '/api/v1/me/sessions') return sendJson(response, 200, { sessions: await guestService.listSessions(session) });
      if (request.method === 'POST' && routePath === '/auth/session/rotate') {
        const rotated = await guestService.rotateSession(session);
        return sendJson(response, 200, { ok: true, csrfToken: rotated.csrfToken }, { 'Set-Cookie': sessionCookie({ token: rotated.token }) });
      }
      if (request.method === 'POST' && routePath === '/api/v1/auth/customer/logout') {
        await guestService.logout(session);
        return sendJson(response, 200, { ok: true }, { 'Set-Cookie': clearSessionCookie() });
      }
      const revoke = routePath.match(/^\/account\/sessions\/([^/]+)\/revoke$/);
      if (request.method === 'POST' && revoke) {
        await ownerService.revokeSession(session, decodeURIComponent(revoke[1]));
        return sendJson(response, 200, { ok: true });
      }
      const reservation = routePath.match(/^\/api\/v1\/me\/reservations\/([^/]+)$/);
      if (request.method === 'GET' && reservation) return sendJson(response, 200, await guestService.reservationProjection(session, decodeURIComponent(reservation[1])));
      if (request.method === 'POST' && routePath === '/owner/mfa/verify') {
        const body = await bodyJson(request);
        const elevated = await ownerService.verifyOwnerMfa(session, body.code);
        return sendJson(response, 200, { ok: true, csrfToken: elevated.csrfToken }, { 'Set-Cookie': sessionCookie({ token: elevated.token }) });
      }
      if (request.method === 'POST' && routePath === '/owner/high-impact') {
        const body = await bodyJson(request);
        return sendJson(response, 200, await ownerService.ownerHighImpactAction(session, body.action, body.targetId));
      }
      if (request.method === 'POST' && routePath === '/maintenance/cleanup') {
        await ownerService.ownerHighImpactAction(session, 'cleanup', 'walking-skeleton');
        return sendJson(response, 200, await ownerService.cleanup());
      }
      throw new AuthError('NOT_FOUND', 404);
    } catch (error) {
      console.error(`request failed: ${error?.code ?? error?.name ?? 'INTERNAL_ERROR'}${error?.detail ? ` ${String(error.detail).slice(0, 240)}` : ''}`);
      const knownError = error instanceof AuthError || error instanceof BookingDemoError || error instanceof StripeTestBookingError
        || error instanceof PostgresAuthError || error instanceof PostgresBookingFlowError || error instanceof PostgresStripeBookingError;
      const status = knownError ? error.status : 500;
      const code = knownError ? error.code : 'INTERNAL_ERROR';
      sendJson(response, status, { code });
    }
  });
}
