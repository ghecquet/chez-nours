import { resolveStripeWebhook } from '../../identity/src/stripe-test-adapter.mjs';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createSmoobuTestCheckout, SMOOBU_REQUEST_ID, SmoobuTestCheckoutError } from './test-checkout.mjs';

export function createSmoobuGuestCheckout({ directory, readDepositMinor = () => 0, ...options }) {
  // One staging server owns this apartment. Serialize journal and provider work across guest sessions.
  let pending = Promise.resolve();
  function serialize(operation) {
    const result = pending.then(operation);
    pending = result.catch(() => {});
    return result;
  }

  function checkout(requestId) {
    if (typeof requestId !== 'string' || !SMOOBU_REQUEST_ID.test(requestId)) {
      throw new SmoobuTestCheckoutError('INVALID_CHECKOUT', 400);
    }
    return createSmoobuTestCheckout({ ...options, readDepositMinor, journal: join(directory, requestId), guestCheckout: true });
  }

  async function checkForOverlap({ requestId, checkIn, checkOut }) {
    const journals = await readdir(directory).catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return [];
    });
    for (const id of journals) {
      if (id === requestId || !SMOOBU_REQUEST_ID.test(id)) continue;
      const record = JSON.parse(await readFile(join(directory, id), 'utf8'));
      if (record.state === 'cancelled' || record.checkIn >= checkOut || record.checkOut <= checkIn) continue;
      // An uncertain write must retain its claim until a subsequent read can verify the outcome.
      const current = await checkout(id).status();
      if (current.state !== 'cancelled') throw new SmoobuTestCheckoutError('SMOOBU_TEST_QUOTE_CHANGED');
    }
  }

  function preparePaidStay(flow, booking) {
    return booking.state === 'confirmed' && booking.stripeState === 'paid' ? flow.publishStayLink(booking.bookingId) : booking;
  }

  return {
    readDepositMinor,
    start(input) {
      const flow = checkout(input.requestId);
      return serialize(async () => {
        await checkForOverlap(input);
        const booking = await flow.create(input);
        if (booking.state === 'cancelled' || ['paid', 'verified'].includes(booking.stripeState)) return { booking };
        try {
          return await flow.startStripe(booking.bookingId);
        } catch (error) {
          if (error.code !== 'SMOOBU_TEST_STRIPE_PENDING') throw error;
          return { booking: await flow.status() };
        }
      });
    },
    status(requestId, { cancel = false } = {}) {
      const flow = checkout(requestId);
      return serialize(async () => {
        const booking = await flow.status();
        if (cancel && booking.state === 'confirmed' && !['verified', 'paid'].includes(booking.stripeState)) {
          return flow.cancel(booking.bookingId, { unpaidOnly: true });
        }
        return preparePaidStay(flow, booking);
      });
    },
    async ingestStripeWebhook(rawBody, signature, priorCheckout) {
      const verified = await resolveStripeWebhook(options.stripe.adapter, rawBody, signature);
      const id = verified.event.data?.object?.metadata?.attempt_id;
      if (!verified.supported || typeof id !== 'string' || !SMOOBU_REQUEST_ID.test(id)) return { ignored: true };
      return serialize(async () => {
        const flow = checkout(id);
        const result = await flow.ingestVerifiedStripeEvent(verified);
        return result.ignored && priorCheckout ? priorCheckout.ingestVerifiedStripeEvent(verified) : preparePaidStay(flow, result);
      });
    },
  };
}
