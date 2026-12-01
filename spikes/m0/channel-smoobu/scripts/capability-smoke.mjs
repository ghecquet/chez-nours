import { createHash, createHmac, randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';

const docsUrl = 'https://docs.smoobu.com/';
const apiOrigin = 'https://login.smoobu.com';
const report = { mode: 'read-only' };

function positiveInteger(value) {
  const number = Number(value);
  return /^[1-9][0-9]*$/.test(value ?? '') && Number.isSafeInteger(number) ? number : null;
}

function nonnegativeInteger(value) {
  return value === '0' ? 0 : positiveInteger(value);
}

function dateFromNow(days) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function validDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value))
    && new Date(value).toISOString().slice(0, 10) === value;
}

function encode(value) {
  return encodeURIComponent(value).replace(/[!'()*]/g, character =>
    '%' + character.charCodeAt(0).toString(16).toUpperCase());
}

async function probe({ path, query = {}, body, summarize }, credentials) {
  // Availability is a read operation with a POST body in the Smoobu API.
  const method = path === '/booking/checkApartmentAvailability' ? 'POST' : 'GET';
  const payload = body === undefined ? '' : JSON.stringify(body);
  const queryString = Object.keys(query).sort()
    .map(key => encode(key) + '=' + encode(query[key])).join('&');
  const timestamp = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  const nonce = randomUUID();
  const bodyHash = createHash('sha256').update(payload).digest('hex');
  const canonical = [method, path, queryString, timestamp, nonce, bodyHash, credentials.key].join('\n');
  const signature = createHmac('sha256', credentials.secret).update(canonical).digest('base64');
  const url = new URL(path, apiOrigin);
  url.search = queryString;
  const started = performance.now();

  try {
    const response = await fetch(url, {
      method,
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
      headers: {
        'X-API-Key': credentials.key,
        'X-Timestamp': timestamp,
        'X-Nonce': nonce,
        'X-Signature': signature,
        'Accept': 'application/json',
        'Cache-Control': 'no-cache',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: payload }),
    });
    const data = response.ok ? await response.json() : null;
    if (!response.ok) await response.body?.cancel();
    return {
      status: response.status,
      durationMs: Math.round(performance.now() - started),
      rateLimit: positiveInteger(response.headers.get('x-ratelimit-limit')),
      rateLimitRemaining: nonnegativeInteger(response.headers.get('x-ratelimit-remaining')),
      rateLimitResetUnix: positiveInteger(response.headers.get('x-ratelimit-retry-after')),
      ...(response.ok ? summarize(data) : { ok: false }),
    };
  } catch {
    return { ok: false, error: 'REQUEST_OR_RESPONSE_FAILED' };
  }
}

function summarizeBookings(data, apartmentId) {
  const rows = data?.bookings;
  const scopeMatched = Array.isArray(rows) && rows.every(row => row?.apartment?.id === apartmentId);
  if (!scopeMatched) return { ok: false, scopeMatched };
  return {
    ok: true,
    scopeMatched,
    searchedRows: rows.length,
    cancelledRows: rows.filter(row => row.type === 'cancellation').length,
    blockedRows: rows.filter(row => row['is-blocked-booking'] === true).length,
    withReference: rows.filter(row => typeof row['reference-id'] === 'string' && row['reference-id'].length > 0).length,
    complete: Number.isSafeInteger(data.page_count) && data.page_count >= 0 && data.page_count <= 1
      && data.total_items === rows.length,
  };
}

