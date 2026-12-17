import { createBeds24ReadOnlyClientFromEnv } from '../src/read-only-client.mjs';

function dateFromNow(days) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function normalizedDate(value, fallback) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value || '') ? value : fallback;
}

const arrival = normalizedDate(process.env.BEDS24_TRIAL_ARRIVAL, dateFromNow(60));
const departure = normalizedDate(process.env.BEDS24_TRIAL_DEPARTURE, dateFromNow(62));
const startDate = normalizedDate(process.env.BEDS24_TRIAL_START_DATE, arrival);
const endDate = normalizedDate(process.env.BEDS24_TRIAL_END_DATE, dateFromNow(90));

try {
  const api = createBeds24ReadOnlyClientFromEnv();
  const identity = await api.readPropertyRoomIdentity();
  const calendar = await api.readCalendar({ startDate, endDate });
  const availability = await api.readAvailability({ arrival, departure });
  const offers = await api.readOffers({ arrival, departure, numAdults: 2, numChildren: 0 });
  process.stdout.write(`${JSON.stringify({
    mode: 'read-only',
    identityMatched: identity.property.id.length > 0 && identity.room.id.length > 0,
    calendar: {
      state: calendar.state,
      freshness: calendar.freshness.state,
      ...(calendar.reason ? { reason: calendar.reason } : {}),
      rows: calendar.data ? 1 : 0,
      dayEntries: calendar.data?.calendar.length ?? 0,
      startDate,
      endDate,
    },
    availability: {
      state: availability.state,
      freshness: availability.freshness.state,
      ...(availability.reason ? { reason: availability.reason } : {}),
      rows: availability.data ? 1 : 0,
      dateCount: Object.keys(availability.data?.availability ?? {}).length,
      availableCheckinDateCount: Object.values(availability.data?.availability ?? {}).filter(Boolean).length,
      stay: { arrival, departure },
    },
    offers: {
      state: offers.state,
      freshness: offers.freshness.state,
      ...(offers.reason ? { reason: offers.reason } : {}),
      rows: offers.data ? 1 : 0,
      offerCount: offers.data?.offers.length ?? 0,
      stay: { arrival, departure },
    },
  })}\n`);
} catch (error) {
  const status = Number.isInteger(error?.status) ? error.status : undefined;
  process.stderr.write(`${JSON.stringify({
    ok: false,
    error: typeof error?.code === 'string' ? error.code : 'BEDS24_READ_FAILED',
    ...(status === undefined ? {} : { status }),
  })}\n`);
  process.exitCode = 1;
}
