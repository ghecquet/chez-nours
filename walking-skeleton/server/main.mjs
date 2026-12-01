import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from '../../spikes/m0/identity-local/src/database.mjs';
import { LocalMailSink } from '../../spikes/m0/identity-local/src/mail-sink.mjs';
import { LocalAuthService } from '../../spikes/m0/identity-local/src/service.mjs';
import { BookingDemoService } from '../../spikes/m0/identity-local/src/booking-demo-service.mjs';
import Stripe from 'stripe';
import { assertLocalRuntime, loadOrCreateSecret } from '../../spikes/m0/identity-local/src/runtime.mjs';
import {
  createStripeTestAdapter,
  STRIPE_API_VERSION,
} from '../../spikes/m0/identity-local/src/stripe-test-adapter.mjs';
import {
  StripeTestBookingService,
  STRIPE_TEST_SYNTHETIC_CUSTOMER_EMAIL,
} from '../../spikes/m0/identity-local/src/stripe-test-booking-service.mjs';
import { createWalkingSkeletonServer } from './app.mjs';
import { createBeds24ReadOnlyClientFromEnv } from '../../spikes/m0/channel-beds24/src/read-only-client.mjs';
import { startBeds24ReservationSyncWorker } from '../../spikes/m0/channel-beds24/src/reservation-sync-worker.mjs';
import { startPostgresBeds24ReservationSyncWorker } from '../../spikes/m0/channel-beds24/src/postgres-reservation-sync-worker.mjs';
import { createBeds24WriteClientFromEnv } from '../../spikes/m0/channel-beds24/src/write-client.mjs';
import { ChannelCommandService } from '../../spikes/m0/identity-local/src/m7-channel-command-service.mjs';
import { openPostgresDatabase } from '../../spikes/m0/identity-local/src/postgres-database.mjs';
import { PostgresSiteConfigRepository } from '../../spikes/m0/identity-local/src/postgres-site-config.mjs';
import { PostgresOperationalLedger, runPostgresBeds24OutboxOnce } from '../../spikes/m0/identity-local/src/postgres-operational-ledger.mjs';
import { PostgresBookingFlowRepository } from '../../spikes/m0/identity-local/src/postgres-booking-flow-repository.mjs';
import { PostgresBookingFlowService } from '../../spikes/m0/identity-local/src/postgres-booking-flow-service.mjs';
import { PostgresStripeBookingService } from '../../spikes/m0/identity-local/src/postgres-stripe-booking-service.mjs';
import { PostgresIdentityRepository } from '../../spikes/m0/identity-local/src/postgres-identity-repository.mjs';
import { PostgresAuthService } from '../../spikes/m0/identity-local/src/postgres-auth-service.mjs';
import { PostgresReservationRepository } from '../../spikes/m0/identity-local/src/postgres-reservation-repository.mjs';
import { PostgresGuestService } from '../../spikes/m0/identity-local/src/postgres-guest-service.mjs';
import { PostgresOwnerAuthService } from '../../spikes/m0/identity-local/src/postgres-owner-auth-service.mjs';

