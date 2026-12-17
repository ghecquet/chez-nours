import { resolveStripeWebhook } from '../../identity/src/stripe-test-adapter.mjs';
import { createHash, randomUUID } from 'node:crypto';
import { link, mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { signedSmoobuRead, signedSmoobuRequest } from './signed-read.mjs';

export const SMOOBU_REQUEST_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const STAGING_GUEST_EMAIL = 'm11-checkout@example.invalid';
const REFUNDABLE_DEPOSIT_LABEL = { fr: 'Caution remboursable', en: 'Refundable security deposit', es: 'Fianza reembolsable' };
const CLEANING_FEE_LABEL = { fr: 'Frais de ménage', en: 'Cleaning fee', es: 'Gastos de limpieza' };
const TOURIST_TAX_LABEL = { fr: 'Taxe de séjour', en: 'Tourist tax', es: 'Tasa turística' };
const emailHash = email => createHash('sha256').update(email).digest('hex');
const paymentFlag = value => typeof value === 'string' ? value.toLowerCase() : value;

function guestName(value) {
  const name = typeof value === 'string' ? value.trim() : '';
  return name && name.length <= 100 && !/[\p{Cc}<>]/u.test(name) ? name : null;
}

export class SmoobuTestCheckoutError extends Error {
  constructor(code, status = 409) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

export function createSmoobuTestCheckout({ key, secret, pricing, journal, fetchImpl, stripe, now = Date.now,
  guestCheckout = false, accountMode = 'test', readDepositMinor = () => 0, prepareStayLink }) {
  const credentials = { key, secret, fetchImpl };
  let running;
  const archivedPath = requestId => journal + '.' + requestId + '.cancelled';

  async function read(path, query) {
    const response = await signedSmoobuRead({ path, query, ...credentials });
    if (!response.ok) throw new SmoobuTestCheckoutError('SMOOBU_READ_FAILED', 502);
    return response.json();
  }

  async function readJournal(path = journal) {
    try { return JSON.parse(await readFile(path, 'utf8')); }
    catch (error) {
      if (error.code !== 'ENOENT') throw error;
      return null;
    }
  }

  async function save(record, claim = false) {
    await mkdir(dirname(journal), { recursive: true, mode: 0o700 });
    const temporary = journal + '.' + randomUUID();
    await writeFile(temporary, JSON.stringify(record), { flag: 'wx', mode: 0o600, flush: true });
    try {
      if (claim) await link(temporary, journal);
      else await rename(temporary, journal);
    } finally {
      await unlink(temporary).catch(error => { if (error.code !== 'ENOENT') throw error; });
    }
  }

  function matchesStay(row, record) {
    return row?.apartment?.id === record.apartmentId
      && row.arrival === record.checkIn && row.departure === record.checkOut;
  }

  async function listStay({ apartmentId, checkIn, checkOut }) {
    const result = await read('/api/reservations', {
      apartmentId, from: checkIn, to: checkOut, page: 1, pageSize: 100, showCancellation: true,
    });
    if (!Array.isArray(result.bookings) || !Number.isSafeInteger(result.page_count) || result.page_count > 1
        || result.total_items !== result.bookings.length || result.bookings.some(row => row.apartment?.id !== apartmentId)) {
      throw new SmoobuTestCheckoutError('SMOOBU_READ_FAILED', 502);
    }
    return result.bookings;
  }

  function confirmation(record) {
    const { state, bookingId, checkIn, checkOut, guestCount, totalMinor } = record;
    return { state, bookingId, checkIn, checkOut, guestCount, totalMinor, currency: 'EUR',
      ...(guestCheckout ? { adults: record.adults ?? guestCount, children: record.children ?? 0 } : {}),
      ...(record.cleaningFeeMinor ? { cleaningFeeMinor: record.cleaningFeeMinor } : {}),
      ...(record.touristTaxMinor ? { touristTaxMinor: record.touristTaxMinor } : {}),
      ...(record.depositMinor ? { depositMinor: record.depositMinor, paymentTotalMinor: totalMinor + record.depositMinor } : {}),
      stripeState: record.stripe?.state ?? null };
  }

  async function reconcile(record) {
    const matches = (await listStay(record)).filter(row => matchesStay(row, record) && row.notice === record.marker);
    if (matches.length !== 1 || !Number.isSafeInteger(matches[0].id)) {
      throw new SmoobuTestCheckoutError('SMOOBU_TEST_BOOKING_UNCONFIRMED');
    }
    const bookingId = matches[0].id;
    const booking = await read('/api/reservations/' + bookingId);
    if (!matchesStay(booking, record) || booking.notice !== record.marker) {
      throw new SmoobuTestCheckoutError('SMOOBU_TEST_BOOKING_UNCONFIRMED');
    }
    if (booking.type === 'cancellation') {
      const completed = { ...record, bookingId, state: 'cancelled' };
      delete completed.guestEmail;
      delete completed.guestEmailHash;
      await save(completed);
      return confirmation(completed);
    }
    const paid = [true, 'yes'].includes(paymentFlag(booking['price-paid']));
    const unpaid = [false, 'no'].includes(paymentFlag(booking['price-paid']));
    const stripeVerified = ['verified', 'paid'].includes(record.stripe?.state);
    const depositPaid = !record.depositMinor || [true, 'yes'].includes(paymentFlag(booking['deposit-paid']));
    const depositPending = [false, 'no'].includes(paymentFlag(booking['deposit-paid']));
    const depositMismatch = record.depositMinor && record.stripe?.state !== 'paid'
      && (Math.round(booking.deposit * 100) !== record.depositMinor
        || (depositPaid ? !stripeVerified : !depositPending));
    const wrongParty = record.adults !== undefined
      && (Number(booking.adults) !== record.adults || Number(booking.children ?? 0) !== record.children);
    if (booking['is-blocked-booking'] !== false || Math.round(booking.price * 100) !== record.totalMinor
        || wrongParty || depositMismatch || (!unpaid && (!paid || !stripeVerified)) || (unpaid && record.stripe?.state === 'paid')) {
      throw new SmoobuTestCheckoutError('SMOOBU_TEST_BOOKING_UNCONFIRMED');
    }
    const completed = { ...record, bookingId, state: 'confirmed',
      ...(paid && stripeVerified && depositPaid ? { stripe: { ...record.stripe, state: 'paid' } } : {}) };
    await save(completed);
    return confirmation(completed);
  }

  async function exclusively(operation, wait = false) {
    while (running) {
      if (!wait) throw new SmoobuTestCheckoutError('SMOOBU_TEST_BOOKING_PROCESSING');
      await running.catch(() => {});
    }
    running = Promise.resolve().then(operation);
    try { return await running; }
    finally { running = undefined; }
  }

  function stripeSnapshot(record) {
    const { attemptId, holdExpiresAt, expiresAt } = record.stripe;
    const environment = accountMode === 'live' ? 'SMOOBU_LIVE' : 'SYNTHETIC_REVIEW_FIXTURE';
    const accommodationMinor = record.totalMinor - (record.cleaningFeeMinor ?? 0) - (record.touristTaxMinor ?? 0);
    const quote = {
      environment, quoteId: attemptId, flowId: attemptId, currency: 'EUR',
      stay: { checkIn: record.checkIn, checkOut: record.checkOut }, guestCount: record.guestCount,
      lineItems: [
        ...(accommodationMinor ? [{
          label: guestCheckout ? 'Chez Nours · Cauterets' : 'Chez Nours test stay', amountMinor: accommodationMinor, currency: 'EUR',
        }] : []),
        ...(record.cleaningFeeMinor ? [{
          label: CLEANING_FEE_LABEL[record.language] ?? CLEANING_FEE_LABEL.fr,
          amountMinor: record.cleaningFeeMinor, currency: 'EUR',
        }] : []),
        ...(record.touristTaxMinor ? [{
          label: TOURIST_TAX_LABEL[record.language] ?? TOURIST_TAX_LABEL.fr,
          amountMinor: record.touristTaxMinor, currency: 'EUR',
        }] : []),
        ...(record.depositMinor ? [{
          label: REFUNDABLE_DEPOSIT_LABEL[record.language] ?? REFUNDABLE_DEPOSIT_LABEL.fr,
          amountMinor: record.depositMinor, currency: 'EUR',
        }] : []),
      ],
      ...(accountMode === 'live' && record.termsAcceptance ? {
        terms: { version: record.termsAcceptance.version, sha256: record.termsAcceptance.sha256 },
      } : {}),
      totalMinor: record.totalMinor + (record.depositMinor ?? 0), pricingVersion: accountMode === 'live' ? 'smoobu-live-v1' : 'smoobu-staging-preview-v1',
    };
    const hold = { environment, holdId: attemptId, flowId: attemptId, quote,
      status: 'ACTIVE', paymentStatus: 'PENDING', expiresAt: holdExpiresAt };
    return { hold, quote, attemptId, checkoutExpiresAt: expiresAt };
  }

  async function readStripeSession(record, sessionId) {
    const session = await stripe.adapter.retrieveCheckoutSession(sessionId);
    const verdict = stripe.adapter.validateRetrievedSession({ ...stripeSnapshot(record), session });
    if (session.id !== sessionId || verdict.classification === 'MANUAL_REVIEW') {
      throw new SmoobuTestCheckoutError('SMOOBU_TEST_STRIPE_SESSION_MISMATCH');
    }
    return { session, verdict };
  }

  async function getRecord(bookingId) {
    const record = await readJournal();
    if (!record || record.bookingId !== bookingId) throw new SmoobuTestCheckoutError('SMOOBU_TEST_BOOKING_NOT_FOUND', 404);
    return record;
  }

  async function updateBooking(method, bookingId, body) {
    try {
      const response = await signedSmoobuRequest({ method, path: '/api/reservations/' + bookingId, body, ...credentials });
      await response.body?.cancel();
    } catch { /* Reconcile any uncertain write against the authoritative booking. */ }
  }

  async function cancelBooking(record) {
    await updateBooking('DELETE', record.bookingId);
    const result = await reconcile(record);
    if (result.state !== 'cancelled') throw new SmoobuTestCheckoutError('SMOOBU_TEST_CANCELLATION_UNCONFIRMED');
    return result;
  }

  async function finishVerifiedPayment(record) {
    await updateBooking('PUT', record.bookingId, { priceStatus: 1, ...(record.depositMinor ? { depositStatus: 1 } : {}) });
    const result = await reconcile(record);
    if (result.stripeState !== 'paid') throw new SmoobuTestCheckoutError('SMOOBU_TEST_PAID_READBACK_PENDING', 502);
    return result;
  }

  async function verifyPayment(record, sessionId) {
    const current = await reconcile(record);
    if (current.state !== 'confirmed') throw new SmoobuTestCheckoutError('SMOOBU_TEST_BOOKING_NOT_ACTIVE');
    if (current.stripeState === 'paid') return current;
    const verified = { ...record, stripe: { ...record.stripe, state: 'verified', sessionId } };
    await save(verified);
    return finishVerifiedPayment(verified);
  }

  async function reconcilePayment(record, current) {
    if (!stripe || current.state !== 'confirmed' || !['creating', 'open'].includes(current.stripeState)) return current;
    let sessionId = record.stripe.sessionId;
    if (!sessionId) {
      const { attemptId, createdAt, expiresAt } = record.stripe;
      const matches = await stripe.adapter.listCheckoutSessionsByAttempt({ attemptId, createdAt, expiresAt: Date.parse(expiresAt) });
      if (!matches.length) return current;
      if (matches.length !== 1 || matches[0].livemode !== (accountMode === 'live')) {
        throw new SmoobuTestCheckoutError('SMOOBU_TEST_STRIPE_SESSION_MISMATCH');
      }
      sessionId = matches[0].id;
    }
    const { session, verdict } = await readStripeSession(record, sessionId);
    if (session.status === 'expired') {
      return cancelBooking({ ...record, stripe: { ...record.stripe, state: 'expired' } });
    }
    if (verdict.classification === 'PAYMENT_VERIFIED'
        && await stripe.hasCompletedEvent?.({ sessionId: session.id, createdAt: record.stripe.createdAt, attemptId: record.stripe.attemptId })) {
      return verifyPayment(record, session.id);
    }
    if (!record.stripe.sessionId && session.status === 'open') {
      if (typeof session.url !== 'string' || !session.url.startsWith('https://checkout.stripe.com/')) {
        throw new SmoobuTestCheckoutError('SMOOBU_TEST_STRIPE_SESSION_MISMATCH');
      }
      const recovered = { ...record, stripe: { ...record.stripe, sessionId, checkoutUrl: session.url, state: 'open' } };
      await save(recovered);
      return confirmation(recovered);
    }
    return current;
  }

  return {
    status() {
      return exclusively(async () => {
        const record = await readJournal();
        if (!record) throw new SmoobuTestCheckoutError('SMOOBU_TEST_BOOKING_NOT_FOUND', 404);
        const current = await reconcile(record);
        if (current.state === 'confirmed' && current.stripeState === 'verified') return finishVerifiedPayment(record);
        return reconcilePayment(record, current);
      });
    },

    create({ requestId, checkIn, checkOut, guestCount, adults = guestCount, children = 0, expectedMinor, expectedDepositMinor = 0,
      guestEmail = null, guestFirstName, guestLastName, language = 'fr', termsAcceptance }) {
      return exclusively(async () => {
        if (typeof requestId !== 'string' || !SMOOBU_REQUEST_ID.test(requestId.toLowerCase())) {
          throw new SmoobuTestCheckoutError('INVALID_SMOOBU_TEST_CHECKOUT', 400);
        }
        if (guestCheckout && !termsAcceptance) throw new SmoobuTestCheckoutError('CHECKOUT_TERMS_REQUIRED', 400);
        const guestEmailHash = guestCheckout && guestEmail ? emailHash(guestEmail) : null;
        const sameRequest = record => record.checkIn === checkIn && record.checkOut === checkOut
          && record.guestCount === guestCount && record.totalMinor === expectedMinor
          && (record.depositMinor ?? 0) === expectedDepositMinor
          && (record.adults ?? guestCount) === adults && (record.children ?? 0) === children;
        const archived = await readJournal(archivedPath(requestId));
        if (archived) {
          if (!sameRequest(archived)) throw new SmoobuTestCheckoutError('SMOOBU_TEST_SLOT_ALREADY_USED');
          return confirmation(archived);
        }
        const prior = await readJournal();
        if (prior) {
          if ((prior.requestId && prior.requestId !== requestId) || !sameRequest(prior)) {
            throw new SmoobuTestCheckoutError('SMOOBU_TEST_SLOT_ALREADY_USED');
          }
          if (prior.guestEmailHash && guestEmailHash && prior.guestEmailHash !== guestEmailHash) {
            throw new SmoobuTestCheckoutError('CHECKOUT_EMAIL_CHANGED');
          }
          const current = await reconcile(prior);
          // Record a new acceptance when resuming an unpaid checkout created before this requirement.
          if (termsAcceptance && !prior.termsAcceptance && current.state === 'confirmed'
              && !['verified', 'paid'].includes(current.stripeState)) {
            await save({ ...await readJournal(), termsAcceptance });
          }
          return current;
        }

        const firstName = guestCheckout ? guestName(guestFirstName) : 'Test';
        const lastName = guestCheckout ? guestName(guestLastName) : 'Chez Nours';
        if (guestCheckout && !guestEmailHash) throw new SmoobuTestCheckoutError('INVALID_GUEST_EMAIL', 400);
        if (!firstName || !lastName) throw new SmoobuTestCheckoutError('INVALID_GUEST_NAME', 400);
        const quote = await pricing.readQuote({ checkIn, checkOut, guestCount, ...(guestCheckout ? { adults } : {}) });
        const depositMinor = quote.depositMinor ?? await readDepositMinor();
        if (!quote.available || quote.totalMinor === null || quote.totalMinor !== expectedMinor || expectedDepositMinor !== depositMinor
            || !Number.isSafeInteger(quote.totalMinor + depositMinor)) {
          throw new SmoobuTestCheckoutError('SMOOBU_TEST_QUOTE_CHANGED');
        }
        const { apartmentId } = await pricing.readIdentity();
        const record = {
          state: 'processing', marker: 'CN-CHECKOUT-' + randomUUID(), requestId,
          apartmentId, checkIn, checkOut, guestCount, totalMinor: quote.totalMinor,
          ...(quote.cleaningFeeMinor ? { cleaningFeeMinor: quote.cleaningFeeMinor } : {}),
          ...(quote.touristTaxMinor ? { touristTaxMinor: quote.touristTaxMinor } : {}),
          ...(depositMinor ? { depositMinor } : {}),
          ...(guestCheckout ? { adults, children } : {}),
          ...(guestEmailHash ? { guestEmailHash, language } : {}),
          ...(termsAcceptance ? { termsAcceptance } : {}),
        };
        if ((await listStay(record)).some(row => row.type !== 'cancellation' && row.arrival < checkOut && row.departure > checkIn)) {
          throw new SmoobuTestCheckoutError('SMOOBU_TEST_QUOTE_CHANGED');
        }
        try { await save(record, true); }
        catch (error) {
          if (error.code === 'EEXIST') throw new SmoobuTestCheckoutError('SMOOBU_TEST_BOOKING_PROCESSING');
          throw error;
        }
        const body = {
          apartmentId, arrivalDate: checkIn, departureDate: checkOut, channelId: 13,
          firstName, lastName, email: guestEmailHash ? guestEmail : STAGING_GUEST_EMAIL,
          adults, ...(guestCheckout ? { children } : {}),
          language: guestEmailHash ? language : 'fr', price: quote.totalMinor / 100, priceStatus: 0, notice: record.marker,
          ...(depositMinor ? { deposit: depositMinor / 100, depositStatus: 0 } : {}),
        };
        if (record.touristTaxMinor) {
          const accommodationMinor = record.totalMinor - (record.cleaningFeeMinor ?? 0) - record.touristTaxMinor;
          body.priceElements = [
            { type: 'basePrice', name: 'Hébergement', amount: accommodationMinor / 100, currencyCode: 'EUR', sortOrder: 1 },
            ...(record.cleaningFeeMinor ? [{
              type: 'cleaningFee', name: CLEANING_FEE_LABEL.fr, amount: record.cleaningFeeMinor / 100, currencyCode: 'EUR', sortOrder: 4,
            }] : []),
            { type: 'addon', name: TOURIST_TAX_LABEL.fr, amount: record.touristTaxMinor / 100, currencyCode: 'EUR', sortOrder: 5 },
          ];
        }
        // A missing response cannot safely justify a second POST.
        try {
          const response = await signedSmoobuRequest({ method: 'POST', path: '/api/reservations', body, ...credentials });
          await response.body?.cancel();
        } catch { /* Reconcile by the persisted marker. */ }
        return reconcile(record);
      });
    },

    publishStayLink(bookingId) {
      return exclusively(async () => {
        const record = await getRecord(bookingId);
        if (!prepareStayLink || !guestCheckout || record.state !== 'confirmed'
            || record.stripe?.state !== 'paid' || !record.guestEmailHash) {
          return confirmation(record);
        }
        let link;
        try {
          link = await prepareStayLink(record);
        } catch {
          throw new SmoobuTestCheckoutError('SMOOBU_STAY_LINK_PENDING', 502);
        }
        if (!link) return confirmation(record);
        delete record.guestEmailHash;
        await save(record);
        return confirmation(record);
      });
    },

    reset(bookingId) {
      return exclusively(async () => {
        const record = await getRecord(bookingId);
        const result = await reconcile(record);
        if (result.state !== 'cancelled') throw new SmoobuTestCheckoutError('SMOOBU_TEST_BOOKING_NOT_CANCELLED');
        if (record.stripe && !['paid', 'expired'].includes(result.stripeState)) {
          if (!stripe || !record.stripe.sessionId) throw new SmoobuTestCheckoutError('SMOOBU_TEST_STRIPE_PENDING');
          const { session } = await readStripeSession(record, record.stripe.sessionId);
          if (session.status === 'open') await stripe.expireSession(session.id);
          const final = await readStripeSession(record, session.id);
          if (final.session.status !== 'expired') throw new SmoobuTestCheckoutError('SMOOBU_TEST_STRIPE_PENDING');
          await save({ ...record, state: 'cancelled', stripe: { ...record.stripe, state: 'expired' } });
        }
        const archive = archivedPath(record.requestId ?? record.bookingId);
        await link(journal, archive).catch(async error => {
          if (error.code !== 'EEXIST') throw error;
          const archived = await readJournal(archive);
          if (archived?.state !== 'cancelled' || archived.marker !== record.marker) throw error;
        });
        await unlink(journal);
        return { state: 'ready' };
      }, true);
    },

    cancel(bookingId, { unpaidOnly = false } = {}) {
      return exclusively(async () => {
        const record = await getRecord(bookingId);
        const current = await reconcile(record);
        if (current.state === 'cancelled') return current;
        if (unpaidOnly && ['verified', 'paid'].includes(current.stripeState)) return current;
        if (record.stripe && !['paid', 'expired'].includes(current.stripeState)) {
          if (!stripe || !record.stripe.sessionId) throw new SmoobuTestCheckoutError('SMOOBU_TEST_STRIPE_PENDING');
          const { session } = await readStripeSession(record, record.stripe.sessionId);
          if (unpaidOnly && session.status === 'complete') return current;
          if (session.status === 'open') await stripe.expireSession(session.id);
          const final = await readStripeSession(record, session.id);
          if (final.session.status !== 'expired') throw new SmoobuTestCheckoutError('SMOOBU_TEST_STRIPE_PENDING');
          return cancelBooking({ ...record, stripe: { ...record.stripe, state: 'expired' } });
        }
        return cancelBooking(await readJournal());
      }, true);
    },

    startStripe(bookingId) {
      return exclusively(async () => {
        if (!stripe) throw new SmoobuTestCheckoutError('NOT_FOUND', 404);
        let record = await getRecord(bookingId);
        const current = await reconcile(record);
        if (current.state !== 'confirmed' || ![null, 'open', 'creating'].includes(current.stripeState)) {
          throw new SmoobuTestCheckoutError('SMOOBU_TEST_STRIPE_UNAVAILABLE');
        }
        if (record.stripe?.sessionId) {
          const { session } = await readStripeSession(record, record.stripe.sessionId);
          if (session.status !== 'open') throw new SmoobuTestCheckoutError('SMOOBU_TEST_STRIPE_PENDING');
          return { checkoutUrl: record.stripe.checkoutUrl };
        }
        if (guestCheckout && !record.termsAcceptance) throw new SmoobuTestCheckoutError('CHECKOUT_TERMS_REQUIRED', 400);
        const replay = Boolean(record.stripe);
        if (!replay) {
          const createdAt = now();
          record = { ...record, stripe: {
            state: 'creating', attemptId: guestCheckout ? record.requestId : randomUUID(), createdAt,
            expiresAt: new Date(createdAt + 40 * 60_000).toISOString(),
            holdExpiresAt: new Date(createdAt + 45 * 60_000).toISOString(),
          } };
          await save(record);
        }
        const result = await stripe.adapter.createCheckoutSession({
          ...stripeSnapshot(record),
          idempotencyKey: (accountMode === 'live' ? 'cn_live_smoobu_' : 'cn_m1_smoobu_') + record.stripe.attemptId,
          idempotentReplay: replay,
        });
        await save({ ...record, stripe: { ...record.stripe, ...result, state: 'open' } });
        return { checkoutUrl: result.checkoutUrl };
      });
    },

    async ingestStripeWebhook(rawBody, signature) {
      return this.ingestVerifiedStripeEvent(await resolveStripeWebhook(stripe.adapter, rawBody, signature));
    },

    ingestVerifiedStripeEvent({ event, supported }) {
      if (!supported || !['checkout.session.completed', 'checkout.session.expired'].includes(event.type)) return { ignored: true };
      return exclusively(async () => {
        const record = await readJournal();
        const eventSession = event.data?.object;
        if (!record?.stripe || eventSession?.metadata?.attempt_id !== record.stripe.attemptId) return { ignored: true };
        if (record.stripe.sessionId && eventSession.id !== record.stripe.sessionId) {
          throw new SmoobuTestCheckoutError('SMOOBU_TEST_STRIPE_SESSION_MISMATCH');
        }
        const { session, verdict } = await readStripeSession(record, eventSession.id);
        if (event.type === 'checkout.session.expired') {
          if (session.status !== 'expired') return { ignored: true };
          const current = await reconcile(record);
          if (current.state === 'cancelled') return current;
          return cancelBooking({ ...record, stripe: { ...record.stripe, state: 'expired', sessionId: session.id } });
        }
        if (verdict.classification !== 'PAYMENT_VERIFIED') return { ignored: true };
        return verifyPayment(record, session.id);
      }, true);
    },
  };
}
