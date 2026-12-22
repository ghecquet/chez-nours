import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { openDatabase } from '../services/identity/src/database.mjs';
import { LocalMailSink } from '../services/identity/src/mail-sink.mjs';
import { LocalAuthService } from '../services/identity/src/service.mjs';
import { BookingDemoService } from '../services/identity/src/booking-demo-service.mjs';
import Stripe from 'stripe';
import { assertLocalRuntime, loadOrCreateSecret } from '../services/identity/src/runtime.mjs';
import {
  createStripeTestAdapter,
  createStripeAdapter,
  STRIPE_API_VERSION,
} from '../services/identity/src/stripe-test-adapter.mjs';
import {
  StripeTestBookingService,
  STRIPE_TEST_SYNTHETIC_CUSTOMER_EMAIL,
} from '../services/identity/src/stripe-test-booking-service.mjs';
import { createBookingServer } from './app.mjs';
import { namedSite, SITE_ORIGIN, STAGING_ORIGIN } from './site-origins.mjs';
import { createAirbnbStays } from './airbnb-stays.mjs';
import { readSmoobuGuidePin } from './guide-pdf.mjs';
import { createMeteoblueForecast } from './meteoblue-forecast.mjs';
import { createBeds24ReadOnlyClientFromEnv } from '../services/beds24/src/read-only-client.mjs';
import { createSmoobuReadOnlyPricing } from '../services/smoobu/src/read-only-pricing.mjs';
import { createSmoobuTestCheckout } from '../services/smoobu/src/test-checkout.mjs';
import { createSmoobuGuestCheckout } from '../services/smoobu/src/guest-checkout.mjs';
import { createSmoobuGuestAccess } from '../services/smoobu/src/guest-access.mjs';
import { startBeds24ReservationSyncWorker } from '../services/beds24/src/reservation-sync-worker.mjs';
import { startPostgresBeds24ReservationSyncWorker } from '../services/beds24/src/postgres-reservation-sync-worker.mjs';
import { createBeds24WriteClientFromEnv } from '../services/beds24/src/write-client.mjs';
import { ChannelCommandService } from '../services/identity/src/channel-command-service.mjs';
import { openPostgresDatabase } from '../services/identity/src/postgres-database.mjs';
import { PostgresSiteConfigRepository } from '../services/identity/src/postgres-site-config.mjs';
import { PostgresOperationalLedger, runPostgresBeds24Create, runPostgresBeds24OutboxOnce } from '../services/identity/src/postgres-operational-ledger.mjs';
import { PostgresBookingFlowRepository } from '../services/identity/src/postgres-booking-flow-repository.mjs';
import { PostgresBookingFlowService } from '../services/identity/src/postgres-booking-flow-service.mjs';
import { PostgresStripeBookingService } from '../services/identity/src/postgres-stripe-booking-service.mjs';
import { PostgresIdentityRepository } from '../services/identity/src/postgres-identity-repository.mjs';
import { PostgresAuthService } from '../services/identity/src/postgres-auth-service.mjs';
import { PostgresReservationRepository } from '../services/identity/src/postgres-reservation-repository.mjs';
import { PostgresGuestService } from '../services/identity/src/postgres-guest-service.mjs';
import { PostgresOwnerAuthService } from '../services/identity/src/postgres-owner-auth-service.mjs';

const serverDirectory = dirname(fileURLToPath(import.meta.url));
const bookingRoot = resolve(serverDirectory, '..');
const runtime = assertLocalRuntime({ ...process.env, AUTH_PORT: process.env.AUTH_PORT ?? '4396' }, {
  allowProduction: process.env.SMOOBU_LIVE_CHECKOUT === 'true' && process.env.PUBLIC_ORIGIN === SITE_ORIGIN,
});
const origin = new URL(`http://${runtime.host === '::1' ? '[::1]' : runtime.host}:${runtime.port}`).origin;
const ownerOrigin = `http://owner.chez-nours.localhost:${runtime.port}`;
const publicOrigin = String(process.env.PUBLIC_ORIGIN ?? origin).replace(/\/$/, '');
const localTunnelPreview = process.env.LOCAL_TUNNEL_PREVIEW === 'true';
const tunnelSite = localTunnelPreview ? namedSite(publicOrigin) : null;
const publicOwnerOrigin = tunnelSite?.ownerOrigin ?? null;
const canonicalSitePreview = publicOrigin === SITE_ORIGIN;
const stagingWeatherPreviewFile = process.env.STAGING_WEATHER_PREVIEW_FILE;
const stagingWeatherPreview = tunnelSite?.origin === STAGING_ORIGIN && process.env.SMOOBU_TEST_ISOLATED === 'true' && stagingWeatherPreviewFile
  ? JSON.parse(readFileSync(stagingWeatherPreviewFile, 'utf8'))
  : null;
