import { createBeds24ReadOnlyClientFromEnv } from '../src/read-only-client.mjs';

function dateFromNow(days) {
  const value = new Date();
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

const startDate = process.env.BEDS24_TRIAL_START_DATE || dateFromNow(60);
const endDate = process.env.BEDS24_TRIAL_END_DATE || dateFromNow(90);
const arrival = process.env.BEDS24_TRIAL_ARRIVAL || dateFromNow(60);
const departure = process.env.BEDS24_TRIAL_DEPARTURE || dateFromNow(62);

try {
  const client = createBeds24ReadOnlyClientFromEnv();
  const [identity, content, calendar, availability, offers] = await Promise.all([
    client.readPropertyRoomIdentity(),
    client.readPropertyContentProjection(),
    client.readCalendar({ startDate, endDate }),
    client.readAvailability({ arrival, departure }),
    client.readOffers({ arrival, departure, numAdults: 2, numChildren: 0 }),
  ]);
  const calendarReady = calendar.state === 'fresh';
  console.log(JSON.stringify({
    mode: 'read-only',
    identityMatched: Boolean(identity.property?.id && identity.room?.id),
    content: { state: content.state, reason: content.reason ?? null, multilingual: Boolean(content.data) },
    calendar: {
      state: calendar.state,
      reason: calendar.reason ?? null,
      readyForDailyPrices: calendarReady,
      startDate,
      endDate,
      action: calendarReady ? null : 'Configure an active daily price (price1–price16) covering the tested room/date range.',
    },
    availability: { state: availability.state, reason: availability.reason ?? null },
    offers: { state: offers.state, reason: offers.reason ?? null, count: offers.data?.offers?.length ?? 0 },
  }));
} catch (error) {
  console.error(JSON.stringify({ ok: false, error: error?.code || 'BEDS24_READ_FAILED' }));
  process.exitCode = 1;
}
