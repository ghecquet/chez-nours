import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { createSmoobuReadOnlyPricing } from '../src/read-only-pricing.mjs';
import { signedSmoobuRead, signedSmoobuRequest } from '../src/signed-read.mjs';

const [checkIn, checkOut] = process.argv.slice(2);
const { SMOOBU_API_KEY: key, SMOOBU_API_SECRET: secret } = process.env;
const journal = fileURLToPath(new URL('../../../server/.tmp/smoobu-test-booking.json', import.meta.url));

function validDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value ?? '') && Number.isFinite(Date.parse(value))
    && new Date(value).toISOString().slice(0, 10) === value;
}

async function read(path, query) {
  const response = await signedSmoobuRead({ path, query, key, secret });
  if (!response.ok) throw new Error('SMOOBU_BOOKING_READ_FAILED');
  return response.json();
}

async function run() {
  if (!key || !secret || !validDate(checkIn) || !validDate(checkOut)
      || checkIn < new Date().toISOString().slice(0, 10) || checkIn >= checkOut) {
    throw new Error('Provide trial credentials and check-in/check-out dates');
  }
  if (process.env.SMOOBU_TEST_ISOLATED !== 'true') {
    throw new Error('Verify that the Smoobu direct booking engine, OTA channels and message automations are inactive');
  }
  const apartments = (await read('/api/apartments')).apartments;
  if (!Array.isArray(apartments) || apartments.length !== 1 || apartments[0].name !== 'Chez Nours'
      || !Number.isSafeInteger(apartments[0].id)) {
    throw new Error('Could not verify the authorized Smoobu accommodation');
  }
  const apartmentId = apartments[0].id;
  const quote = await createSmoobuReadOnlyPricing({ key, secret }).readQuote({ checkIn, checkOut, guestCount: 1 });
  if (!quote.available || quote.totalMinor === null) throw new Error('Smoobu did not return a bookable price for these dates');

  const match = row => row?.apartment?.id === apartmentId && row?.arrival === checkIn && row?.departure === checkOut;
  async function listStay() {
    const listed = await read('/api/reservations', { apartmentId, from: checkIn, to: checkOut, page: 1, pageSize: 100 });
    if (!Array.isArray(listed.bookings) || !Number.isSafeInteger(listed.page_count) || listed.page_count > 1
        || listed.total_items !== listed.bookings.length || listed.bookings.some(row => row.apartment?.id !== apartmentId)) {
      throw new Error('Could not establish a complete reservation list');
    }
    return listed.bookings;
  }
  if ((await listStay()).some(row => row.type !== 'cancellation' && row.arrival < checkOut && row.departure > checkIn)) {
    throw new Error('A booking already overlaps the test dates');
  }

  const marker = 'CN-M11-TEST-' + randomUUID();
  await mkdir(dirname(journal), { recursive: true, mode: 0o700 });
  try {
    await writeFile(journal, JSON.stringify({ state: 'processing', marker, checkIn, checkOut }), { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    const prior = JSON.parse(await readFile(journal, 'utf8'));
    throw new Error('A test record already exists. Reconcile this marker in Smoobu before another create: ' + prior.marker);
  }

  const body = {
    apartmentId, arrivalDate: checkIn, departureDate: checkOut,
    channelId: 13, firstName: 'M11', lastName: 'Synthetic test',
    email: 'm11-booking-test@example.invalid', adults: 1,
    language: 'fr', price: quote.totalMinor / 100, priceStatus: 0, notice: marker,
  };
  let created;
  try {
    const response = await signedSmoobuRequest({ method: 'POST', path: '/api/reservations', body, key, secret });
    if (response.ok) created = await response.json();
  } catch { /* Reconcile after an uncertain create without repeating it. */ }
  const matches = (await listStay()).filter(row => match(row) && row.notice === marker && row.type !== 'cancellation');
  if (matches.length !== 1 || !Number.isSafeInteger(matches[0].id)
      || (created?.id !== undefined && created.id !== matches[0].id)) {
    throw new Error('Test booking is unconfirmed. Reconcile this marker in Smoobu: ' + marker);
  }
  const bookingId = matches[0].id;
  const booking = await read('/api/reservations/' + bookingId);
  if (!match(booking) || booking.notice !== marker || booking.type === 'cancellation'
      || booking['is-blocked-booking'] !== false || Math.round(booking.price * 100) !== quote.totalMinor
      || ![false, 'no'].includes(typeof booking['price-paid'] === 'string' ? booking['price-paid'].toLowerCase() : booking['price-paid'])) {
    throw new Error('Test booking read-back is unconfirmed. Reconcile this marker in Smoobu: ' + marker);
  }
  const result = { state: 'confirmed', marker, bookingId, checkIn, checkOut, totalMinor: quote.totalMinor, currency: 'EUR' };
  await writeFile(journal, JSON.stringify(result));
  console.log(JSON.stringify(result));
}

try { await run(); }
catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