const weatherApiKey = process.env.METEOBLUE_API_KEY?.trim();
const weatherKeyFile = process.env.METEOBLUE_API_KEY_FILE;
const readStayForecast = weatherApiKey || weatherKeyFile ? createMeteoblueForecast({
  apiKey: weatherApiKey, keyFile: weatherKeyFile, cacheFile: process.env.METEOBLUE_CACHE_FILE,
}) : null;
if (canonicalSitePreview && (!tunnelSite || process.env.POSTGRES_RUNTIME_ENABLED !== 'true'
    || !process.env.POSTGRES_CONFIG_DATABASE_URL || !process.env.POSTGRES_OPERATIONAL_DATABASE_URL
    || process.env.POSTGRES_CONFIG_DATABASE_URL === process.env.POSTGRES_OPERATIONAL_DATABASE_URL
    || !process.env.AUTH_STATE_DIRECTORY || !process.env.SMOOBU_STATE_DIRECTORY
    || !process.env.SMOOBU_READ_ONLY_ENV_FILE)) {
  throw new Error('The main site preview requires its HTTPS tunnel, separate PostgreSQL databases, persistent state and Smoobu credentials');
}
let configDatabase = null;
let siteConfig = null;
let operationalDatabase = null;
let operationalLedger = null;
let postgresBookingFlowService = null;
let postgresStripeBookingService = null;
let postgresBookingRepository = null;
let postgresGuestService = null;
let postgresOwnerAuth = null;
if (process.env.POSTGRES_CONFIG_DATABASE_URL) {
  configDatabase = await openPostgresDatabase({
    connectionString: process.env.POSTGRES_CONFIG_DATABASE_URL,
    migrationsDirectory: resolve(dirname(fileURLToPath(import.meta.url)), '../services/identity/migrations-postgres-config'),
  });
  await configDatabase.migrate();
  siteConfig = new PostgresSiteConfigRepository({ database: configDatabase });
  operationalDatabase = await openPostgresDatabase({
    connectionString: process.env.POSTGRES_OPERATIONAL_DATABASE_URL || process.env.POSTGRES_CONFIG_DATABASE_URL,
    migrationsDirectory: resolve(bookingRoot, 'services/identity/migrations-postgres'),
    migrationsTable: 'operational_schema_migrations',
  });
  await operationalDatabase.migrate();
  operationalLedger = new PostgresOperationalLedger({ database: operationalDatabase });
}
const configuredCapacity = await siteConfig?.getSetting('capacity');
const maxGuests = Number(configuredCapacity?.guests ?? process.env.BOOKING_MAX_GUESTS ?? '6');
if (!Number.isSafeInteger(maxGuests) || maxGuests < 1 || maxGuests > 99) {
  throw new Error('BOOKING_MAX_GUESTS must be an integer from 1 to 99');
}
const stateDirectory = process.env.AUTH_STATE_DIRECTORY ?? resolve(serverDirectory, '.tmp');
const pepper = loadOrCreateSecret(stateDirectory, 'pepper');
const ownerTotpSecret = loadOrCreateSecret(stateDirectory, 'owner-totp-secret', 20);
const ownerPassword = loadOrCreateSecret(stateDirectory, 'owner-password', 24);
const demoMailKey = loadOrCreateSecret(stateDirectory, 'demo-mail-key');
const identityRoot = resolve(bookingRoot, 'services/identity');
const mailSink = new LocalMailSink();
const pgRuntimeEnabled = Boolean(operationalDatabase && process.env.POSTGRES_RUNTIME_ENABLED === 'true');
const postgresIdentityRepository = pgRuntimeEnabled ? new PostgresIdentityRepository({ database: operationalDatabase }) : null;
let db = null;
let service = null;
let bookingDemoService = null;
if (!pgRuntimeEnabled) {
  db = openDatabase(process.env.IDENTITY_DATABASE_PATH ?? resolve(stateDirectory, 'identity.sqlite'), resolve(identityRoot, 'migrations'));
  service = new LocalAuthService({ db, pepper, mailSink });
  bookingDemoService = new BookingDemoService({ db, maxGuests, allowRealEmail: process.env.STAGING_ALLOW_REAL_TEST_EMAIL === 'true' });
} else {
  bookingDemoService = {
    maxGuests,
    unavailableNights: () => [],
    ownerOperationsSnapshot: () => ({}),
  };
}
if (operationalDatabase && process.env.POSTGRES_RUNTIME_ENABLED === 'true') {
  postgresBookingRepository = new PostgresBookingFlowRepository({ database: operationalDatabase });
  postgresBookingFlowService = new PostgresBookingFlowService({ repository: postgresBookingRepository, maxGuests });
  postgresOwnerAuth = new PostgresOwnerAuthService({ database: operationalDatabase, repository: postgresIdentityRepository, pepper });
}
const beds24Client = process.env.BEDS24_REFRESH_TOKEN && process.env.BEDS24_PROPERTY_ID && process.env.BEDS24_ROOM_ID
  ? createBeds24ReadOnlyClientFromEnv(process.env) : null;
