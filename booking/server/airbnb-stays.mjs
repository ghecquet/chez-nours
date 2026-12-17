import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { SMOOBU_CHECKOUT_MARKER } from '../services/smoobu/src/guest-access.mjs';
import { signedSmoobuRequest } from '../services/smoobu/src/signed-read.mjs';
import { isStayGuideAvailable } from './stay-guide.mjs';

const STAY_LINK_PLACEHOLDER = 'stayLink';
// Keep the signing context stable so links already sent to guests still work.
const STAY_LINK_SIGNATURE_CONTEXT = 'chezNoursStayLink';
const RESERVATION_ID = /^[1-9]\d{0,14}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TOKEN = /^(([1-9]\d{0,14})\.([A-Za-z0-9_-]{43}))\.([A-Za-z0-9_-]{43})$/;

export function createAirbnbStays({ key, secret, linkSecret, pricing, origin, directChannelId, fetchImpl, now = Date.now }) {
  if (typeof linkSecret !== 'string' || Buffer.byteLength(linkSecret) < 32) throw new Error('AIRBNB_LINK_SECRET_REQUIRED');
  const site = new URL(origin);
  if (site.protocol !== 'https:' || site.origin !== origin) throw new Error('AIRBNB_HTTPS_ORIGIN_REQUIRED');
  const credentials = { key, secret, fetchImpl };
  const synchronizing = new Map();
  const clock = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });

  async function request(method, path, { query, body, allowMissing = false } = {}) {
    const response = await signedSmoobuRequest({ ...credentials, method, path, query, body });
    if (allowMissing && response.status === 404) {
      await response.body?.cancel();
      return null;
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error('SMOOBU_AIRBNB_STAY_UNAVAILABLE');
    }
    return response.json();
  }

  function project(row, apartmentId) {
    const time = now();
    const dateTime = clock.format(time);
    if (!RESERVATION_ID.test(String(row?.id)) || row.apartment?.id !== apartmentId
        || row['is-blocked-booking'] !== false
        || !['reservation', 'modification of booking'].includes(row.type)
        || !DAY.test(row.arrival) || !DAY.test(row.departure) || row.arrival >= row.departure
        || row.departure < dateTime.slice(0, 10)) return null;

    const id = String(row.id);
    const dates = {
      arrival: row.arrival,
      departure: row.departure,
      guideAvailable: isStayGuideAvailable(row.arrival, row.departure, time),
    };
    if (/^airbnb$/i.test(row.channel?.name ?? '')) {
      if (typeof row['reference-id'] !== 'string' || !row['reference-id'].trim()
          || typeof row['created-at'] !== 'string' || !row['created-at'].trim()) return null;
      return { id, reference: row['reference-id'], createdAt: row['created-at'], ...dates };
    }

    const email = String(row.email ?? '').trim().toLowerCase();
    const paid = row['price-paid'] === true || /^yes$/i.test(row['price-paid']);
    if (!Number.isSafeInteger(directChannelId) || row.channel?.id !== directChannelId || !paid
        || !SMOOBU_CHECKOUT_MARKER.test(row.notice) || !email) return null;
    return {
      id, reference: id, channel: 'direct', marker: row.notice, email,
      emailHash: createHash('sha256').update(email).digest('hex'),
      totalMinor: Math.round(Number(row.price) * 100),
      ...dates,
    };
  }

  async function readStay(id, apartmentId) {
    if (!RESERVATION_ID.test(id)) return null;
    const row = await request('GET', '/api/reservations/' + id, { allowMissing: true });
    return String(row?.id) === id ? project(row, apartmentId) : null;
  }

  function sign(value) {
    return createHmac('sha256', linkSecret)
      .update(JSON.stringify([site.origin, STAY_LINK_SIGNATURE_CONTEXT, value]))
      .digest('base64url');
  }

  function bookingTag(stay) {
    if (stay.channel === 'direct') return sign([stay.id, stay.marker, stay.emailHash]);
    return sign([stay.id, stay.reference, stay.createdAt]);
  }

  function sameSignature(expected, supplied) {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(supplied));
  }

  async function saveLink(stay) {
    const url = new URL('/mon-sejour/', site);
    const payload = stay.id + '.' + bookingTag(stay);
    url.hash = payload + '.' + sign(payload);
    const data = { key: STAY_LINK_PLACEHOLDER, defaultValue: url.href, type: 1, foreignId: Number(stay.id) };
    const { customPlaceholders } = await request('GET', '/api/custom-placeholders');
    if (!Array.isArray(customPlaceholders)) throw new Error('SMOOBU_AIRBNB_PLACEHOLDERS_INVALID');
    const matches = customPlaceholders.filter(field =>
      field.key === data.key && field.type === data.type && field.foreignId === data.foreignId);
    if (matches.length > 1 || (matches.length === 1 && !RESERVATION_ID.test(String(matches[0].id)))) {
      throw new Error('SMOOBU_AIRBNB_PLACEHOLDER_AMBIGUOUS');
    }
    if (matches[0]?.defaultValue === data.defaultValue) return { url: url.href, changed: false };
    const path = matches.length ? '/api/custom-placeholders/' + matches[0].id : '/api/custom-placeholders';
    await request('POST', path, { body: data });
    return { url: url.href, changed: true };
  }

  function sync(id, apartmentId) {
    if (synchronizing.has(id)) return synchronizing.get(id);
    const work = (async () => {
      const stay = await readStay(id, apartmentId);
      return stay && stay.channel !== 'direct' ? (await saveLink(stay)).changed : false;
    })().finally(() => synchronizing.delete(id));
    synchronizing.set(id, work);
    return work;
  }

  return {
    async publishDirect({ bookingId, marker, guestEmailHash }) {
      const { apartmentId } = await pricing.readIdentity();
      const stay = await readStay(String(bookingId), apartmentId);
      if (stay?.channel !== 'direct' || stay.marker !== marker || stay.emailHash !== guestEmailHash) return null;
      return (await saveLink(stay)).url;
    },
    async fromToken(value, { includeIdentity = false } = {}) {
      const parts = typeof value === 'string' && value.match(TOKEN);
      if (!parts) return null;
      const [, payload, id, tag, signature] = parts;
      if (!sameSignature(sign(payload), signature)) return null;
      const { apartmentId } = await pricing.readIdentity();
      const stay = await readStay(id, apartmentId);
      if (!stay || !sameSignature(bookingTag(stay), tag)) return null;
      const { id: reservationId, email, reference, arrival, departure, guideAvailable, channel, totalMinor } = stay;
      return {
        reference, arrival, departure, guideAvailable, ...(channel ? { channel } : {}),
        ...(Number.isSafeInteger(totalMinor) && totalMinor > 0 ? { totalMinor } : {}),
        ...(includeIdentity && channel === 'direct' ? { reservationId, email } : {}),
      };
    },
    async ingest(event) {
      const id = String(event?.data?.id);
      if (!['newReservation', 'updateReservation'].includes(event?.action) || !RESERVATION_ID.test(id)) return false;
      const { apartmentId, customerId } = await pricing.readIdentity();
      if (event.user !== customerId || event.data.apartment?.id !== apartmentId) return false;
      return sync(id, apartmentId);
    },
    async reconcile() {
      const { apartmentId } = await pricing.readIdentity();
      const departureFrom = clock.format(now()).slice(0, 10);
      let pageCount = 1;
      for (let page = 1; page <= pageCount; page += 1) {
        const result = await request('GET', '/api/reservations', {
          query: { apartmentId, departureFrom, excludeBlocked: true, page, pageSize: 100 },
        });
        if (!Array.isArray(result?.bookings) || !Number.isInteger(result.page_count)
            || result.page_count < 0 || result.page_count > 20 || result.page !== page) {
          throw new Error('SMOOBU_AIRBNB_RESERVATIONS_INVALID');
        }
        pageCount = result.page_count;
        for (const row of result.bookings) {
          if (/^airbnb$/i.test(row.channel?.name ?? '') && project(row, apartmentId)) await sync(String(row.id), apartmentId);
        }
      }
    },
  };
}
