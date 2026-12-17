/**
 * Communication boundary for Chez Nours.
 *
 * Beds24 owns message content and delivery (Auto Actions, Booking Templates and
 * channel messaging). This module owns only the versioned event contract and
 * the safety decision for which Beds24 booking-info codes may be applied.
 * It deliberately never contains guest-facing copy or access secrets.
 */

export const COMMUNICATION_CONTRACT_VERSION = '2026-11-12';

export const COMMUNICATION_EVENTS = Object.freeze({
  BOOKING_CREATED: 'BOOKING_CREATED',
  BOOKING_MODIFIED: 'BOOKING_MODIFIED',
  BOOKING_CANCELLED: 'BOOKING_CANCELLED',
  PAYMENT_RECEIVED: 'PAYMENT_RECEIVED',
  PAYMENT_COMPLETE: 'PAYMENT_COMPLETE',
  PAYMENT_DUE: 'PAYMENT_DUE',
  PRE_ARRIVAL_14: 'PRE_ARRIVAL_14',
  PRE_ARRIVAL_7: 'PRE_ARRIVAL_7',
  PRE_ARRIVAL_3: 'PRE_ARRIVAL_3',
  PRE_ARRIVAL_2: 'PRE_ARRIVAL_2',
  ARRIVAL_DAY: 'ARRIVAL_DAY',
  IN_STAY_CHECKIN: 'IN_STAY_CHECKIN',
  PRE_DEPARTURE_1: 'PRE_DEPARTURE_1',
  CHECKOUT: 'CHECKOUT',
  INVOICE_READY: 'INVOICE_READY',
  POST_STAY_THANKS: 'POST_STAY_THANKS',
  REVIEW_REQUEST: 'REVIEW_REQUEST',
  GUEST_MESSAGE: 'GUEST_MESSAGE',
  DELIVERY_EXCEPTION: 'DELIVERY_EXCEPTION',
});

/** These are intentionally short, stable codes used by Beds24 Auto Actions. */
export const BEDS24_INFO_CODES = Object.freeze({
  PAYMENT_RECEIVED: 'CN_PAYMENT_RECEIVED',
  PAYMENT_COMPLETE: 'CN_PAYMENT_COMPLETE',
  PAYMENT_DUE: 'CN_PAYMENT_DUE',
  POLICE_REQUIRED: 'CN_POLICE_REQUIRED',
  POLICE_OK: 'CN_POLICE_OK',
  ACCESS_RELEASED: 'CN_ACCESS_RELEASED',
  ACCESS_REVOKED: 'CN_ACCESS_REVOKED',
  WELCOME_SENT: 'CN_WELCOME_SENT',
  GUIDE_SENT: 'CN_GUIDE_SENT',
  CHECKIN_SENT: 'CN_CHECKIN_SENT',
  CHECKOUT_SENT: 'CN_CHECKOUT_SENT',
  INVOICE_SENT: 'CN_INVOICE_SENT',
  REVIEW_SENT: 'CN_REVIEW_SENT',
});

export const BEDS24_TEMPLATE_IDS = Object.freeze({
  CONFIRMATION: 'CN_CONFIRMATION',
  PAYMENT_RECEIVED: 'CN_PAYMENT_RECEIVED',
  PAYMENT_DUE: 'CN_PAYMENT_DUE',
  PRE_ARRIVAL: 'CN_PRE_ARRIVAL',
  ARRIVAL_GUIDE: 'CN_ARRIVAL_GUIDE',
  ARRIVAL_DAY: 'CN_ARRIVAL_DAY',
  CHECKIN_WELLBEING: 'CN_CHECKIN_WELLBEING',
  CHECKOUT: 'CN_CHECKOUT',
  INVOICE: 'CN_INVOICE',
  THANK_YOU: 'CN_THANK_YOU',
  REVIEW: 'CN_REVIEW',
  CANCELLATION: 'CN_CANCELLATION',
});