const beds24SyncIntervalMs = Number(process.env.BEDS24_SYNC_INTERVAL_MS ?? String(15 * 60_000));
if (!Number.isSafeInteger(beds24SyncIntervalMs) || beds24SyncIntervalMs < 1_000 || beds24SyncIntervalMs > 24 * 60 * 60_000) {
  throw new Error('BEDS24_SYNC_INTERVAL_MS must be an integer from 1000 to 86400000');
}
const beds24SyncWorker = beds24Client && process.env.BEDS24_SYNC_WORKER_ENABLED === 'true'
  && !(operationalDatabase && process.env.POSTGRES_RUNTIME_ENABLED === 'true')
  ? startBeds24ReservationSyncWorker({ intervalMs: beds24SyncIntervalMs, client: beds24Client, db, onError: (error) => console.error(`Beds24 sync worker failed: ${error?.message ?? 'unknown'}`) })
  : null;
const postgresBeds24SyncWorker = beds24Client && operationalDatabase && process.env.BEDS24_SYNC_WORKER_ENABLED === 'true' && process.env.POSTGRES_RUNTIME_ENABLED === 'true'
  ? startPostgresBeds24ReservationSyncWorker({ intervalMs: beds24SyncIntervalMs, client: beds24Client, database: operationalDatabase, onError: (error) => console.error(`PostgreSQL Beds24 sync worker failed: ${error?.message ?? 'unknown'}`) })
  : null;
