import { sha256 } from './security.mjs';

export const STRIPE_SDK_VERSION = '23.1.0';
export const STRIPE_API_VERSION = '2026-10-28.endive';
export const STRIPE_TEST_WEBHOOK_PATH = '/api/v1/webhooks/stripe-test';

export const STRIPE_TEST_EVENTS = Object.freeze([
  'checkout.session.completed',
  'checkout.session.expired',
  'payment_intent.payment_failed',
  'refund.created',
  'refund.updated',
  'refund.failed',
  'charge.dispute.created',
]);

const THIN_CHECKOUT_EVENTS = new Map([
  ['v1.checkout.session.completed', 'checkout.session.completed'],
  ['v1.checkout.session.expired', 'checkout.session.expired'],
]);

const DELAYED_PAYMENT_EVENTS = new Set([
  'checkout.session.async_payment_succeeded',
  'checkout.session.async_payment_failed',
]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class StripeTestAdapterError extends Error {
  constructor(code, status = 400) {
    super(code);
    this.name = 'StripeTestAdapterError';
    this.code = code;
    this.status = status;
  }
}

function fail(code, status) {
  throw new StripeTestAdapterError(code, status);
}

export async function resolveStripeWebhook(adapter, rawBody, signature) {
  const verified = adapter.verifyWebhook(rawBody, signature);
  if (!verified.supported || !verified.thin) return verified;
  const related = verified.event.related_object;
  if (related?.type !== 'checkout.session') fail('STRIPE_WEBHOOK_RELATED_OBJECT_INVALID', 400);
  // Retrieve by validated session ID through the SDK. Never follow a notification's URL.
  const session = await adapter.retrieveCheckoutSession(related.id);
  if (!session || session.id !== related.id || session.livemode !== verified.event.livemode) {
    fail('STRIPE_WEBHOOK_SESSION_MISMATCH', 502);
  }
  return Object.freeze({ ...verified, event: {
    ...verified.event, type: THIN_CHECKOUT_EVENTS.get(verified.event.type), data: { object: session },
  } });
}

function loopbackBaseUrl(value, allowedPublicOrigins = []) {
  let url;
  try { url = new URL(value); } catch { fail('STRIPE_RETURN_URL_INVALID', 500); }
  const isLoopback = url.protocol === 'http:' && ['127.0.0.1', '[::1]', '::1'].includes(url.hostname);
  const isAllowedPublic = allowedPublicOrigins.includes(url.origin) && url.protocol === 'https:';
  if ((!isLoopback && !isAllowedPublic) || url.username || url.password || url.search || url.hash) {
    fail('STRIPE_RETURN_URL_NOT_LOOPBACK', 500);
  }
  return url.origin;
}

function canonicalQuote(quote, environment = 'SYNTHETIC_REVIEW_FIXTURE') {
  if (!quote || quote.environment !== environment
    || typeof quote.quoteId !== 'string' || !UUID.test(quote.quoteId)
    || typeof quote.flowId !== 'string' || !UUID.test(quote.flowId)
    || quote.currency !== 'EUR' || !Number.isSafeInteger(quote.totalMinor) || quote.totalMinor < 1
    || !Array.isArray(quote.lineItems) || quote.lineItems.length < 1) {
    fail('STRIPE_QUOTE_INVALID', 409);
  }
  if (!quote.stay || typeof quote.stay.checkIn !== 'string' || typeof quote.stay.checkOut !== 'string') {
    fail('STRIPE_QUOTE_INVALID', 409);
  }
  const lineItems = quote.lineItems.map((item) => {
    if (!item || typeof item.label !== 'string' || !item.label.trim() || item.label.length > 120
      || !Number.isSafeInteger(item.amountMinor) || item.amountMinor < 0 || item.currency !== 'EUR') {
      fail('STRIPE_QUOTE_INVALID', 409);
    }
    return { label: item.label.trim(), amountMinor: item.amountMinor, currency: item.currency };
  });
  if (lineItems.reduce((sum, item) => sum + item.amountMinor, 0) !== quote.totalMinor) {
    fail('STRIPE_QUOTE_TOTAL_MISMATCH', 409);
  }
  return {
    quoteId: quote.quoteId,
    flowId: quote.flowId,
    checkIn: quote.stay.checkIn,
    checkOut: quote.stay.checkOut,
    guestCount: Number(quote.guestCount),
    currency: 'EUR',
    totalMinor: quote.totalMinor,
    lineItems,
    pricingVersion: String(quote.pricingVersion ?? ''),
    termsVersion: String(quote.terms?.version ?? ''),
    termsSha256: String(quote.terms?.sha256 ?? ''),
    houseRulesVersion: String(quote.houseRules?.version ?? ''),
    houseRulesSha256: String(quote.houseRules?.sha256 ?? ''),
  };
}

function assertActiveHold(hold, quote, nowMs, environment) {
  if (!hold || hold.environment !== environment
    || typeof hold.holdId !== 'string' || !UUID.test(hold.holdId)
    || hold.flowId !== quote.flowId || hold.quote?.quoteId !== quote.quoteId
    || hold.status !== 'ACTIVE' || hold.paymentStatus !== 'PENDING') {
    fail('STRIPE_HOLD_NOT_ACTIVE', 409);
  }
  const expiresAtMs = Date.parse(hold.expiresAt);
  if (!Number.isFinite(expiresAtMs) || expiresAtMs <= nowMs) fail('STRIPE_HOLD_EXPIRED', 409);
}

function snapshotMetadata(quote, holdId, attemptId, environment) {
  const frozenQuote = canonicalQuote(quote, environment);
  const quoteHash = sha256(JSON.stringify(frozenQuote));
  return {
    environment: environment === 'SMOOBU_LIVE' ? 'chez-nours-live' : 'm1-test',
    attempt_id: attemptId,
    hold_id: holdId,
    quote_id: frozenQuote.quoteId,
    quote_sha256: quoteHash,
    terms_sha256: frozenQuote.termsSha256,
    house_rules_sha256: frozenQuote.houseRulesSha256,
  };
}

export function createStripeTestAdapter(options) {
  return createStripeAdapter({ ...options, accountMode: 'test' });
}

export function createStripeAdapter({ stripe, secretKey, webhookSecret, returnBaseUrl, allowedPublicOrigins = [], now = () => Date.now(),
  accountMode = 'test', checkoutLabelSuffix = accountMode === 'live' ? '' : ' · M1 TEST' }) {
  if (!['test', 'live'].includes(accountMode)) fail('STRIPE_ACCOUNT_MODE_INVALID', 500);
  const live = accountMode === 'live';
  const environment = live ? 'SMOOBU_LIVE' : 'SYNTHETIC_REVIEW_FIXTURE';
  if (!stripe?.checkout?.sessions?.create || !stripe?.checkout?.sessions?.retrieve || !stripe?.checkout?.sessions?.list
    || !stripe?.webhooks?.constructEvent) throw new TypeError('Stripe SDK client is required');
  if (typeof secretKey !== 'string' || !new RegExp('^(sk|rk)_' + accountMode + '_[A-Za-z0-9]+$').test(secretKey)) {
    fail('STRIPE_TEST_SECRET_REQUIRED', 500);
  }
  if (stripe._authenticator?._apiKey !== secretKey) fail('STRIPE_CLIENT_KEY_MISMATCH', 500);
  if (stripe.getApiField?.('version') !== STRIPE_API_VERSION) fail('STRIPE_API_VERSION_MISMATCH', 500);
  if (typeof webhookSecret !== 'string' || !/^whsec_[A-Za-z0-9]+$/.test(webhookSecret)) {
    fail('STRIPE_TEST_WEBHOOK_SECRET_REQUIRED', 500);
  }
  const baseUrl = loopbackBaseUrl(returnBaseUrl, allowedPublicOrigins);
  if (live && baseUrl !== 'https://chez-nours.com') fail('STRIPE_LIVE_ORIGIN_INVALID', 500);

  return Object.freeze({
    async createCheckoutSession({ hold, quote, attemptId, idempotencyKey, checkoutExpiresAt, customerEmail = undefined, idempotentReplay = false }) {
      const nowMs = now();
      const frozenQuote = canonicalQuote(quote, environment);
      assertActiveHold(hold, quote, nowMs, environment);
      if (typeof attemptId !== 'string' || !UUID.test(attemptId)
        || typeof idempotencyKey !== 'string' || !new RegExp('^cn_' + (live ? 'live' : 'm1') + '_[A-Za-z0-9_-]{16,180}$').test(idempotencyKey)) {
        fail('STRIPE_ATTEMPT_ID_INVALID', 400);
      }
      const metadata = snapshotMetadata(quote, hold.holdId, attemptId, environment);
      const expiresAt = Date.parse(checkoutExpiresAt);
      const holdExpiresAt = Date.parse(hold.expiresAt);
      const expiryIsTooSoon = idempotentReplay === true ? expiresAt <= nowMs : expiresAt < nowMs + 30 * 60 * 1000;
      if (!Number.isFinite(expiresAt) || expiryIsTooSoon
        || !Number.isFinite(holdExpiresAt) || expiresAt >= holdExpiresAt) {
        fail('STRIPE_CHECKOUT_EXPIRY_NOT_COVERED_BY_HOLD', 409);
      }
      const successUrl = `${baseUrl}/payment/return?attempt=${encodeURIComponent(attemptId)}&session_id={CHECKOUT_SESSION_ID}`;
      const cancelUrl = new URL('/payment/cancel', baseUrl);
      cancelUrl.searchParams.set('attempt', attemptId);
      const params = {
        mode: 'payment',
        // Stripe API 2026-10-28.endive removed `payment_method_types` from
        // Checkout Session creation. Filter Dashboard-enabled methods to cards.
        allowed_payment_method_types: ['card'],
        line_items: frozenQuote.lineItems.map((item) => ({
          quantity: 1,
          price_data: {
            currency: 'eur',
            unit_amount: item.amountMinor,
            product_data: { name: item.label + checkoutLabelSuffix },
          },
        })),
        client_reference_id: hold.holdId,
        ...(typeof customerEmail === 'string' && /^\S+@\S+\.\S+$/.test(customerEmail) ? { customer_email: customerEmail } : {}),
        metadata,
        payment_intent_data: { metadata },
        success_url: successUrl,
        cancel_url: cancelUrl.toString(),
        expires_at: Math.floor(expiresAt / 1000),
        allow_promotion_codes: false,
        locale: 'auto',
      };
      const session = await stripe.checkout.sessions.create(params, { idempotencyKey });
      if (!session || session.livemode !== live || typeof session.id !== 'string'
        || typeof session.url !== 'string' || !session.url.startsWith('https://checkout.stripe.com/')) {
        fail('STRIPE_TEST_SESSION_INVALID', 502);
      }
      if (Number(session.expires_at) !== params.expires_at) fail('STRIPE_TEST_SESSION_EXPIRY_MISMATCH', 502);
      return Object.freeze({
        sessionId: session.id,
        checkoutUrl: session.url,
        expiresAt: new Date(Number(session.expires_at) * 1000).toISOString(),
        attemptId,
        holdId: hold.holdId,
        environment: live ? 'STRIPE_LIVE' : 'M1_STRIPE_TEST',
      });
    },

    async retrieveCheckoutSession(sessionId) {
      if (typeof sessionId !== 'string' || !new RegExp('^cs_' + accountMode + '_[A-Za-z0-9]+$').test(sessionId)) {
        fail('STRIPE_SESSION_ID_INVALID', 400);
      }
      return stripe.checkout.sessions.retrieve(sessionId, { expand: ['payment_intent'] });
    },

    async listCheckoutSessionsByAttempt({ attemptId, createdAt, expiresAt }) {
      if (typeof attemptId !== 'string' || !UUID.test(attemptId)
        || !Number.isSafeInteger(Number(createdAt)) || !Number.isSafeInteger(Number(expiresAt))
        || Number(expiresAt) < Number(createdAt)) fail('STRIPE_RECONCILIATION_INPUT_INVALID', 400);
      const created = {
        gte: Math.max(0, Math.floor(Number(createdAt) / 1000) - 1),
        lte: Math.floor(Number(expiresAt) / 1000) + 1,
      };
      const matches = [];
      let startingAfter;
      do {
        const page = await stripe.checkout.sessions.list({
          created,
          limit: 100,
          ...(startingAfter ? { starting_after: startingAfter } : {}),
        });
        for (const session of page.data ?? []) {
          if (session?.metadata?.attempt_id !== attemptId) continue;
          matches.push(Object.freeze({
            id: session.id,
            livemode: session.livemode,
            status: session.status,
            paymentStatus: session.payment_status,
            created: session.created,
          }));
        }
        startingAfter = page.has_more ? page.data?.at(-1)?.id : undefined;
        if (page.has_more && !startingAfter) fail('STRIPE_RECONCILIATION_PAGE_INVALID', 502);
      } while (startingAfter);
      return Object.freeze(matches);
    },

    verifyWebhook(rawBody, signature) {
      if (!(typeof rawBody === 'string' || Buffer.isBuffer(rawBody)) || typeof signature !== 'string' || !signature) {
        fail('STRIPE_WEBHOOK_INPUT_INVALID', 400);
      }
      let event;
      try {
        const thin = JSON.parse(rawBody.toString())?.object === 'v2.core.event';
        event = thin
          ? stripe.parseEventNotification(rawBody, signature, webhookSecret)
          : stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
      }
      catch { fail('STRIPE_WEBHOOK_SIGNATURE_INVALID', 400); }
      if (!event || typeof event.id !== 'string' || !event.id.startsWith('evt_')
        || typeof event.type !== 'string' || typeof event.livemode !== 'boolean') {
        fail('STRIPE_WEBHOOK_EVENT_INVALID', 400);
      }
      if (event.livemode !== live) fail(live ? 'STRIPE_TEST_EVENT_REJECTED' : 'STRIPE_LIVE_EVENT_REJECTED', 400);
      if (event.object === 'v2.core.event' && THIN_CHECKOUT_EVENTS.has(event.type)) {
        return Object.freeze({ event, supported: true, reason: null, thin: true });
      }
      if (DELAYED_PAYMENT_EVENTS.has(event.type)) {
        return Object.freeze({ event, supported: false, reason: 'UNSUPPORTED_PAYMENT_METHOD' });
      }
      if (!STRIPE_TEST_EVENTS.includes(event.type)) {
        return Object.freeze({ event, supported: false, reason: 'UNSUPPORTED_EVENT_TYPE' });
      }
      return Object.freeze({ event, supported: true, reason: null });
    },

    validateRetrievedSession({ session, hold, quote, attemptId, checkoutExpiresAt }) {
      const frozenQuote = canonicalQuote(quote, environment);
      const metadata = snapshotMetadata(quote, hold?.holdId, attemptId, environment);
      const mismatches = [];
      if (!session || session.livemode !== live) mismatches.push('LIVE_MODE');
      if (session?.mode !== 'payment') mismatches.push('SESSION_MODE');
      if (session?.client_reference_id !== hold?.holdId) mismatches.push('HOLD_REFERENCE');
      if (session?.currency !== 'eur') mismatches.push('CURRENCY');
      if (session?.amount_total !== frozenQuote.totalMinor) mismatches.push('AMOUNT');
      if (checkoutExpiresAt && Number(session?.expires_at) !== Math.floor(Date.parse(checkoutExpiresAt) / 1000)) mismatches.push('SESSION_EXPIRY');
      if (!Array.isArray(session?.payment_method_types) || session.payment_method_types.length !== 1
        || session.payment_method_types[0] !== 'card') mismatches.push('PAYMENT_METHOD');
      for (const [key, value] of Object.entries(metadata)) {
        if (session?.metadata?.[key] !== value) mismatches.push(`METADATA_${key.toUpperCase()}`);
      }
      if (live && session?.payment_status === 'paid') {
        const intent = session.payment_intent;
        if (!intent || typeof intent !== 'object' || intent.livemode !== true
            || intent.status !== 'succeeded' || intent.currency !== 'eur'
            || intent.amount_received !== frozenQuote.totalMinor
            || intent.metadata?.attempt_id !== attemptId) mismatches.push('PAYMENT_INTENT');
      }
      if (mismatches.length) return Object.freeze({ classification: 'MANUAL_REVIEW', reasonCodes: mismatches });
      if (hold.status !== 'ACTIVE') {
        return Object.freeze({ classification: 'MANUAL_REVIEW', reasonCodes: ['HOLD_CLOSED'] });
      }
      if (session.status !== 'complete' || session.payment_status !== 'paid') {
        return Object.freeze({ classification: 'VERIFYING', reasonCodes: ['PAYMENT_NOT_PAID'] });
      }
      return Object.freeze({ classification: 'PAYMENT_VERIFIED', reasonCodes: [] });
    },
  });
}