export const COMMUNICATION_PLAN = Object.freeze([
  { event: COMMUNICATION_EVENTS.BOOKING_CREATED, templateId: BEDS24_TEMPLATE_IDS.CONFIRMATION, trigger: 'booking:immediate' },
  { event: COMMUNICATION_EVENTS.PAYMENT_RECEIVED, templateId: BEDS24_TEMPLATE_IDS.PAYMENT_RECEIVED, trigger: 'booking:payment' },
  { event: COMMUNICATION_EVENTS.PAYMENT_DUE, templateId: BEDS24_TEMPLATE_IDS.PAYMENT_DUE, trigger: 'booking:payment-due' },
  { event: COMMUNICATION_EVENTS.PRE_ARRIVAL_14, templateId: BEDS24_TEMPLATE_IDS.PRE_ARRIVAL, trigger: 'checkin:-14d' },
  { event: COMMUNICATION_EVENTS.PRE_ARRIVAL_7, templateId: BEDS24_TEMPLATE_IDS.PRE_ARRIVAL, trigger: 'checkin:-7d' },
  { event: COMMUNICATION_EVENTS.PRE_ARRIVAL_3, templateId: BEDS24_TEMPLATE_IDS.PRE_ARRIVAL, trigger: 'checkin:-3d' },
  { event: COMMUNICATION_EVENTS.PRE_ARRIVAL_2, templateId: BEDS24_TEMPLATE_IDS.ARRIVAL_GUIDE, trigger: 'checkin:-2d:gated' },
  { event: COMMUNICATION_EVENTS.ARRIVAL_DAY, templateId: BEDS24_TEMPLATE_IDS.ARRIVAL_DAY, trigger: 'checkin:0d' },
  { event: COMMUNICATION_EVENTS.IN_STAY_CHECKIN, templateId: BEDS24_TEMPLATE_IDS.CHECKIN_WELLBEING, trigger: 'checkin:+4h' },
  { event: COMMUNICATION_EVENTS.PRE_DEPARTURE_1, templateId: BEDS24_TEMPLATE_IDS.CHECKOUT, trigger: 'checkout:-1d' },
  { event: COMMUNICATION_EVENTS.INVOICE_READY, templateId: BEDS24_TEMPLATE_IDS.INVOICE, trigger: 'checkout:+8h' },
  { event: COMMUNICATION_EVENTS.POST_STAY_THANKS, templateId: BEDS24_TEMPLATE_IDS.THANK_YOU, trigger: 'checkout:+1d' },
  { event: COMMUNICATION_EVENTS.REVIEW_REQUEST, templateId: BEDS24_TEMPLATE_IDS.REVIEW, trigger: 'checkout:+3d' },
  { event: COMMUNICATION_EVENTS.BOOKING_CANCELLED, templateId: BEDS24_TEMPLATE_IDS.CANCELLATION, trigger: 'booking:cancelled' },
]);

function normalizedCodes(booking) {
  const values = [booking?.bookingInfoCodes, booking?.infoCodes, booking?.bookingInfo]
    .flatMap((value) => Array.isArray(value) ? value : (typeof value === 'string' ? value.split(/[ ,]+/) : []));
  return new Set(values.map((value) => String(value).trim().toUpperCase()).filter(Boolean));
}

function hasCode(booking, code) { return normalizedCodes(booking).has(code); }

function isCancelled(booking) {
  return ['cancelled', 'canceled'].includes(String(booking?.status ?? '').toLowerCase())
    || Boolean(booking?.cancelledAt);
}

function paymentComplete(booking) {
  if (hasCode(booking, BEDS24_INFO_CODES.PAYMENT_COMPLETE)) return true;
  const balance = Number(booking?.invoiceBalance ?? booking?.balance);
  return Number.isFinite(balance) && balance <= 0;
}

function paymentReceived(booking) {
  return paymentComplete(booking) || hasCode(booking, BEDS24_INFO_CODES.PAYMENT_RECEIVED)
    || Number(booking?.paymentsReceived ?? booking?.paidAmount) > 0;
}

function policeRequired(booking) {
  if (typeof booking?.policeRequired === 'boolean') return booking.policeRequired;
  return hasCode(booking, BEDS24_INFO_CODES.POLICE_REQUIRED);
}

function policeValidated(booking) {
  return hasCode(booking, BEDS24_INFO_CODES.POLICE_OK) || booking?.policeStatus === 'VALIDATED';
}

function parseCheckIn(booking) {
  const value = booking?.checkIn ?? booking?.arrival;
  const date = new Date(`${String(value ?? '').slice(0, 10)}T00:00:00.000Z`);
  return Number.isNaN(date.valueOf()) ? null : date;
}