const seed = JSON.parse(readFileSync(resolve(identityRoot, 'fixtures/seed.json'), 'utf8'));
if (service) service.seedFixtures(seed, ownerTotpSecret, ownerPassword);
if (postgresOwnerAuth && process.env.POSTGRES_RUNTIME_ENABLED === 'true') {
  const ownerFixture = seed.customers.find((customer) => customer.role === 'owner');
  if (ownerFixture) await postgresOwnerAuth.seedOwner({ email: ownerFixture.email, password: ownerPassword, totpSecret: ownerTotpSecret });
}
let smoobuPricing = null;
let smoobuTestCheckout = null;
let smoobuGuestCheckout = null;
let smoobuGuestAccess = null;
let airbnbStays = null;
let readGuidePin;
let airbnbWebhookToken = null;
let airbnbReconciliation = null;
let airbnbReconciliationTimer = null;
let smoobuTestAccessKey = null;
let smoobuStripeEnabled = false;
const enableSmoobuLiveCheckout = process.env.SMOOBU_LIVE_CHECKOUT === 'true';
const smoobuStripeEnvFile = enableSmoobuLiveCheckout ? process.env.SMOOBU_STRIPE_ENV_FILE : process.env.SMOOBU_STRIPE_TEST_ENV_FILE;
if (enableSmoobuLiveCheckout && (!canonicalSitePreview || !pgRuntimeEnabled || process.env.SMOOBU_GUEST_CHECKOUT !== 'true' || process.env.SMOOBU_TEST_CHECKOUT === 'true')) {
  throw new Error('Live checkout requires the main site, persistent PostgreSQL and disabled test checkout');
}
const enableSmoobuTestCheckout = process.env.SMOOBU_TEST_CHECKOUT === 'true';
const enableSmoobuGuestCheckout = process.env.SMOOBU_GUEST_CHECKOUT === 'true';
const depositAddonId = process.env.SMOOBU_DEPOSIT_ADDON_ID ? Number(process.env.SMOOBU_DEPOSIT_ADDON_ID) : undefined;
if (depositAddonId !== undefined && (!Number.isSafeInteger(depositAddonId) || depositAddonId < 1 || !enableSmoobuGuestCheckout)) {
  throw new Error('SMOOBU_DEPOSIT_ADDON_ID requires a positive add-on ID and website checkout');
}
const guestDepositMinor = Number(process.env.SMOOBU_GUEST_DEPOSIT_MINOR ?? '3000');
if (!Number.isSafeInteger(guestDepositMinor) || guestDepositMinor < 0) {
  throw new Error('SMOOBU_GUEST_DEPOSIT_MINOR must be a nonnegative integer in euro cents');
}
async function readGuestDepositMinor() {
  if (depositAddonId !== undefined) return smoobuPricing.readDepositMinor();
  const setting = await siteConfig?.getSetting('booking_deposit');
  if (setting === null || setting === undefined) return guestDepositMinor;
  if (!Number.isSafeInteger(setting.amountMinor) || setting.amountMinor < 0) {
    throw new Error('Invalid booking_deposit amount in PostgreSQL');
  }
  return setting.amountMinor;
}
const guestDepositSettings = depositAddonId !== undefined ? { read: readGuestDepositMinor, source: 'smoobu' } : pgRuntimeEnabled && siteConfig ? {
  read: readGuestDepositMinor,
  async write(amountMinor) {
    return (await siteConfig.setSetting('booking_deposit', { amountMinor })).amountMinor;
  },
} : null;
const enableSmoobuGuestOtp = process.env.SMOOBU_GUEST_OTP === 'true';
const enableAirbnbStays = process.env.SMOOBU_AIRBNB_STAYS === 'true';
const directChannelId = Number(process.env.SMOOBU_DIRECT_CHANNEL_ID);
const providerStateDirectory = process.env.SMOOBU_STATE_DIRECTORY ?? resolve(serverDirectory, '.tmp');
const manageAirbnbLinks = (process.env.SMOOBU_AIRBNB_PUBLISH_LINKS ?? String(!canonicalSitePreview)) === 'true';
const guideCredentialsFile = process.env.CHEZ_NOURS_GUIDE_CREDENTIALS_FILE || null;
const privateGuideDirectory = process.env.SMOOBU_GUIDE_PDF_DIRECTORY;
const guideTemplates = Boolean(guideCredentialsFile || !privateGuideDirectory);
const configuredGuideDirectory = guideTemplates ? resolve(serverDirectory, 'guide-templates') : privateGuideDirectory;
const guidePdfDirectory = ['fr', 'en', 'es'].every(locale => existsSync(resolve(configuredGuideDirectory, locale + '.pdf')))
  ? configuredGuideDirectory : null;