const serverDirectory = dirname(fileURLToPath(import.meta.url));
const skeletonRoot = resolve(serverDirectory, '..');
const repositoryRoot = resolve(skeletonRoot, '..');
const runtime = assertLocalRuntime({ ...process.env, AUTH_PORT: process.env.AUTH_PORT ?? '4396' });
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
    migrationsDirectory: resolve(dirname(fileURLToPath(import.meta.url)), '../../spikes/m0/identity-local/migrations-postgres-config'),
  });
  await configDatabase.migrate();
  siteConfig = new PostgresSiteConfigRepository({ database: configDatabase });
  operationalDatabase = await openPostgresDatabase({
    connectionString: process.env.POSTGRES_OPERATIONAL_DATABASE_URL || process.env.POSTGRES_CONFIG_DATABASE_URL,
    migrationsDirectory: resolve(repositoryRoot, 'spikes/m0/identity-local/migrations-postgres'),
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
const stateDirectory = resolve(serverDirectory, '.tmp');
const pepper = loadOrCreateSecret(stateDirectory, 'pepper');
const ownerTotpSecret = loadOrCreateSecret(stateDirectory, 'owner-totp-secret', 20);
const ownerPassword = loadOrCreateSecret(stateDirectory, 'owner-password', 24);
const demoMailKey = loadOrCreateSecret(stateDirectory, 'demo-mail-key');
const identityRoot = resolve(repositoryRoot, 'spikes/m0/identity-local');
const mailSink = new LocalMailSink();
const pgRuntimeEnabled = Boolean(operationalDatabase && process.env.POSTGRES_RUNTIME_ENABLED === 'true');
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
  const identityRepository = new PostgresIdentityRepository({ database: operationalDatabase });
  const postgresAuth = new PostgresAuthService({ repository: identityRepository, pepper, mailSink });
  postgresGuestService = new PostgresGuestService({
    auth: postgresAuth,
    reservations: new PostgresReservationRepository({ database: operationalDatabase }),
    database: operationalDatabase,
  });
  postgresOwnerAuth = new PostgresOwnerAuthService({ database: operationalDatabase, repository: identityRepository, pepper });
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
const origin = `http://${runtime.host}:${runtime.port}`;
const ownerOrigin = `http://owner.chez-nours.localhost:${runtime.port}`;
const publicOrigin = String(process.env.PUBLIC_ORIGIN ?? origin).replace(/\/$/, '');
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
      const outbox = await operationalLedger.enqueueBeds24Create({
        bookingId: attemptId,
        payload: {
          attemptId, holdId: attempt.hold_id, providerReference,
          arrival: quote.stay.checkIn, departure: quote.stay.checkOut,
          guestCount: Number(quote.guestCount), firstName: flow.guest_first_name || 'Chez',
          lastName: flow.guest_last_name || 'Nours', guestEmail, country: flow.guest_nationality || 'FR', mobile: flow.guest_phone || null,
        },
      });
      try {
        if (!providerWrite) throw new Error('BEDS24_WRITE_NOT_CONFIGURED');
        const created = await providerWrite.createBooking({
          arrival: quote.stay.checkIn,
          departure: quote.stay.checkOut,
          numAdults: Number(quote.guestCount),
          firstName: flow.guest_first_name || 'Chez',
          lastName: flow.guest_last_name || 'Nours',
          email: guestEmail,
          country: flow.guest_nationality || 'FR',
          mobile: flow.guest_phone || undefined,
          commandId: providerReference,
        });
        const observed = await providerWrite.findBookingByReference(providerReference);
        if (observed?.state !== 'found') throw new Error('BEDS24_CREATE_READBACK_FAILED');
        await operationalLedger.updateOutbox(outbox.outbox_id, {
          state: 'DONE',
          payload: { ...outbox.payload, providerBookingId: String(observed.bookingId) },
        });
        await operationalLedger.upsertBooking({
          bookingId: attemptId,
          holdId: attempt.hold_id,
          status: 'CONFIRMED',
          guestEmail,
          guestCount: Number(quote.guestCount),
          checkIn: quote.stay.checkIn,
          checkOut: quote.stay.checkOut,
          totalMinor: Number(quote.totalMinor),
          currency: quote.currency,
          providerBookingId: String(observed.bookingId),
          providerReference,
          providerStatus: observed.state,
        });
        await operationalDatabase.query(`UPDATE stripe_attempts SET status = 'PAYMENT_VERIFIED' WHERE attempt_id = $1`, [attemptId]);
        return created;
      } catch (error) {
        await operationalLedger.updateOutbox(outbox.outbox_id, { state: 'MANUAL_REVIEW', lastError: String(error?.message ?? error) });
        await operationalLedger.upsertBooking({
          bookingId: attemptId,
          holdId: attempt.hold_id,
          status: 'MANUAL_REVIEW',
          guestEmail,
          guestCount: Number(quote.guestCount),
          checkIn: quote.stay.checkIn,
          checkOut: quote.stay.checkOut,
          totalMinor: Number(quote.totalMinor),
          currency: quote.currency,
          providerReference,
          providerStatus: 'MANUAL_REVIEW',
        });
        throw error;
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
const server = createWalkingSkeletonServer({
  service,
  postgresGuestService,
  postgresOwnerAuth,
  bookingDemoService,
  postgresBookingFlowService,
  postgresStripeBookingService,
  postgresOperationalDatabase: operationalDatabase,
  postgresBeds24SyncWorker,
  beds24Client,
  beds24WriteClient: providerWrite,
  beds24WebhookSecret: process.env.BEDS24_WEBHOOK_SECRET || null,
  beds24SyncDb: pgRuntimeEnabled ? null : db,
  stripeTestBookingService,
  mailSink,
  // Accept the configured public staging origin at the HTTP boundary. When
  // PUBLIC_ORIGIN is unset this remains the loopback origin used by local
  // development and tests.
  expectedOrigin: publicOrigin,
  ownerOrigin,
  demoMailKey,
  publicDirectory: resolve(skeletonRoot, 'public'),
  mergedStagingDemo: process.env.STAGING_MERGED_DEMO === 'true',
  stripeTestAllowRealEmail: process.env.STAGING_ALLOW_REAL_TEST_EMAIL === 'true',
  configurationSource: siteConfig ? 'postgresql' : 'sqlite',
  operationalStore: operationalDatabase
    ? (pgRuntimeEnabled
      ? 'postgresql-booking-stripe+beds24+postgresql-owner'
      : (process.env.IDENTITY_DATABASE_PATH === ':memory:' ? 'postgresql-ledger+ephemeral-sqlite' : 'postgresql-ledger+sqlite-runtime'))
    : (process.env.IDENTITY_DATABASE_PATH === ':memory:' ? 'ephemeral-sqlite' : 'sqlite-file'),
});

server.listen(runtime.port, runtime.host, () => {
  console.log(`M1 guest preview: ${origin}`);
  console.log(`M1 owner preview: ${ownerOrigin} (synthetic, loopback-only, not production)`);
});

function close() {
  beds24SyncWorker?.stop();
  postgresBeds24SyncWorker?.stop();
  if (postgresOutboxTimer) clearInterval(postgresOutboxTimer);
  server.close(async () => { db?.close(); await operationalDatabase?.close(); await configDatabase?.close(); process.exit(0); });
}
process.once('SIGINT', close);
process.once('SIGTERM', close);