export function assessAccessRelease(booking, { now = new Date(), leadTimeHours = 48 } = {}) {
  const at = now instanceof Date ? now : new Date(now);
  const checkIn = parseCheckIn(booking);
  const reasons = [];
  if (isCancelled(booking)) reasons.push('BOOKING_CANCELLED');
  if (!paymentComplete(booking)) reasons.push('PAYMENT_INCOMPLETE');
  if (policeRequired(booking) && !policeValidated(booking)) reasons.push('POLICE_FORM_INCOMPLETE');
  if (!checkIn) reasons.push('CHECKIN_DATE_MISSING');
  if (checkIn && at.valueOf() < checkIn.valueOf() - (leadTimeHours * 3600000)) reasons.push('RELEASE_WINDOW_NOT_OPEN');
  const released = reasons.length === 0;
  return Object.freeze({
    contractVersion: COMMUNICATION_CONTRACT_VERSION,
    released,
    revoked: isCancelled(booking),
    reasons,
    checks: Object.freeze({
      paymentComplete: paymentComplete(booking),
      policeRequired: policeRequired(booking),
      policeValidated: policeValidated(booking),
      checkIn: checkIn?.toISOString().slice(0, 10) ?? null,
      leadTimeHours,
    }),
  });
}

export function buildBeds24InfoCodePlan(booking, { now = new Date(), leadTimeHours = 48 } = {}) {
  const access = assessAccessRelease(booking, { now, leadTimeHours });
  const add = [];
  const remove = [];
  if (paymentReceived(booking)) add.push(BEDS24_INFO_CODES.PAYMENT_RECEIVED);
  if (paymentComplete(booking)) add.push(BEDS24_INFO_CODES.PAYMENT_COMPLETE);
  else add.push(BEDS24_INFO_CODES.PAYMENT_DUE);
  if (policeRequired(booking)) add.push(BEDS24_INFO_CODES.POLICE_REQUIRED);
  if (policeValidated(booking)) add.push(BEDS24_INFO_CODES.POLICE_OK);
  if (access.released) {
    add.push(BEDS24_INFO_CODES.ACCESS_RELEASED);
    remove.push(BEDS24_INFO_CODES.ACCESS_REVOKED);
  } else {
    add.push(BEDS24_INFO_CODES.ACCESS_REVOKED);
    remove.push(BEDS24_INFO_CODES.ACCESS_RELEASED);
  }
  if (isCancelled(booking)) add.push(BEDS24_INFO_CODES.ACCESS_REVOKED);
  return Object.freeze({ add: [...new Set(add)], remove: [...new Set(remove)], access });
}

export function mapBeds24WebhookToCommunicationEvent(payload) {
  const status = String(payload?.status ?? payload?.event ?? '').toLowerCase();
  if (status === 'new' || status === 'create' || status === 'created') return COMMUNICATION_EVENTS.BOOKING_CREATED;
  if (status === 'modify' || status === 'update' || status === 'updated') return COMMUNICATION_EVENTS.BOOKING_MODIFIED;
  if (status === 'cancel' || status === 'cancelled' || status === 'canceled') return COMMUNICATION_EVENTS.BOOKING_CANCELLED;
  if (status === 'message' || status === 'guest_message') return COMMUNICATION_EVENTS.GUEST_MESSAGE;
  return COMMUNICATION_EVENTS.DELIVERY_EXCEPTION;
}

export function buildCommunicationDecision(booking, { now = new Date(), leadTimeHours = 48 } = {}) {
  const event = mapBeds24WebhookToCommunicationEvent(booking);
  const codes = buildBeds24InfoCodePlan(booking, { now, leadTimeHours });
  const access = codes.access;
  const blocked = new Set(access.reasons);
  const plan = COMMUNICATION_PLAN.map((entry) => {
    const gated = entry.event === COMMUNICATION_EVENTS.PRE_ARRIVAL_2 || entry.event === COMMUNICATION_EVENTS.ARRIVAL_DAY;
    const enabled = !isCancelled(booking) && (!gated || access.released);
    return { ...entry, enabled, blockedReasons: enabled ? [] : [...blocked] };
  });
  return Object.freeze({ contractVersion: COMMUNICATION_CONTRACT_VERSION, source: 'BEDS24', event, access, codes, plan });
}