if (enableAirbnbStays && (!publicOwnerOrigin || !process.env.SMOOBU_READ_ONLY_ENV_FILE || !guidePdfDirectory)) {
  throw new Error('Airbnb guest access requires a named HTTPS tunnel, Smoobu credentials and all three private guides');
}
if (enableAirbnbStays && enableSmoobuGuestCheckout && (!Number.isSafeInteger(directChannelId) || directChannelId < 1)) {
  throw new Error('Private links for website bookings require the Smoobu direct channel ID');
}
if (enableSmoobuGuestOtp && (!enableSmoobuGuestCheckout || !pgRuntimeEnabled || !publicOwnerOrigin)) {
  throw new Error('Smoobu guest OTP requires PostgreSQL and Smoobu guest checkout on a named HTTPS tunnel');
}
if (enableSmoobuGuestCheckout && (!(enableSmoobuTestCheckout || enableSmoobuLiveCheckout) || !smoobuStripeEnvFile)) {
  throw new Error('Smoobu guest checkout requires an enabled payment mode and its private Stripe configuration');
}
if (enableSmoobuTestCheckout && (!publicOwnerOrigin || !process.env.SMOOBU_READ_ONLY_ENV_FILE
    || process.env.SMOOBU_TEST_ISOLATED !== 'true')) {
  throw new Error('Smoobu test checkout requires a named HTTPS tunnel and an isolated Smoobu inventory');
}
if (localTunnelPreview && process.env.SMOOBU_READ_ONLY_ENV_FILE) {
  const { SMOOBU_API_KEY: key, SMOOBU_API_SECRET: secret } = parseEnv(readFileSync(process.env.SMOOBU_READ_ONLY_ENV_FILE, 'utf8'));
  if (guideTemplates) readGuidePin = id => readSmoobuGuidePin({ key, secret }, id);
  smoobuPricing = createSmoobuReadOnlyPricing({ key, secret, depositAddonId, touristTaxEnabled: enableSmoobuGuestCheckout });
  if (enableAirbnbStays) {
    airbnbStays = createAirbnbStays({
      key, secret, pricing: smoobuPricing, origin: publicOrigin, directChannelId,
      linkSecret: loadOrCreateSecret(providerStateDirectory, 'smoobu-airbnb-link-secret'),
    });
    if (manageAirbnbLinks) {
      airbnbWebhookToken = loadOrCreateSecret(providerStateDirectory, 'smoobu-airbnb-webhook-token');
      const reconcile = () => {
        airbnbReconciliation ??= airbnbStays.reconcile()
          .catch(() => console.error('Smoobu Airbnb stay reconciliation failed'))
          .finally(() => { airbnbReconciliation = null; });
      };
      airbnbReconciliationTimer = setInterval(reconcile, 15 * 60_000).unref();
      reconcile();
    }
  }
  if (enableSmoobuTestCheckout || enableSmoobuLiveCheckout) {
    const checkoutDirectory = providerStateDirectory;
    if (enableSmoobuTestCheckout) smoobuTestAccessKey = loadOrCreateSecret(checkoutDirectory, 'smoobu-checkout-access-key');
    let payments;
    if (smoobuStripeEnvFile) {
      const settings = parseEnv(readFileSync(smoobuStripeEnvFile, 'utf8'));
      const secretKey = settings.STRIPE_SECRET_KEY;
      if (!enableSmoobuLiveCheckout && (!/^(sk|rk)_test_[A-Za-z0-9]+$/.test(secretKey ?? '') || settings.STRIPE_ACCOUNT_MODE !== 'test'
          || settings.STRIPE_TEST_ACCOUNT_CONFIRMED !== 'true')) throw new Error('Stripe test credentials are required');
      const webhookPath = process.env.SMOOBU_STRIPE_WEBHOOK_SECRET_FILE ?? resolve(checkoutDirectory, 'smoobu-stripe-whsec');
      const webhookSecret = enableSmoobuLiveCheckout ? settings.STRIPE_WEBHOOK_SECRET : readFileSync(webhookPath, 'utf8').trim();
      const stripe = new Stripe(secretKey, { apiVersion: STRIPE_API_VERSION });
      payments = {
        adapter: createStripeAdapter({ stripe, secretKey, webhookSecret, accountMode: enableSmoobuLiveCheckout ? 'live' : 'test',
          returnBaseUrl: publicOrigin, allowedPublicOrigins: [publicOrigin],
          checkoutLabelSuffix: enableSmoobuGuestCheckout ? '' : undefined }),
        expireSession: sessionId => stripe.checkout.sessions.expire(sessionId),
        async hasCompletedEvent({ sessionId, attemptId, createdAt }) {
          if (!Number.isSafeInteger(createdAt)) return false;
          const events = stripe.events.list({
            type: 'checkout.session.completed', created: { gte: Math.floor(createdAt / 1000) - 1 }, limit: 100,
          });
          for await (const event of events) {
            if (event.livemode === enableSmoobuLiveCheckout && event.data?.object?.id === sessionId
                && event.data.object.metadata?.attempt_id === attemptId) return true;
          }
          return false;
        },
      };
      smoobuStripeEnabled = true;
    }
    if (enableSmoobuTestCheckout) smoobuTestCheckout = createSmoobuTestCheckout({
      key, secret, pricing: smoobuPricing, accountMode: enableSmoobuLiveCheckout ? 'live' : 'test', journal: resolve(checkoutDirectory, 'smoobu-staging-checkout.json'), stripe: payments,
    });
    if (enableSmoobuGuestCheckout) {
      smoobuGuestCheckout = createSmoobuGuestCheckout({
        key, secret, pricing: smoobuPricing, accountMode: enableSmoobuLiveCheckout ? 'live' : 'test', directory: resolve(checkoutDirectory, enableSmoobuLiveCheckout ? 'smoobu-guest-checkouts-live' : 'smoobu-guest-checkouts'),
        stripe: payments, readDepositMinor: readGuestDepositMinor,
        prepareStayLink: airbnbStays?.publishDirect,
      });
      if (enableSmoobuGuestOtp) {
        smoobuGuestAccess = createSmoobuGuestAccess({
          key, secret, pricing: smoobuPricing, directChannelId,
        });
      }
    }
  }
}
if (pgRuntimeEnabled) {
  const auth = new PostgresAuthService({ repository: postgresIdentityRepository, pepper, mailSink, guestAccess: smoobuGuestAccess });
  postgresGuestService = new PostgresGuestService({
    auth,
    reservations: new PostgresReservationRepository({ database: operationalDatabase }),
    database: operationalDatabase,
    guestAccess: smoobuGuestAccess,
  });
}
let stripeTestBookingService = null;
let providerWrite = null;
let providerCommands = null;
let postgresOutboxTimer = null;
if (process.env.BEDS24_ENABLE_WRITES === 'true' && process.env.BEDS24_WRITE_REFRESH_TOKEN) {
  providerWrite = createBeds24WriteClientFromEnv(process.env);
  if (!(operationalDatabase && process.env.POSTGRES_RUNTIME_ENABLED === 'true')) {
    providerCommands = new ChannelCommandService({ db, propertyId: String(process.env.BEDS24_PROPERTY_ID), roomId: String(process.env.BEDS24_ROOM_ID) });
  }
  if (operationalDatabase && process.env.POSTGRES_RUNTIME_ENABLED === 'true') {
    const tick = () => runPostgresBeds24OutboxOnce({ database: operationalDatabase, providerWrite }).catch((error) => console.error(`PostgreSQL Beds24 outbox failed: ${error?.message ?? 'unknown'}`));
    postgresOutboxTimer = setInterval(tick, 30_000); postgresOutboxTimer.unref?.(); tick();
  }
}
const stripeSecretKey = String(process.env.STRIPE_SECRET_KEY ?? '').trim();
const stripeWebhookSecret = String(process.env.STRIPE_WEBHOOK_SECRET ?? '').trim();
if (stripeSecretKey || stripeWebhookSecret) {
  if (!stripeSecretKey || !stripeWebhookSecret
    || !/^(sk|rk)_test_[A-Za-z0-9]+$/.test(stripeSecretKey)
    || !/^whsec_[A-Za-z0-9]+$/.test(stripeWebhookSecret)
    || process.env.STRIPE_ACCOUNT_MODE !== 'test'
    || process.env.STRIPE_TEST_ACCOUNT_CONFIRMED !== 'true') {
    throw new Error('Stripe test configuration is incomplete or not explicitly test-only');
  }
  const configuredReturnBase = String(process.env.STRIPE_RETURN_BASE_URL ?? '');
  if (configuredReturnBase !== origin && configuredReturnBase !== publicOrigin) throw new Error('STRIPE_RETURN_BASE_URL must match the configured staging origin');
  const stripe = new Stripe(stripeSecretKey, { apiVersion: STRIPE_API_VERSION });
  const stripeTestAdapter = createStripeTestAdapter({
    stripe,
    secretKey: stripeSecretKey,
    webhookSecret: stripeWebhookSecret,
    returnBaseUrl: configuredReturnBase,
    allowedPublicOrigins: [publicOrigin],
  });
  if (postgresBookingFlowService && process.env.POSTGRES_RUNTIME_ENABLED === 'true') {
    const postgresAfterConfirmed = async ({ attemptId, eventId, attempt, hold, quote }) => {
      const flow = await postgresBookingRepository.getFlow(attempt.flow_id);
      if (!flow) throw new Error('BOOKING_FLOW_NOT_FOUND');
      const providerReference = `chez-nours:${attemptId}`;
      const guestEmail = flow.guest_email || 'staging@example.com';
      await operationalLedger.upsertBooking({
        bookingId: attemptId,
        holdId: attempt.hold_id,
        status: 'PENDING',
        guestEmail,
        guestCount: Number(quote.guestCount),
        checkIn: quote.stay.checkIn,
        checkOut: quote.stay.checkOut,
        totalMinor: Number(quote.totalMinor),
        currency: quote.currency,
        providerReference,
        providerStatus: 'PENDING',
      });
      await operationalLedger.recordPayment({
        paymentId: attemptId,
        bookingId: attemptId,
        providerReference,
        amountMinor: Number(quote.totalMinor),
        currency: quote.currency,
        status: 'PAID',
        providerEventId: eventId,
      });
      await operationalLedger.recordStripeEvent({
        eventId,
        eventType: 'checkout.session.completed',
        payload: { attemptId, bookingId: attemptId },
        state: 'APPLIED',
      });
      await operationalDatabase.query(`UPDATE holds SET status = 'CONSUMED' WHERE id = $1`, [attempt.hold_id]);
      await operationalLedger.enqueueBeds24Create({
        bookingId: attemptId,
        payload: {
          attemptId, holdId: attempt.hold_id, providerReference,
          arrival: quote.stay.checkIn, departure: quote.stay.checkOut,
          guestCount: Number(quote.guestCount), firstName: flow.guest_first_name || 'Chez',
          lastName: flow.guest_last_name || 'Nours', guestEmail, country: flow.guest_nationality || 'FR', mobile: flow.guest_phone || null,
        },
      });
      const outcome = await runPostgresBeds24Create({ database: operationalDatabase, providerWrite, bookingId: attemptId });
      if (!['DONE', 'PROCESSING'].includes(outcome.state)) {
        throw new Error(outcome.reason ?? 'BEDS24_CREATE_REQUIRES_REVIEW');
      }
    };
    postgresStripeBookingService = new PostgresStripeBookingService({
      repository: postgresBookingRepository,
      stripeAdapter: stripeTestAdapter,
      afterConfirmed: postgresAfterConfirmed,
    });
  }
  if (!postgresBookingFlowService) {
    const syntheticCustomerId = db.prepare('SELECT id FROM customers WHERE normalized_email = ? AND role = ? AND status = ?')
      .get(STRIPE_TEST_SYNTHETIC_CUSTOMER_EMAIL, 'customer', 'ACTIVE')?.id;
    stripeTestBookingService = new StripeTestBookingService({
      db, bookingDemoService, stripeAdapter: stripeTestAdapter, syntheticCustomerId,
      afterConfirmed: providerWrite ? async ({ attemptId, eventId }) => {
      const attempt = db.prepare('SELECT flow_id, hold_id, quote_id FROM m1_stripe_test_attempts WHERE attempt_id = ?').get(attemptId);
      const flow = db.prepare('SELECT * FROM booking_demo_flows WHERE flow_id = ?').get(attempt.flow_id);
      const quote = db.prepare('SELECT * FROM booking_demo_quotes WHERE quote_id = ?').get(attempt.quote_id);
      if (operationalLedger) {
        await operationalDatabase.transaction(async (tx) => {
          await tx.query(
            `INSERT INTO holds(id, status, expires_at) VALUES ($1, 'CONSUMED', clock_timestamp()) ON CONFLICT (id) DO NOTHING`,
            [attempt.hold_id],
          );
        });
        await operationalLedger.upsertBooking({
          bookingId: attempt.attempt_id,
          holdId: attempt.hold_id,
          status: 'PENDING',
          guestEmail: flow.booker_email || 'staging@example.com',
          guestCount: Number(quote.guest_count),
          checkIn: quote.check_in,
          checkOut: quote.check_out,
          totalMinor: Number(quote.total_minor),
          currency: quote.currency,
          providerReference: `chez-nours:${attempt.attempt_id}`,
          providerStatus: 'PENDING',
        });
        await operationalLedger.recordPayment({
          paymentId: attempt.attempt_id,
          bookingId: attempt.attempt_id,
          amountMinor: Number(quote.total_minor),
          currency: quote.currency,
          status: 'PAID',
          providerEventId: eventId,
        });
        await operationalLedger.recordStripeEvent({
          eventId,
          eventType: 'checkout.session.completed',
          payload: { attemptId, bookingId: attempt.attempt_id },
          state: 'APPLIED',
        });
      }
      const command = providerCommands.planCreateBlock({ holdId: attempt.hold_id, arrival: quote.check_in, departure: quote.check_out });
      providerCommands.begin(command.commandId);
      const created = await providerWrite.createBooking({ arrival: command.arrival, departure: command.departure, numAdults: Number(quote.guest_count), firstName: flow.booker_first_name || 'Chez', lastName: flow.booker_last_name || 'Nours', email: flow.booker_email || 'staging@example.com', country: flow.booker_nationality || 'FR', mobile: flow.booker_phone || undefined, commandId: command.providerReference });
      const observed = await providerWrite.findBookingByReference(command.providerReference);
      if (observed?.state !== 'found') { providerCommands.manualReview(command.commandId, 'provider_readback_failed'); throw new Error('BEDS24_CREATE_READBACK_FAILED'); }
      providerCommands.providerAcknowledged(command.commandId, String(observed.bookingId));
      providerCommands.providerObserved(command.commandId, String(observed.bookingId));
      if (operationalLedger) {
        await operationalLedger.upsertBooking({
          bookingId: attempt.attempt_id,
          holdId: attempt.hold_id,
          status: 'CONFIRMED',
          guestEmail: flow.booker_email || 'staging@example.com',
          guestCount: Number(quote.guest_count),
          checkIn: quote.check_in,
          checkOut: quote.check_out,
          totalMinor: Number(quote.total_minor),
          currency: quote.currency,
          providerBookingId: String(observed.bookingId),
          providerReference: command.providerReference,
          providerStatus: observed.state,
        });
        await operationalLedger.enqueueBeds24Create({
          bookingId: attempt.attempt_id,
          payload: { providerBookingId: String(observed.bookingId), commandId: command.commandId },
        });
      }
      } : null,
    });
  }
}
const server = createBookingServer({
  service,
  postgresGuestService,
  postgresOwnerAuth,
  bookingDemoService,
  postgresBookingFlowService,
  postgresStripeBookingService,
  postgresOperationalDatabase: operationalDatabase,
  postgresBeds24SyncWorker,
  beds24Client,
  smoobuPricing,
  smoobuTestCheckout: enableSmoobuLiveCheckout ? null : smoobuTestCheckout,
  smoobuGuestCheckout,
  guestDepositSettings,
  smoobuTestAccessKey,
  smoobuStripeEnabled,
  smoobuStripeLive: enableSmoobuLiveCheckout,
  smoobuCancellationWebhookToken: smoobuGuestAccess ? loadOrCreateSecret(providerStateDirectory, 'smoobu-cancellation-webhook-token') : null,
  airbnbStays,
  stagingWeatherPreview,
  airbnbWebhookToken,
  guidePdfDirectory,
  guideTemplates,
  guideCredentialsFile,
  readGuidePin,
  readStayForecast,
  beds24WriteClient: providerWrite,
  beds24WebhookSecret: process.env.BEDS24_WEBHOOK_SECRET || null,
  beds24SyncDb: pgRuntimeEnabled ? null : db,
  stripeTestBookingService,
  mailSink,
  // Accept the configured public staging origin at the HTTP boundary. When
  // PUBLIC_ORIGIN is unset this remains the loopback origin used by local
  // development and tests.
  expectedOrigin: publicOrigin,
  localPreviewOrigin: localTunnelPreview ? origin : null,
  cloudflareVisitorOrigin: tunnelSite?.origin,
  ownerOrigin,
  publicOwnerOrigin,
  demoMailKey,
  publicDirectory: resolve(bookingRoot, 'public'),
  demoEnabled: !canonicalSitePreview && !smoobuGuestCheckout,
  mergedStagingDemo: process.env.STAGING_MERGED_DEMO === 'true',
  stripeTestAllowRealEmail: process.env.STAGING_ALLOW_REAL_TEST_EMAIL === 'true',
  configurationSource: siteConfig ? 'postgresql' : 'sqlite',
  operationalStore: operationalDatabase
    ? (pgRuntimeEnabled
      ? (localTunnelPreview ? 'postgresql-booking-preview' : 'postgresql-booking-stripe+beds24+postgresql-owner')
      : (process.env.IDENTITY_DATABASE_PATH === ':memory:' ? 'postgresql-ledger+ephemeral-sqlite' : 'postgresql-ledger+sqlite-runtime'))
    : (process.env.IDENTITY_DATABASE_PATH === ':memory:' ? 'ephemeral-sqlite' : 'sqlite-file'),
});

server.listen(runtime.port, runtime.host, () => {
  console.log(`M1 guest preview: ${origin}`);
  console.log(`M1 owner preview: ${ownerOrigin} (synthetic, loopback-only, not production)`);
  if (publicOwnerOrigin) console.log(`Tunnel owner preview: ${publicOwnerOrigin}`);
});

function close() {
  beds24SyncWorker?.stop();
  postgresBeds24SyncWorker?.stop();
  if (postgresOutboxTimer) clearInterval(postgresOutboxTimer);
  if (airbnbReconciliationTimer) clearInterval(airbnbReconciliationTimer);
  server.close(async () => { db?.close(); await operationalDatabase?.close(); await configDatabase?.close(); process.exit(0); });
}
process.once('SIGINT', close);
process.once('SIGTERM', close);
