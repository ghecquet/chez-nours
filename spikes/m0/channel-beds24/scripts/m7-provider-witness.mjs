import { createBeds24WriteClientFromEnv } from '../src/write-client.mjs';

const base = process.env.BEDS24_API_BASE_URL || 'https://beds24.com/api/v2';
const propertyId = process.env.BEDS24_PROPERTY_ID;
const roomId = process.env.BEDS24_ROOM_ID;
const arrival = '2027-06-10';
const departure = '2027-06-13';
const commandId = `m7-witness-${Date.now()}`;

function compactBooking(row) {
  if (!row || typeof row !== 'object') return null;
  return {
    id: row.id === undefined ? null : String(row.id),
    propertyId: row.propertyId === undefined ? null : String(row.propertyId),
    roomId: row.roomId === undefined ? null : String(row.roomId),
    arrival: row.arrival ?? null,
    departure: row.departure ?? null,
    status: row.status ?? null,
    reference: row.reference ?? null,
    apiReference: row.apiReference ?? null,
  };
}

async function accessToken() {
  const response = await fetch(`${base}/authentication/token`, { headers: { accept: 'application/json', refreshToken: process.env.BEDS24_WRITE_REFRESH_TOKEN } });
  const body = await response.json();
  if (!response.ok || typeof body.token !== 'string') throw new Error(`token_http_${response.status}`);
  return body.token;
}

async function findBooking(token, status = undefined) {
  const url = new URL(`${base}/bookings`);
  url.searchParams.set('propertyId', propertyId);
  url.searchParams.set('roomId', roomId);
  url.searchParams.set('arrivalFrom', arrival);
  url.searchParams.set('arrivalTo', departure);
  if (status) url.searchParams.set('status', status);
  url.searchParams.set('includeGuests', 'false');
  url.searchParams.set('includeInvoiceItems', 'false');
  url.searchParams.set('includeInfoItems', 'false');
  const response = await fetch(url, { headers: { accept: 'application/json', token } });
  const body = await response.json();
  if (!response.ok || body?.success === false || !Array.isArray(body?.data)) throw new Error(`readback_http_${response.status}`);
  const expected = `chez-nours:${commandId}`;
  return body.data.map(compactBooking).filter((row) => row?.apiReference === expected || row?.reference === expected);
}

const write = createBeds24WriteClientFromEnv({ ...process.env, BEDS24_ENABLE_WRITES: 'true' });
let bookingId = null;
let cancelled = false;
try {
  await write.createBooking({ arrival, departure, numAdults: 1, numChildren: 0, firstName: 'M7', lastName: 'Witness', email: 'm7-witness@example.invalid', country: 'FRA', commandId });
  const token = await accessToken();
  const created = await findBooking(token);
  if (created.length !== 1 || created[0].propertyId !== String(propertyId) || created[0].roomId !== String(roomId)
    || created[0].arrival !== arrival || created[0].departure !== departure || created[0].status === 'cancelled') {
    throw new Error('create_readback_mismatch');
  }
  bookingId = created[0].id;
  await write.cancelBooking({ bookingId, commandId: `${commandId}:cancel` });
  const afterCancel = await findBooking(token, 'cancelled');
  const cancelledRow = afterCancel.find((row) => row.id === bookingId);
  if (!cancelledRow || cancelledRow.status !== 'cancelled') throw new Error('cancel_readback_mismatch');
  cancelled = true;
  console.log(JSON.stringify({ state: 'passed', commandId, propertyId: String(propertyId), roomId: String(roomId), arrival, departure, bookingId, cancelled: true }));
} catch (error) {
  if (bookingId && !cancelled) {
    try { await write.cancelBooking({ bookingId, commandId: `${commandId}:emergency-cancel` }); } catch { /* leave explicit manual review evidence */ }
  }
  console.error(JSON.stringify({ state: 'manual_review', commandId, propertyId: String(propertyId), roomId: String(roomId), bookingId, error: error?.message ?? 'unknown' }));
  process.exitCode = 1;
}
