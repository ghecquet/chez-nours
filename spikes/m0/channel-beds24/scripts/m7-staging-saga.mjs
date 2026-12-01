import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { openDatabase } from '../../identity-local/src/database.mjs';
import { BookingDemoService } from '../../identity-local/src/booking-demo-service.mjs';
import { M7ChannelBookingService } from '../../identity-local/src/m7-channel-booking-service.mjs';
import { getChannelCommand, createChannelCommand } from '../../identity-local/src/m7-channel-command-store.mjs';
import { runCreateBlockCommand } from '../../identity-local/src/m7-provider-command-worker.mjs';
import { abortProviderStripeSaga } from '../../identity-local/src/m7-provider-stripe-saga.mjs';
import { StripeTestBookingService, STRIPE_TEST_SYNTHETIC_CUSTOMER_EMAIL } from '../../identity-local/src/stripe-test-booking-service.mjs';
import { createStripeTestAdapter, STRIPE_API_VERSION } from '../../identity-local/src/stripe-test-adapter.mjs';
import { createBeds24WriteClientFromEnv } from '../src/write-client.mjs';

if (process.env.M7_ENABLE_LIVE_SAGA !== 'true') throw new Error('M7_ENABLE_LIVE_SAGA must be true');
if (process.env.BEDS24_ENABLE_WRITES !== 'true') throw new Error('BEDS24_ENABLE_WRITES must be true');
if (!process.env.BEDS24_WRITE_REFRESH_TOKEN) throw new Error('BEDS24_WRITE_REFRESH_TOKEN is required');

const arrival = process.argv[2] ?? '2027-07-10';
const departure = process.argv[3] ?? '2027-07-13';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const Stripe = createRequire(resolve(root, 'walking-skeleton/package.json'))('stripe');
const identityRoot = resolve(root, 'spikes/m0/identity-local');
const stateDirectory = resolve(root, 'walking-skeleton/server/.tmp');
const db = openDatabase(resolve(stateDirectory, 'identity.sqlite'), resolve(identityRoot, 'migrations'));
const booking = new BookingDemoService({ db });
const channel = new M7ChannelBookingService({ db, bookingDemoService: booking, propertyId: process.env.BEDS24_PROPERTY_ID, roomId: process.env.BEDS24_ROOM_ID });
const write = createBeds24WriteClientFromEnv(process.env);
const base = process.env.BEDS24_API_BASE_URL || 'https://beds24.com/api/v2';
const accessTokens = new Map();

async function token(refreshToken = process.env.BEDS24_REFRESH_TOKEN) {
  if (accessTokens.has(refreshToken)) return accessTokens.get(refreshToken);
  const response = await fetch(`${base}/authentication/token`, { headers: { accept: 'application/json', refreshToken } });
  const body = await response.json();
  if (!response.ok || typeof body.token !== 'string') throw new Error(`beds24_token_${response.status}`);
  accessTokens.set(refreshToken, body.token);
  return body.token;
}

async function bookings({ status } = {}) {
  const url = new URL(`${base}/bookings`);
  url.searchParams.set('propertyId', process.env.BEDS24_PROPERTY_ID);
  url.searchParams.set('roomId', process.env.BEDS24_ROOM_ID);
  url.searchParams.set('arrivalFrom', arrival);
  url.searchParams.set('arrivalTo', departure);
  url.searchParams.set('includeGuests', 'false');
  url.searchParams.set('includeInvoiceItems', 'false');
  url.searchParams.set('includeInfoItems', 'false');
  if (status) url.searchParams.set('status', status);
  const response = await fetch(url, { headers: { accept: 'application/json', token: await token(process.env.BEDS24_REFRESH_TOKEN) } });
  const body = await response.json();
  if (!response.ok || body?.success === false || !Array.isArray(body?.data)) throw new Error(`beds24_bookings_${response.status}`);
  return body.data;
}

async function availability() {
  const url = new URL(`${base}/inventory/rooms/availability`);
  url.searchParams.set('propertyId', process.env.BEDS24_PROPERTY_ID);
  url.searchParams.set('roomId', process.env.BEDS24_ROOM_ID);
  url.searchParams.set('startDate', arrival);
  url.searchParams.set('endDate', departure);
  const response = await fetch(url, { headers: { accept: 'application/json', token: await token(process.env.BEDS24_REFRESH_TOKEN) } });
  const body = await response.json();
  if (!response.ok || body?.success === false || !Array.isArray(body?.data) || body.data.length !== 1) throw new Error(`beds24_availability_${response.status}`);
  return body.data[0]?.availability ?? {};
}

function exact(row, reference) {
  return row && String(row.propertyId) === String(process.env.BEDS24_PROPERTY_ID)
    && String(row.roomId) === String(process.env.BEDS24_ROOM_ID)
    && row.arrival === arrival && row.departure === departure
    && (row.reference === reference || row.apiReference === reference);
}

