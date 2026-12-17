import { createHmac } from 'node:crypto';
import { signedSmoobuRead, signedSmoobuRequest } from './signed-read.mjs';

export const SMOOBU_CHECKOUT_MARKER = /^CN-(?:M11-)?CHECKOUT-[\da-f-]{36}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const CACHE_MS = 30_000;

const OTP_COPY = {
  fr: ['Votre code de connexion Chez Nours', code => `Votre code de connexion à Mon séjour est : ${code}. Il expire dans 5 minutes. Si vous n’avez pas demandé ce code, ignorez ce message.`],
  en: ['Your Chez Nours sign-in code', code => `Your sign-in code for My Stay is: ${code}. It expires in 5 minutes. If you did not request this code, you can ignore this message.`],
  es: ['Su código de acceso a Chez Nours', code => `Su código de acceso a Mi estancia es: ${code}. Caduca en 5 minutos. Si no solicitó este código, ignore este mensaje.`],
};

export function createSmoobuGuestAccess({ key, secret, pricing, directChannelId, fetchImpl, now = Date.now }) {
  if (!Number.isSafeInteger(directChannelId) || directChannelId <= 0) {
    throw new Error('SMOOBU_DIRECT_CHANNEL_ID_REQUIRED');
  }
  const credentials = { key, secret, fetchImpl };
  const emailKey = address => createHmac('sha256', secret).update(String(address ?? '').trim().toLowerCase()).digest('hex');
  let cached;
  let refresh;

  async function read(path, query) {
    const response = await signedSmoobuRead({ ...credentials, path, query });
    if (!response.ok) {
      await response.body?.cancel();
      if (response.status === 404 && path !== '/api/reservations') return null;
      throw new Error('SMOOBU_GUEST_ACCESS_UNAVAILABLE');
    }
    return response.json();
  }

  function project(row, apartmentId, date) {
    const paid = row?.['price-paid'] === true || /^yes$/i.test(row?.['price-paid']);
    if (!Number.isSafeInteger(row?.id) || row.id <= 0 || row.apartment?.id !== apartmentId
        || row.channel?.id !== directChannelId || !SMOOBU_CHECKOUT_MARKER.test(row.notice)
        || !['reservation', 'modification of booking'].includes(row.type) || row['is-blocked-booking'] !== false || !paid
        || typeof row.email !== 'string' || !row.email.trim() || /@example\.(com|invalid|net|org)$/i.test(row.email.trim())
        || !DATE.test(row.arrival) || !DATE.test(row.departure) || row.arrival >= row.departure || row.departure < date) return null;
    const totalMinor = Math.round(Number(row.price) * 100);
    const guestCount = Number(row.adults) + Number(row.children ?? 0);
    if (!Number.isSafeInteger(totalMinor) || totalMinor < 1 || !Number.isSafeInteger(guestCount) || guestCount < 1) return null;
    return {
      id: String(row.id),
      status: 'CONFIRMED',
      itinerary: { checkIn: row.arrival, checkOut: row.departure, guestCount },
      billing: { totalMinor, currency: 'EUR' },
    };
  }

  function today() { return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' }).format(now()); }

  async function refreshIndex() {
    const { apartmentId } = await pricing.readIdentity();
    const date = today();
    const idsByEmail = new Map();
    let pageCount = 1;
    for (let page = 1; page <= pageCount; page += 1) {
      const result = await read('/api/reservations', { apartmentId, departureFrom: date, excludeBlocked: true, page, pageSize: 100 });
      if (!Array.isArray(result?.bookings) || !Number.isInteger(result.page_count) || result.page_count < 0 || result.page_count > 10
          || result.page !== page || (page > 1 && result.page_count !== pageCount)) throw new Error('SMOOBU_GUEST_ACCESS_UNAVAILABLE');
      pageCount = result.page_count;
      for (const row of result.bookings) {
        const stay = project(row, apartmentId, date);
        if (!stay) continue;
        const hash = emailKey(row.email);
        if (!idsByEmail.has(hash)) idsByEmail.set(hash, new Set());
        idsByEmail.get(hash).add(stay.id);
      }
    }
    return { apartmentId, idsByEmail, expiresAt: now() + CACHE_MS };
  }

  async function index() {
    if (cached?.expiresAt > now()) return cached;
    // Share an in-flight refresh across requests and briefly cache failures too.
    refresh ??= refreshIndex().then(result => (cached = result), () => (cached = { expiresAt: now() + CACHE_MS }))
      .finally(() => { refresh = null; });
    return refresh;
  }

  async function findOwned(email, id, apartmentId) {
    if (!/^[1-9]\d*$/.test(id)) return null;
    const row = await read('/api/reservations/' + id);
    if (String(row?.id) !== id || emailKey(email) !== emailKey(row.email)) return null;
    return project(row, apartmentId, today());
  }

  async function history(email) {
    const { apartmentId, idsByEmail } = await index();
    if (!idsByEmail) throw new Error('SMOOBU_GUEST_ACCESS_UNAVAILABLE');
    const stays = [];
    for (const id of idsByEmail.get(emailKey(email)) ?? []) {
      const stay = await findOwned(email, id, apartmentId);
      if (stay) stays.push(stay);
    }
    return stays.sort((a, b) => a.itinerary.checkIn.localeCompare(b.itinerary.checkIn));
  }

  async function readCancelledStay(email, id, apartmentId) {
    const row = await read('/api/reservations/' + id);
    if (String(row?.id) !== id || row.type !== 'cancellation' || row.apartment?.id !== apartmentId
        || row.channel?.id !== directChannelId || !SMOOBU_CHECKOUT_MARKER.test(row.notice)
        || typeof row.email !== 'string' || (email !== null && emailKey(email) !== emailKey(row.email))) return null;
    return row;
  }

  return {
    history,
    async findOwned(email, id) {
      const { apartmentId } = await pricing.readIdentity();
      return findOwned(email, id, apartmentId);
    },
    async readCancellationEvent(event) {
      if (event?.action !== 'cancelReservation' || !Number.isSafeInteger(event.data?.id) || event.data.id <= 0) return null;
      const { apartmentId, customerId } = await pricing.readIdentity();
      if (event.user !== customerId || event.data.apartment?.id !== apartmentId) return null;
      const id = String(event.data.id);
      const row = await readCancelledStay(null, id, apartmentId);
      return row ? { id, email: row.email } : null;
    },
    async sendCode(email, id, code, locale) {
      const { apartmentId } = await pricing.readIdentity();
      // Verify the canonical reservation just before requesting delivery.
      if (!(await findOwned(email, id, apartmentId))) return false;
      const [subject, render] = Object.hasOwn(OTP_COPY, locale) ? OTP_COPY[locale] : OTP_COPY.fr;
      const response = await signedSmoobuRequest({
        ...credentials,
        method: 'POST',
        path: `/api/reservations/${id}/messages/send-message-to-guest`,
        body: { subject, messageBody: render(code) },
      });
      await response.body?.cancel();
      return response.status === 201;
    },
    async sendStayRequest(email, id, requestId, kind, message) {
      const { apartmentId } = await pricing.readIdentity();
      if (!(await findOwned(email, id, apartmentId))) return false;
      const escaped = message.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
      const request = kind === 'CANCELLATION' ? 'd’annulation' : 'de modification';
      const subject = `Demande ${request} · réservation ${id} · Chez Nours`;
      const messageBody = [
        `<p><strong>Demande ${request} de la réservation ${id}</strong></p>`,
        '<p>Demande envoyée depuis Mon séjour. La réservation reste active en attendant une réponse.</p>',
        `<p>${escaped.replace(/\r?\n/g, '<br>')}</p>`,
        `<p>Référence de la demande : ${requestId}.</p>`,
      ].join('');
      const path = `/api/reservations/${id}/messages`;
      try {
        const response = await signedSmoobuRequest({
          ...credentials, method: 'POST', path: path + '/send-message-to-host',
          body: { subject, messageBody, internal: false },
        });
        await response.body?.cancel();
        if (response.status < 500 && response.status !== 201) return false;
      } catch { /* The send may have succeeded. Confirm it by reading the conversation. */ }
      const conversation = await read(path, { onlyRelatedToGuest: true });
      return Array.isArray(conversation?.messages) && conversation.messages.some(entry =>
        entry.subject === subject && entry.type === 1
        && [entry.message, entry.htmlMessage, entry.messageHtml].some(value => typeof value === 'string' && value.includes(requestId)));
    },
    async cancelStay(email, id, refundMinor) {
      const { apartmentId } = await pricing.readIdentity();
      const stay = await findOwned(email, id, apartmentId);
      if (!stay || refundMinor > stay.billing.totalMinor) return false;
      try {
        const response = await signedSmoobuRequest({ ...credentials, method: 'DELETE', path: '/api/reservations/' + id });
        await response.body?.cancel();
      } catch { /* Verify the outcome even if the response was lost. */ }
      return Boolean(await readCancelledStay(email, id, apartmentId));
    },
    async sendCancellationConfirmation(email, id, refundMinor, locale) {
      if (!/^[1-9]\d*$/.test(id)) return false;
      const { apartmentId } = await pricing.readIdentity();
      if (!(await readCancelledStay(email, id, apartmentId))) return false;
      const amount = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).format(refundMinor / 100);
      const [subject, messageBody] = {
        fr: ['Chez Nours · Annulation confirmée', `Votre réservation ${id} est annulée. ${refundMinor ? `Le remboursement de ${amount} reste à traiter.` : 'Aucun remboursement n’est prévu.'}`],
        en: ['Chez Nours · Cancellation confirmed', `Booking ${id} is cancelled. ${refundMinor ? `Your ${amount} refund is pending.` : 'No refund is due.'}`],
        es: ['Chez Nours · Cancelación confirmada', `Se ha cancelado la reserva ${id}. ${refundMinor ? `El reembolso de ${amount} está pendiente.` : 'No corresponde ningún reembolso.'}`],
      }[locale];
      const response = await signedSmoobuRequest({
        ...credentials, method: 'POST', path: `/api/reservations/${id}/messages/send-message-to-guest`,
        body: { subject, messageBody },
      });
      await response.body?.cancel();
      return response.status === 201;
    },
  };
}