async function run(env) {
  const docs = await fetch(docsUrl, { signal: AbortSignal.timeout(10_000), redirect: 'error' });
  if (!docs.ok) {
    await docs.body?.cancel();
    report.docs = { fetched: false, status: docs.status };
    return 'DOCS_UNAVAILABLE';
  }
  const html = await docs.text();
  report.docs = {
    fetched: true,
    status: docs.status,
    expectedSectionsFound: [
      'HMAC Authentication',
      '/booking/checkApartmentAvailability',
      'modifiedFrom',
      'showCancellation',
    ].every(marker => html.includes(marker)),
  };
  if (!report.docs.expectedSectionsFound) return 'DOCS_CHANGED';
  if (process.argv.includes('--docs-only')) return;

  const credentials = { key: env.SMOOBU_API_KEY, secret: env.SMOOBU_API_SECRET };
  const apartmentId = positiveInteger(env.SMOOBU_TRIAL_APARTMENT_ID);
  const customerId = positiveInteger(env.SMOOBU_TRIAL_CUSTOMER_ID);
  if (!credentials.key || !credentials.secret || !apartmentId || !customerId
      || env.CHANNEL_TRIAL_ACCOUNT_CONFIRMED !== 'true'
      || env.CHANNEL_NO_LIVE_OTA_CONFIRMED !== 'true') {
    return 'ISOLATED_TRIAL_CONFIGURATION_REQUIRED';
  }

  const arrival = env.SMOOBU_TRIAL_ARRIVAL ?? dateFromNow(60);
  const departure = env.SMOOBU_TRIAL_DEPARTURE ?? dateFromNow(62);
  const modifiedFrom = env.SMOOBU_TRIAL_MODIFIED_FROM ?? dateFromNow(-1);
  const modifiedTo = env.SMOOBU_TRIAL_MODIFIED_TO ?? dateFromNow(0);
  if (![arrival, departure, modifiedFrom, modifiedTo].every(validDate)
      || arrival >= departure || Date.parse(departure) - Date.parse(arrival) > 31 * 86_400_000
      || modifiedFrom > modifiedTo) return 'INVALID_TRIAL_DATES';

  const propertyStarted = performance.now();
  report.property = await probe({
    path: '/api/apartments/' + apartmentId,
    summarize: data => ({
      ok: typeof data?.timeZone === 'string' && typeof data?.currency === 'string',
      hasOccupancy: Number.isInteger(data?.rooms?.maxOccupancy),
      hasAmenities: Array.isArray(data?.equipments),
    }),
  }, credentials);
  if (!report.property.ok) return 'PROPERTY_PREFLIGHT_FAILED';

  const now = performance.now();
  report.availabilityAndQuote = await probe({
    path: '/booking/checkApartmentAvailability',
    body: { arrivalDate: arrival, departureDate: departure, apartments: [apartmentId], customerId, guests: 2 },
    summarize: data => {
      const availableIds = data?.availableApartments;
      const scopeMatched = Array.isArray(availableIds) && availableIds.every(id => id === apartmentId);
      const available = scopeMatched && availableIds.includes(apartmentId);
      const quote = data?.prices?.[apartmentId];
      const quotePresent = available && Number.isFinite(quote?.price) && quote.price > 0
        && typeof quote.currency === 'string' && /^[A-Z]{3}$/.test(quote.currency);
      return {
        ok: scopeMatched && (!available || quotePresent),
        available,
        quotePresent,
      };
    },
  }, credentials);
  report.qaf003 = {
    // These are elapsed times for this run. They do not measure source staleness or channel health.
    availabilityProbeWithin60s: report.availabilityAndQuote.ok && performance.now() - now <= 60_000,
    propertyReadWithin5m: performance.now() - propertyStarted <= 300_000,
    sourceObservationFreshness: 'UNKNOWN',
    providerHealthFreshness: 'UNKNOWN',
    blockAcknowledgement: 'UNKNOWN',
    recurringReconciliation: 'UNKNOWN',
  };

  report.rates = await probe({
    path: '/api/rates',
    query: { 'apartments[]': apartmentId, start_date: arrival, end_date: departure },
    summarize: data => {
      const dates = data?.data?.[apartmentId];
      const ok = dates !== null && typeof dates === 'object' && !Array.isArray(dates);
      return { ok, days: ok ? Object.keys(dates).length : 0 };
    },
  }, credentials);

  let bookingId;
  for (const [label, filter] of [
    ['bookingsDefault', {}],
    ['bookingsIncludingCancellation', { showCancellation: 'true' }],
  ]) {
    report[label] = await probe({
      path: '/api/reservations',
      query: { apartmentId, modifiedFrom, modifiedTo, page: 1, pageSize: 100, ...filter },
      summarize: data => {
        const summary = summarizeBookings(data, apartmentId);
        if (summary.ok && label === 'bookingsIncludingCancellation') {
          const sample = data.bookings.find(row => row.type === 'cancellation') ?? data.bookings[0];
          bookingId = positiveInteger(sample?.id);
        }
        return summary;
      },
    }, credentials);
  }

  if ([report.availabilityAndQuote, report.rates, report.bookingsDefault,
    report.bookingsIncludingCancellation].some(probe => !probe.ok)) return 'READ_PROBE_FAILED';
  if (!report.bookingsDefault.complete || !report.bookingsIncludingCancellation.complete) {
    return 'BOOKING_SAMPLE_INCOMPLETE';
  }
  if (!bookingId) {
    report.bookingReadBack = { state: 'UNKNOWN', reason: 'NO_SAMPLE_BOOKING' };
    return;
  }
  report.bookingReadBack = await probe({
    path: '/api/reservations/' + bookingId,
    summarize: data => {
      const ok = data?.id === bookingId && data?.apartment?.id === apartmentId;
      return ok ? {
        ok,
        cancelled: data.type === 'cancellation',
        blocked: data['is-blocked-booking'] === true,
        referencePresent: typeof data['reference-id'] === 'string' && data['reference-id'].length > 0,
      } : { ok };
    },
  }, credentials);
  if (!report.bookingReadBack.ok) return 'BOOKING_READ_BACK_FAILED';
}

try {
  const error = await run(process.env);
  if (error) {
    report.error = error;
    process.exitCode = 1;
  }
} catch {
  report.error = 'DOCS_REQUEST_FAILED';
  process.exitCode = 1;
}
report.ok = !report.error;
process.stdout.write(JSON.stringify(report, null, 2) + '\n');