const provider = {
  async createBooking(command) {
    const commandId = command.commandId.replace(/^chez-nours:/, '');
    return write.createBooking({ arrival, departure, numAdults: 2, numChildren: 0, firstName: 'M7', lastName: 'Staging', email: 'm7-staging@example.invalid', country: 'FRA', commandId });
  },
  async findBookingByReference(reference) {
    const rows = (await bookings()).filter((row) => exact(row, reference));
    if (rows.length !== 1) return { state: rows.length === 0 ? 'missing' : 'ambiguous', commandId: reference };
    const row = rows[0];
    return { state: 'found', bookingId: String(row.id), commandId: reference, roomId: String(row.roomId), arrival: row.arrival, departure: row.departure, status: row.status };
  },
  async cancelBooking({ bookingId, commandId }) { return write.cancelBooking({ bookingId, commandId }); },
  async findBookingById(bookingId) {
    const rows = (await bookings({ status: 'cancelled' })).filter((row) => String(row.id) === String(bookingId));
    if (rows.length !== 1) return { state: 'missing', bookingId: String(bookingId) };
    return { state: 'found', bookingId: String(rows[0].id), status: rows[0].status };
  },
};

let providerBookingId = null;
try {
  const baseline = await availability();
  if (Object.values(baseline).slice(0, 3).some((value) => value !== true)) throw new Error('baseline_not_available');
  const flow = booking.createFlow();
  const quote = booking.createQuote(flow.flowId, { checkIn: arrival, checkOut: departure, guestCount: 2 });
  const hold = booking.createHold(flow.flowId, quote.quoteId, `m7-staging-${Date.now()}`);
  const planned = channel.prepareProviderBlock(flow.flowId, hold.holdId);
  const worker = await runCreateBlockCommand({ commandService: channel.commands, command: planned.command, provider,
    reconcileOccupied: async ({ command, providerBookingId: id }) => {
      providerBookingId = String(id);
      const current = await availability();
      const dates = Object.keys(current).filter((date) => date >= command.arrival && date < command.departure);
      return dates.length === 3 && dates.every((date) => current[date] === false)
        ? { state: 'reconciled', phase: 'occupied' } : { state: 'manual_review', reason: 'availability_not_occupied' };
    },
  });
  if (worker.command?.state !== 'OBSERVED') throw new Error(`provider_block_${worker.reason ?? 'not_observed'}`);
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: STRIPE_API_VERSION });
  const stripeAdapter = createStripeTestAdapter({ stripe, secretKey: process.env.STRIPE_SECRET_KEY, webhookSecret: process.env.STRIPE_WEBHOOK_SECRET, returnBaseUrl: process.env.STRIPE_RETURN_BASE_URL });
  const syntheticCustomerId = db.prepare('SELECT id FROM customers WHERE normalized_email = ? AND role = ? AND status = ?').get(STRIPE_TEST_SYNTHETIC_CUSTOMER_EMAIL, 'customer', 'ACTIVE')?.id;
  const stripeBooking = new StripeTestBookingService({ db, bookingDemoService: booking, stripeAdapter, syntheticCustomerId });
  const checkout = await stripeBooking.startCheckout(flow.flowId, hold.holdId);
  const cancel = createChannelCommand({ db, commandId: `${planned.command.commandId}-cancel`, holdId: hold.holdId, operation: 'CANCEL_BLOCK', propertyId: process.env.BEDS24_PROPERTY_ID, roomId: process.env.BEDS24_ROOM_ID, arrival, departure, providerReference: `${planned.command.providerReference}:cancel`, providerBookingId });
  const released = await abortProviderStripeSaga({ commandService: channel.commands, cancelCommand: cancel, provider,
    reconcileReleased: async () => { const current = await availability(); const dates = Object.keys(current).filter((date) => date >= arrival && date < departure); return dates.length === 3 && dates.every((date) => current[date] === true) ? { state: 'reconciled', phase: 'released' } : { state: 'manual_review', reason: 'availability_not_released' }; },
  });
  console.log(JSON.stringify({ state: released.state === 'provider_released' ? 'passed' : released.state, propertyId: String(process.env.BEDS24_PROPERTY_ID), roomId: String(process.env.BEDS24_ROOM_ID), arrival, departure, providerBookingId, commandState: worker.command.state, checkoutAttemptId: checkout.attemptId, checkoutSessionCreated: Boolean(checkout.checkoutUrl), providerReleased: released.state === 'provider_released' }));
  if (released.state !== 'provider_released') process.exitCode = 1;
} catch (error) {
  if (providerBookingId) { try { await write.cancelBooking({ bookingId: providerBookingId, commandId: 'm7-staging-emergency-cancel' }); } catch { /* leave manual review */ } }
  console.error(JSON.stringify({ state: 'manual_review', providerBookingId, error: error?.message ?? 'unknown' }));
  process.exitCode = 1;
} finally { db.close(); }
