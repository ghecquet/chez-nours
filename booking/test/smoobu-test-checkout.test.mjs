import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createSmoobuGuestCheckout } from '../services/smoobu/src/guest-checkout.mjs';
import { createSmoobuTestCheckout } from '../services/smoobu/src/test-checkout.mjs';
import { createBookingServer } from '../server/app.mjs';
import { createAirbnbStays } from '../server/airbnb-stays.mjs';
import { StripeTestAdapterError } from '../services/identity/src/stripe-test-adapter.mjs';

test('Smoobu staging checkout requires a key, recovers one booking after a lost response and verifies cancellation', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'smoobu-test-checkout-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  let origin;
  let booking;
  let pricedGuestCount;
  let creates = 0;
  let cancels = 0;
  let paidUpdates = 0;
  let depositPaid = false;
  let confirmationSends = 0;
  const stayLinks = new Map();
  let linkWrites = 0;
  let loseLinkResponse = false;
  let stripeCreates = 0;
  let session;
  let retrievedEvent = false;
  let guestCleaningFee = 0;
  let guestTouristTax = 0;
  const stripe = {
    adapter: {
      async createCheckoutSession({ attemptId, quote }) {
        stripeCreates++;
        const depositMinor = (booking.deposit ?? 0) * 100;
        assert.equal(quote.totalMinor, 24000 + guestTouristTax + depositMinor);
        assert.deepEqual(quote.lineItems.map(item => item.amountMinor), [
          24000 - guestCleaningFee, ...(guestCleaningFee ? [guestCleaningFee] : []),
          ...(guestTouristTax ? [guestTouristTax] : []), ...(depositMinor ? [depositMinor] : []),
        ]);
        session = { id: 'cs_test_mock', livemode: false, status: 'open', metadata: { attempt_id: attemptId } };
        return { sessionId: session.id, checkoutUrl: 'https://checkout.stripe.com/test' };
      },
      async retrieveCheckoutSession() { return session; },
      verifyWebhook(raw, signature) {
        if (signature !== 'test-signature') throw new StripeTestAdapterError('STRIPE_WEBHOOK_SIGNATURE_INVALID');
        return { event: JSON.parse(raw), supported: true };
      },
      validateRetrievedSession({ session: received }) {
        return { classification: received.status === 'complete' ? 'PAYMENT_VERIFIED' : 'VERIFYING' };
      },
    },
    async expireSession() { session.status = 'expired'; },
    async hasCompletedEvent({ sessionId, attemptId }) {
      return retrievedEvent && session.id === sessionId && session.metadata.attempt_id === attemptId;
    },
  };
  const enteredCreate = Promise.withResolvers();
  const releaseCreate = Promise.withResolvers();
  const config = {
    key: 'stub', secret: 'stub', journal: join(directory, 'journal.json'), stripe,
    pricing: {
      readIdentity: async () => ({ apartmentId: 7 }),
      readMaxGuests: async () => 4,
      async readQuote({ guestCount }) {
        pricedGuestCount = guestCount;
        return { available: true, totalMinor: 24000 };
      },
    },
    async fetchImpl(url, options) {
      if (url.pathname === '/api/custom-placeholders') {
        if (options.method === 'GET') return Response.json({ customPlaceholders: [...stayLinks.values()] });
        const field = JSON.parse(options.body);
        assert.equal(booking['price-paid'], 'Yes');
        assert.equal(field.key, 'stayLink');
        assert.equal(field.type, 1);
        assert.equal(field.foreignId, booking.id);
        stayLinks.set(booking.id, { id: booking.id, ...field });
        linkWrites++;
        if (loseLinkResponse) {
          loseLinkResponse = false;
          throw new Error('test drops the stay link response');
        }
        return Response.json({ status: 201 }, { status: 201 });
      }
      if (url.pathname.endsWith('/messages/send-message-to-guest')) {
        confirmationSends++;
        throw new Error('Checkout must leave confirmation delivery to the Smoobu template.');
      }
      if (options.method === 'POST') {
        creates++;
        const body = JSON.parse(options.body);
        assert.equal(body.price, (24000 + guestTouristTax) / 100);
        if (guestTouristTax) {
          assert.deepEqual(body.priceElements.map(item => [item.type, item.amount]), [
            ['basePrice', (24000 - guestCleaningFee) / 100], ['cleaningFee', guestCleaningFee / 100], ['addon', guestTouristTax / 100],
          ]);
        }
        assert.equal(body.priceStatus, 0);
        assert.equal(body.email, creates <= 3 ? 'm11-checkout@example.invalid' : 'visitor@example.test');
        if (body.email === 'visitor@example.test') {
          assert.equal(body.firstName, 'Éloïse');
          assert.equal(body.lastName, 'D’Arcy-Martin');
        }
        booking = {
          id: 70 + creates, apartment: { id: 7 }, channel: { id: 44, name: 'Direct' },
          arrival: body.arrivalDate, departure: body.departureDate,
          notice: body.notice, type: 'reservation', 'is-blocked-booking': false, 'price-paid': 'No', price: body.price,
          adults: body.adults, children: body.children ?? 0, email: body.email, language: body.language,
          ...(body.deposit ? { deposit: body.deposit, 'deposit-paid': body.depositStatus ? 'Yes' : 'No' } : {}),
        };
        enteredCreate.resolve();
        await releaseCreate.promise;
        throw new Error('test drops the provider response');
      }
      if (options.method === 'DELETE') {
        cancels++;
        booking.type = 'cancellation';
      }
      if (options.method === 'PUT') {
        paidUpdates++;
        assert.deepEqual(JSON.parse(options.body), { priceStatus: 1, ...(booking.deposit ? { depositStatus: 1 } : {}) });
        booking['price-paid'] = 'Yes';
        if (booking.deposit && depositPaid) booking['deposit-paid'] = 'Yes';
      }
      if (url.pathname === '/api/reservations') {
        return Response.json({ bookings: booking ? [booking] : [], total_items: booking ? 1 : 0, page_count: 1 });
      }
      assert.equal(url.pathname, '/api/reservations/' + booking.id);
      return Response.json(booking);
    },
  };
  const smoobuTestCheckout = createSmoobuTestCheckout(config);
  const server = createBookingServer({
    bookingDemoService: { maxGuests: 6 }, demoMailKey: 'demo', smoobuTestAccessKey: 'restricted', smoobuStripeEnabled: true,
    expectedOrigin: () => origin, smoobuTestCheckout,
    publicDirectory: fileURLToPath(new URL('../public/', import.meta.url)),
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  origin = 'http://127.0.0.1:' + server.address().port;
  const checkIn = new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10);
  const checkOut = new Date(Date.now() + 62 * 86400000).toISOString().slice(0, 10);
  const input = { requestId: randomUUID(), checkIn, checkOut, guestCount: 1, expectedMinor: 24000 };
  async function post(action, body, key = 'restricted') {
    const response = await fetch(origin + '/__test/smoobu/' + action, {
      method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', 'X-Smoobu-Test-Key': key },
      body: JSON.stringify(body),
    });
    return { status: response.status, data: await response.json() };
  }
  assert.equal((await post('checkout', input, 'invalid')).status, 403);
  assert.equal((await post('checkout', { ...input, expectedMinor: 1 })).data.code, 'SMOOBU_TEST_QUOTE_CHANGED');
  assert.equal(creates, 0);
  const first = post('checkout', input);
  try {
    await Promise.race([enteredCreate.promise, first]);
    assert.equal(creates, 1);
    assert.deepEqual(await post('checkout', input), { status: 409, data: { code: 'SMOOBU_TEST_BOOKING_PROCESSING' } });
  } finally { releaseCreate.resolve(); }
  const created = await first;
  assert.equal(created.data.bookingId, 71);
  assert.equal(created.data.state, 'confirmed');
  assert.deepEqual(await createSmoobuTestCheckout(config).create(input), created.data);
  assert.equal(creates, 1);
  const open = await post('stripe-session', { bookingId: 71 });
  assert.equal(open.status, 200);
  assert.equal(open.data.checkoutUrl, 'https://checkout.stripe.com/test');
  assert.deepEqual(await post('stripe-session', { bookingId: 71 }), open);
  assert.deepEqual(await createSmoobuTestCheckout(config).startStripe(71), open.data);
  assert.equal(stripeCreates, 1);
  session.status = 'complete';
  async function webhook(signature) {
    return fetch(origin + '/api/v1/webhooks/stripe-smoobu-test', {
      method: 'POST', headers: { 'Stripe-Signature': signature },
      body: JSON.stringify({ type: 'checkout.session.completed', data: { object: session } }),
    });
  }
  assert.equal((await webhook('invalid')).status, 400);
  assert.equal(paidUpdates, 0);
  assert.equal((await (await webhook('test-signature')).json()).stripeState, 'paid');
  assert.equal((await (await webhook('test-signature')).json()).stripeState, 'paid');
  assert.equal(paidUpdates, 1);
  assert.equal((await post('cancel', { bookingId: 72 })).status, 404);
  assert.equal((await post('cancel', { bookingId: 71 })).data.state, 'cancelled');
  assert.equal((await post('status', {})).data.state, 'cancelled');
  assert.equal((await post('checkout', input)).data.state, 'cancelled');
  assert.equal(creates, 1);
  assert.equal(cancels, 1);
  assert.equal((await post('reset', { bookingId: 71 })).data.state, 'ready');
  assert.equal((await post('status', {})).status, 404);
  assert.equal((await post('checkout', input)).data.state, 'cancelled');
  assert.equal(creates, 1);

  const next = await post('checkout', { ...input, requestId: randomUUID() });
  assert.equal(next.data.bookingId, 72);
  assert.equal((await post('reset', { bookingId: 72 })).status, 409);
  await post('stripe-session', { bookingId: 72 });
  assert.equal((await post('status', {})).data.stripeState, 'open');
  session.status = 'complete';
  assert.equal((await post('status', {})).data.stripeState, 'open');
  retrievedEvent = true;
  assert.equal((await post('status', {})).data.stripeState, 'paid');
  assert.equal(paidUpdates, 2);
  await post('cancel', { bookingId: 72 });
  await post('reset', { bookingId: 72 });

  const abandoned = await post('checkout', { ...input, requestId: randomUUID() });
  assert.equal(abandoned.data.bookingId, 73);
  await post('stripe-session', { bookingId: 73 });
  session.status = 'expired';
  const expired = await post('status', {});
  assert.equal(expired.data.state, 'cancelled');
  assert.equal(expired.data.stripeState, 'expired');
  assert.equal(paidUpdates, 2);

  const stayLinksService = createAirbnbStays({
    ...config, directChannelId: 44, origin: 'https://staging.chez-nours.com', linkSecret: 'test-secret'.repeat(4),
  });
  const guestServer = createBookingServer({
    bookingDemoService: { maxGuests: 6 }, demoMailKey: 'demo', expectedOrigin: () => guestOrigin,
    smoobuTestCheckout, smoobuTestAccessKey: 'restricted', smoobuStripeEnabled: true, smoobuPricing: config.pricing,
    smoobuGuestCheckout: createSmoobuGuestCheckout({
      ...config, directory: join(directory, 'guest'), prepareStayLink: stayLinksService.publishDirect,
    }),
    airbnbStays: stayLinksService,
    publicDirectory: fileURLToPath(new URL('../public/', import.meta.url)),
  });
  await new Promise(resolve => guestServer.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => guestServer.close(resolve)));
  const guestOrigin = 'http://127.0.0.1:' + guestServer.address().port;
  const guestBody = {
    requestId: randomUUID(), checkIn, checkOut, expectedMinor: 24000, adults: 2, children: 1,
    guestEmail: 'Visitor@example.test', guestFirstName: '  Éloïse  ', guestLastName: 'D’Arcy-Martin', language: 'es',
  };
  async function guestPost(path, body) {
    const response = await fetch(guestOrigin + '/api/v1/checkout' + path, {
      method: 'POST', headers: { Origin: guestOrigin, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return { status: response.status, data: await response.json() };
  }
  const guestHtml = await (await fetch(guestOrigin + '/?smoobu-test=1&local-demo=1')).text();
  assert.match(guestHtml, /data-guest-checkout="enabled"/);
  assert.match(guestHtml, /data-max-guests="4"/);
  assert.doesNotMatch(guestHtml, /data-smoobu-test-checkout=|__CN_LOCAL_DEMO__/);
  const quote = await fetch(guestOrigin + '/api/v1/quotes', {
    method: 'POST', headers: { Origin: guestOrigin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ checkIn, checkOut, adults: 2, children: 1 }),
  });
  const { guestCount, adults, children, terms, termsByLanguage } = await quote.json();
  assert.deepEqual({ guestCount, adults, children }, { guestCount: 3, adults: 2, children: 1 });
  assert.equal(terms.version, '2026-12-16');
  assert.deepEqual(terms, termsByLanguage.fr);
  for (const [language, localized] of Object.entries(termsByLanguage)) {
    const document = await fetch(guestOrigin + localized.url);
    assert.equal(document.status, 200);
    assert.match(document.headers.get('cache-control'), /no-transform/);
    const documentBytes = Buffer.from(await document.arrayBuffer());
    assert.equal(localized.sha256, createHash('sha256').update(documentBytes).digest('hex'));
    assert.ok(documentBytes.toString().includes(`<html lang="${language}">`));
    assert.equal([...documentBytes.toString().matchAll(/<h2 id="article-\d+">/g)].length, 16);
  }
  const noTerms = await guestPost('', guestBody);
  assert.equal(noTerms.status, 400);
  assert.equal(noTerms.data.code, 'CHECKOUT_TERMS_REQUIRED');
  const spanishTerms = termsByLanguage.es;
  guestBody.termsAcceptance = { accepted: true, version: spanishTerms.version, sha256: spanishTerms.sha256 };
  const notScrolled = await guestPost('', guestBody);
  assert.equal(notScrolled.status, 400);
  assert.equal(notScrolled.data.code, 'CHECKOUT_TERMS_SCROLL_REQUIRED');
  guestBody.termsAcceptance.scrolledToEnd = true;
  const staleTerms = await guestPost('', { ...guestBody, termsAcceptance: { ...guestBody.termsAcceptance, sha256: terms.sha256 } });
  assert.equal(staleTerms.status, 409);
  assert.equal(staleTerms.data.code, 'CHECKOUT_TERMS_CHANGED');
  assert.equal(creates, 3);
  assert.equal(stripeCreates, 3);
  assert.equal(pricedGuestCount, 3);
  assert.equal((await guestPost('', { ...guestBody, adults: 0 })).status, 400);
  assert.equal((await guestPost('', { ...guestBody, children: -1 })).status, 400);
  assert.equal((await guestPost('', { ...guestBody, children: 5 })).status, 422);
  assert.equal((await guestPost('', { ...guestBody, children: 3 })).status, 422);
  assert.equal((await guestPost('', { ...guestBody, guestEmail: 'invalid' })).status, 400);
  const missingName = await guestPost('', { ...guestBody, guestFirstName: '' });
  assert.equal(missingName.data.code, 'INVALID_GUEST_NAME');
  const contenders = [guestBody, { ...guestBody, requestId: randomUUID() }];
  const outcomes = await Promise.all(contenders.map(candidate => guestPost('', candidate)));
  assert.deepEqual(outcomes.map(result => result.status).sort(), [200, 409]);
  const winner = outcomes.findIndex(result => result.status === 200);
  const journal = join(directory, 'guest', contenders[winner].requestId);
  const acceptance = JSON.parse(await readFile(journal, 'utf8')).termsAcceptance;
  assert.deepEqual(acceptance, { ...spanishTerms, language: 'es', scrolledToEnd: true, acceptedAt: new Date(acceptance.acceptedAt).toISOString() });
  assert.deepEqual(await guestPost('', contenders[winner]), outcomes[winner]);
  assert.deepEqual(JSON.parse(await readFile(journal, 'utf8')).termsAcceptance, acceptance);
  assert.equal((await guestPost('', { ...contenders[winner], adults: 1, children: 2 })).status, 409);
  assert.equal(pricedGuestCount, 3);
  assert.equal(booking.adults, 2);
  assert.equal(booking.children, 1);
  assert.equal(booking.email, 'visitor@example.test');
  assert.equal((await guestPost('', { ...contenders[winner], guestEmail: 'other@example.test' })).data.code, 'CHECKOUT_EMAIL_CHANGED');
  assert.equal(creates, 4);
  assert.equal(stripeCreates, 4);
  assert.equal((await guestPost('/status', { requestId: randomUUID() })).status, 404);
  const cancelledGuest = (await guestPost('/cancel', contenders[winner])).data;
  assert.equal(cancelledGuest.state, 'cancelled');
  assert.equal(cancelledGuest.adults, 2);
  assert.equal(cancelledGuest.children, 1);

  const paidBody = { ...guestBody, requestId: randomUUID() };
  assert.equal((await guestPost('', paidBody)).status, 200);
  assert.equal(stayLinks.size, 0);
  session.status = 'complete';
  const sendCompleted = () => fetch(guestOrigin + '/api/v1/webhooks/stripe-smoobu-test', {
    method: 'POST', headers: { 'Stripe-Signature': 'test-signature' },
    body: JSON.stringify({ type: 'checkout.session.completed', data: { object: session } }),
  });
  loseLinkResponse = true;
  const pendingLink = await sendCompleted();
  assert.equal(pendingLink.status, 502);
  assert.equal((await pendingLink.json()).code, 'SMOOBU_STAY_LINK_PENDING');
  const paidEvent = await sendCompleted();
  assert.equal(paidEvent.status, 200);
  const confirmed = await paidEvent.json();
  assert.equal(confirmed.stripeState, 'paid');
  assert.equal(JSON.stringify(confirmed).includes('example.test'), false);
  const { defaultValue } = stayLinks.get(confirmed.bookingId);
  assert.match(defaultValue, /^https:\/\/staging\.chez-nours\.com\/mon-sejour\/#/);
  assert.equal(JSON.stringify(confirmed).includes(defaultValue), false);
  assert.equal(linkWrites, 1);
  const token = new URL(defaultValue).hash.slice(1);
  const openStay = () => fetch(guestOrigin + '/mon-sejour/session', {
    method: 'POST', headers: { Origin: guestOrigin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  });
  const opened = await openStay();
  assert.equal(opened.status, 200);
  assert.deepEqual(await opened.json(), {
    reference: String(confirmed.bookingId), arrival: checkIn, departure: checkOut, guideAvailable: false, channel: 'direct', totalMinor: 24000,
  });
  assert.equal((await stayLinksService.fromToken(token, { includeIdentity: true })).email, 'visitor@example.test');
  booking.email = 'changed@example.test';
  assert.equal((await openStay()).status, 404);
  booking.email = 'visitor@example.test';
  booking['price-paid'] = 'No';
  assert.equal((await openStay()).status, 404);
  booking['price-paid'] = 'Yes';
  assert.equal(booking.language, 'es');
  assert.equal((await guestPost('/cancel', paidBody)).data.stripeState, 'paid');
  assert.equal((await guestPost('', paidBody)).data.booking.stripeState, 'paid');
  assert.equal(creates, 5);

  const laterStay = {
    ...guestBody, requestId: randomUUID(), checkIn: checkOut,
    checkOut: new Date(Date.parse(checkOut) + 2 * 86400000).toISOString().slice(0, 10),
  };
  assert.equal((await guestPost('', laterStay)).status, 200);
  session.status = 'complete';
  const uncertain = await (await sendCompleted()).json();
  assert.equal(uncertain.stripeState, 'paid');
  assert.ok(stayLinks.has(uncertain.bookingId));

  const mismatchedStay = {
    ...guestBody, requestId: randomUUID(), checkIn: laterStay.checkOut,
    checkOut: new Date(Date.parse(laterStay.checkOut) + 2 * 86400000).toISOString().slice(0, 10),
  };
  assert.equal((await guestPost('', mismatchedStay)).status, 200);
  session.status = 'complete';
  booking.email = 'changed@example.test';
  const mismatched = await (await sendCompleted()).json();
  assert.equal(mismatched.stripeState, 'paid');
  assert.equal(stayLinks.has(mismatched.bookingId), false);

  let configuredDeposit = 25_000;
  guestCleaningFee = 6_000;
  guestTouristTax = 648;
  const depositPricing = {
    ...config.pricing,
    async readQuote() {
      return { available: true, totalMinor: 24_000 + guestTouristTax, depositMinor: configuredDeposit,
        cleaningFeeMinor: guestCleaningFee, touristTaxMinor: guestTouristTax };
    },
  };
  const withDeposit = createSmoobuGuestCheckout({
    ...config, directory: join(directory, 'guest-with-deposit'), pricing: depositPricing,
    readDepositMinor: async () => assert.fail('Checkout must use the deposit from the Smoobu quote'),
    prepareStayLink: stayLinksService.publishDirect,
  });
  const depositServer = createBookingServer({
    bookingDemoService: { maxGuests: 6 }, demoMailKey: 'demo', expectedOrigin: () => depositOrigin,
    smoobuStripeEnabled: true, smoobuPricing: depositPricing, smoobuGuestCheckout: withDeposit,
    publicDirectory: fileURLToPath(new URL('../public/', import.meta.url)),
  });
  await new Promise(resolve => depositServer.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => depositServer.close(resolve)));
  const depositOrigin = 'http://127.0.0.1:' + depositServer.address().port;
  const depositBody = {
    ...guestBody, requestId: randomUUID(), expectedMinor: 24_648, expectedDepositMinor: 25_000, checkIn: mismatchedStay.checkOut,
    checkOut: new Date(Date.parse(mismatchedStay.checkOut) + 2 * 86400000).toISOString().slice(0, 10),
  };
  const depositRequest = (path, body, signature) => fetch(depositOrigin + path, {
    method: 'POST', headers: { Origin: depositOrigin, 'Content-Type': 'application/json',
      ...(signature ? { 'Stripe-Signature': signature } : {}) },
    body: JSON.stringify(body),
  });
  const depositQuote = await (await depositRequest('/api/v1/quotes', depositBody)).json();
  assert.equal(depositQuote.totalMinor, 24_648);
  assert.equal(depositQuote.depositMinor, 25_000);
  assert.equal(depositQuote.cleaningFeeMinor, 6_000);
  assert.deepEqual(depositQuote.lineItems.map(item => item.amountMinor), [18_000, 6_000, 648]);
  assert.equal(depositQuote.paymentTotalMinor, 49_648);
  const createsBeforeDeposit = creates;
  const stale = await depositRequest('/api/v1/checkout', { ...depositBody, expectedDepositMinor: 1 });
  assert.equal(stale.status, 409);
  assert.equal((await stale.json()).code, 'SMOOBU_TEST_QUOTE_CHANGED');
  assert.equal(creates, createsBeforeDeposit);
  const charged = await depositRequest('/api/v1/checkout', depositBody);
  assert.equal(charged.status, 200);
  assert.equal(booking.price, 246.48);
  assert.equal(booking.deposit, 250);
  assert.equal(booking['deposit-paid'], 'No');
  assert.equal(creates, createsBeforeDeposit + 1);
  configuredDeposit = 30_000;
  guestCleaningFee = 7_000;
  assert.equal((await (await depositRequest('/api/v1/quotes', depositBody)).json()).depositMinor, 30_000);
  assert.equal((await depositRequest('/api/v1/checkout', depositBody)).status, 200);
  assert.equal(creates, createsBeforeDeposit + 1);
  session.status = 'complete';
  const depositWebhook = () => depositRequest('/api/v1/webhooks/stripe-smoobu-test', {
    type: 'checkout.session.completed', data: { object: session },
  }, 'test-signature');
  assert.equal((await depositWebhook()).status, 502);
  depositPaid = true;
  const depositConfirmation = await (await depositWebhook()).json();
  assert.equal(depositConfirmation.stripeState, 'paid');
  assert.equal(depositConfirmation.depositMinor, 25_000);
  assert.equal(depositConfirmation.cleaningFeeMinor, 6_000);
  assert.equal(depositConfirmation.touristTaxMinor, 648);
  assert.equal(depositConfirmation.paymentTotalMinor, 49_648);
  booking['deposit-paid'] = 'No'; // The operator may mark the deposit refunded after checkout.
  const afterRefund = await (await depositRequest('/api/v1/checkout/status', { requestId: depositBody.requestId })).json();
  assert.equal(afterRefund.stripeState, 'paid');
  assert.ok(stayLinks.has(depositConfirmation.bookingId));
  assert.equal(confirmationSends, 0);
});

test('production Stripe webhook uses its own route and verifies the raw signed body', async t => {
  let origin;
  let deliveries = 0;
  const server = createBookingServer({
    bookingDemoService: { maxGuests: 4 }, demoMailKey: 'fixture',
    expectedOrigin: () => origin, smoobuStripeEnabled: true, smoobuStripeLive: true,
    smoobuGuestCheckout: {
      async ingestStripeWebhook(rawBody, signature) {
        assert.equal(rawBody.toString(), '{"fixture":true}');
        if (signature !== 'fixture-signature') throw new StripeTestAdapterError('STRIPE_WEBHOOK_SIGNATURE_INVALID', 400);
        deliveries += 1;
        return { ignored: true };
      },
    },
    publicDirectory: fileURLToPath(new URL('../public/', import.meta.url)),
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  origin = 'http://127.0.0.1:' + server.address().port;
  const post = (path, signature) => fetch(origin + path, {
    method: 'POST', headers: { 'stripe-signature': signature, 'content-type': 'application/json' },
    body: '{"fixture":true}',
  });
  assert.equal((await post('/api/v1/webhooks/stripe', 'invalid')).status, 400);
  assert.equal((await post('/api/v1/webhooks/stripe', 'fixture-signature')).status, 200);
  assert.equal((await post('/api/v1/webhooks/stripe-smoobu-test', 'fixture-signature')).status, 403);
  assert.equal(deliveries, 1);
});
