import test from "node:test";
import assert from "node:assert/strict";
import { BearerOwnerAuth, FakeMailer, FakePayments, NoopCalendarImporter } from "../src/adapters.ts";
import { MemoryStore, seedPreview } from "../src/memory-store.ts";
import { createHandler } from "../src/router.ts";
import { BookingService } from "../src/service.ts";

const propertyId = "10000000-0000-4000-8000-000000000001";
function fixture(configureRates = true, options: { mailer?: FakeMailer | { sent: any[]; sendReservationLink(input: any): Promise<void> } } = {}) {
  const store = new MemoryStore(), property = seedPreview(store); if (configureRates) { store.rates.set(property.id, { nightly: 12000, fee: 2500, minimumStay: 2 }); property.bookingConfigured = true; }
  let sequence = 1; const ids = { next: () => `00000000-0000-4000-8000-${String(sequence++).padStart(12, "0")}` };
  let currentTime = new Date("2027-01-01T10:00:00.000Z"); const clock = { now: () => new Date(currentTime), advance: (milliseconds: number) => { currentTime = new Date(currentTime.getTime() + milliseconds); } }; const mailer = options.mailer ?? new FakeMailer();
  const service = new BookingService({ store, ids, clock, mailer, payments: new FakePayments(), importer: new NoopCalendarImporter(), auth: new BearerOwnerAuth() });
  return { store, service, mailer, clock, handle: createHandler(service) };
}
const call = (handle: (r: Request) => Promise<Response>, path: string, init: RequestInit = {}) => handle(new Request(`https://api.test${path}`, init));
const post = (handle: any, path: string, payload: unknown, key: string) => call(handle, path, { method: "POST", headers: { "content-type": "application/json", "idempotency-key": key }, body: JSON.stringify(payload) });

test("public property exposes bookingConfigured and rejects unconfigured booking", async () => {
  const { handle } = fixture(false); assert.equal((await call(handle, "/v1/properties/chez-nours")).status, 200);
  const property = await (await call(handle, "/v1/properties/chez-nours")).json() as any; assert.equal(property.bookingConfigured, false);
  const available = await (await call(handle, "/v1/properties/chez-nours/availability?from=2027-02-01&to=2027-02-03")).json() as any; assert.equal(available.nights.length, 2);
  const quote = await post(handle, "/v1/quotes", { propertyId, checkIn: "2027-02-01", checkOut: "2027-02-03", guests: 2 }, "quote-no-rates-01"); assert.equal(quote.status, 409); assert.equal((await quote.json() as any).code, "PROPERTY_BOOKING_NOT_CONFIGURED");
});

test("quote, atomic hold, idempotency and conflict", async () => {
  const { handle } = fixture(); const payload = { propertyId, checkIn: "2027-02-01", checkOut: "2027-02-04", guests: 2 };
  const quote = await (await post(handle, "/v1/quotes", payload, "quote-key-000001")).json() as any; assert.equal(quote.total.amount, 38500);
  const quote2 = await (await post(handle, "/v1/quotes", payload, "quote-key-000002")).json() as any;
  const guest = { firstName: "Camille", lastName: "Martin", email: "camille@example.test" };
  const h1 = await post(handle, "/v1/holds", { quoteId: quote.id, guest }, "hold-key-0000001"); assert.equal(h1.status, 201); const hold = await h1.json() as any; assert.equal(hold.status, "ACTIVE");
  const replay = await post(handle, "/v1/holds", { quoteId: quote.id, guest }, "hold-key-0000001"); assert.equal((await replay.json() as any).id, hold.id);
  const conflict = await post(handle, "/v1/holds", { quoteId: quote2.id, guest }, "hold-key-0000002"); assert.equal(conflict.status, 409);
});

test("expired holds no longer block availability or a new quote", async () => {
  const { handle, clock, store } = fixture();
  const stay = { propertyId, checkIn: "2027-02-01", checkOut: "2027-02-03", guests: 2 };
  const quote = await (await post(handle, "/v1/quotes", stay, "expiry-quote-0001")).json() as any;
  await post(handle, "/v1/holds", { quoteId: quote.id, guest: { firstName: "A", lastName: "B", email: "a@b.test" } }, "expiry-hold-00001");
  clock.advance(31 * 60_000);
  const availability = await (await call(handle, "/v1/properties/chez-nours/availability?from=2027-02-01&to=2027-02-03")).json() as any;
  assert.equal(availability.nights.every((night: any) => night.available), true); assert.equal(store.allocations.size, 0);
  const newQuote = await post(handle, "/v1/quotes", stay, "expiry-quote-0002"); assert.equal(newQuote.status, 201);
});

test("invalid calendar dates are rejected without normalization", async () => {
  const { handle } = fixture();
  const availability = await call(handle, "/v1/properties/chez-nours/availability?from=2027-02-30&to=2027-03-03"); assert.equal(availability.status, 422); assert.equal((await availability.json() as any).code, "INVALID_DATE");
  const quote = await post(handle, "/v1/quotes", { propertyId, checkIn: "2027-04-31", checkOut: "2027-05-03", guests: 2 }, "invalid-date-0001"); assert.equal(quote.status, 422); assert.equal((await quote.json() as any).code, "INVALID_DATE");
  const reversed = await post(handle, "/v1/quotes", { propertyId, checkIn: "2027-05-03", checkOut: "2027-05-03", guests: 2 }, "invalid-date-0002"); assert.equal(reversed.status, 422); assert.equal((await reversed.json() as any).code, "INVALID_STAY");
});

test("hold rechecks booking configuration authoritatively", async () => {
  const { handle, store } = fixture();
  const quote = await (await post(handle, "/v1/quotes", { propertyId, checkIn: "2027-02-01", checkOut: "2027-02-03", guests: 2 }, "quote-config-00001")).json() as any;
  store.properties.get(propertyId)!.bookingConfigured = false;
  const response = await post(handle, "/v1/holds", { quoteId: quote.id, guest: { firstName: "A", lastName: "B", email: "a@b.test" } }, "hold-config-000001");
  assert.equal(response.status, 409); assert.equal((await response.json() as any).code, "PROPERTY_BOOKING_NOT_CONFIGURED");
});

test("Stripe return never confirms; signed webhook does and is idempotent", async () => {
  const { handle, mailer } = fixture(); const quote = await (await post(handle, "/v1/quotes", { propertyId, checkIn: "2027-03-01", checkOut: "2027-03-03", guests: 2 }, "quote-key-000003")).json() as any;
  const hold = await (await post(handle, "/v1/holds", { quoteId: quote.id, guest: { firstName: "A", lastName: "B", email: "a@b.test" } }, "hold-key-0000003")).json() as any;
  const checkout = await post(handle, `/v1/holds/${hold.id}/checkout-session`, { successUrl: "https://preview.test/confirmation", cancelUrl: "https://preview.test/reserver" }, "checkout-key-0001"); assert.equal(checkout.status, 201);
  assert.equal((await (await call(handle, `/v1/holds/${hold.id}`)).json() as any).status, "ACTIVE");
  const event = JSON.stringify({ id: "evt_1", type: "checkout.session.completed", data: { object: { metadata: { holdId: hold.id } } } });
  const webhook = () => call(handle, "/v1/webhooks/stripe", { method: "POST", headers: { "stripe-signature": "test-signature" }, body: event });
  assert.equal((await webhook()).status, 200); assert.equal((await webhook()).status, 200); const confirmed = await (await call(handle, `/v1/holds/${hold.id}`)).json() as any; assert.equal(confirmed.paymentStatus, "SUCCEEDED"); assert.ok(confirmed.reservationId); assert.equal(mailer.sent.length, 1);
  const traveler = await call(handle, "/v1/traveler/reservation", { headers: { authorization: `Bearer ${mailer.sent[0].token}` } }); assert.equal(traveler.status, 200); assert.equal((await traveler.json() as any).status, "CONFIRMED");
});

test("email outbox survives failure and duplicate webhook retries delivery", async () => {
  const mailer = { sent: [] as any[], attempts: 0, async sendReservationLink(input: any) { this.attempts++; if (this.attempts === 1) throw new Error("temporary mail outage"); this.sent.push(input); } };
  const { handle, store } = fixture(true, { mailer });
  const quote = await (await post(handle, "/v1/quotes", { propertyId, checkIn: "2027-07-01", checkOut: "2027-07-03", guests: 2 }, "mail-quote-000001")).json() as any;
  const hold = await (await post(handle, "/v1/holds", { quoteId: quote.id, guest: { firstName: "A", lastName: "B", email: "a@b.test" } }, "mail-hold-0000001")).json() as any;
  const event = JSON.stringify({ id: "evt_mail", type: "checkout.session.completed", data: { object: { metadata: { holdId: hold.id } } } });
  const webhook = () => call(handle, "/v1/webhooks/stripe", { method: "POST", headers: { "stripe-signature": "test-signature" }, body: event });
  assert.equal((await webhook()).status, 200); const confirmed = store.holds.get(hold.id)!; assert.equal(confirmed.status, "CONSUMED"); assert.equal(store.emailOutbox.get(confirmed.reservationId!)!.status, "PENDING");
  assert.equal((await webhook()).status, 200); assert.equal(mailer.sent.length, 1); assert.equal(store.emailOutbox.get(confirmed.reservationId!)!.status, "SENT"); assert.equal(store.reservations.size, 1);
});

test("late and out-of-order payment events are reconciled idempotently", async () => {
  const { handle, store, clock } = fixture(); const stay = { propertyId, checkIn: "2027-08-01", checkOut: "2027-08-03", guests: 2 };
  const q1 = await (await post(handle, "/v1/quotes", stay, "late-quote-00001")).json() as any;
  const h1 = await (await post(handle, "/v1/holds", { quoteId: q1.id, guest: { firstName: "A", lastName: "B", email: "a@b.test" } }, "late-hold-000001")).json() as any;
  clock.advance(31 * 60_000);
  const q2 = await (await post(handle, "/v1/quotes", stay, "late-quote-00002")).json() as any;
  await post(handle, "/v1/holds", { quoteId: q2.id, guest: { firstName: "C", lastName: "D", email: "c@d.test" } }, "late-hold-000002");
  const late = JSON.stringify({ id: "evt_late", type: "checkout.session.completed", data: { object: { metadata: { holdId: h1.id } } } });
  const send = (event: string) => call(handle, "/v1/webhooks/stripe", { method: "POST", headers: { "stripe-signature": "test-signature" }, body: event });
  assert.equal((await send(late)).status, 200); assert.equal(store.holds.get(h1.id)!.paymentStatus, "PROCESSING"); assert.equal(store.paymentReconciliations.get("evt_late")!.reason, "PAID_DATES_REALLOCATED");
  assert.equal((await send(late)).status, 200); assert.equal(store.paymentReconciliations.size, 1);

  const q3 = await (await post(handle, "/v1/quotes", { ...stay, checkIn: "2027-09-01", checkOut: "2027-09-03" }, "order-quote-00001")).json() as any;
  const h3 = await (await post(handle, "/v1/holds", { quoteId: q3.id, guest: { firstName: "E", lastName: "F", email: "e@f.test" } }, "order-hold-000001")).json() as any;
  const failed = JSON.stringify({ id: "evt_failed_first", type: "checkout.session.async_payment_failed", data: { object: { metadata: { holdId: h3.id } } } });
  const completed = JSON.stringify({ id: "evt_completed_later", type: "checkout.session.completed", data: { object: { metadata: { holdId: h3.id } } } });
  await send(failed); assert.equal(store.holds.get(h3.id)!.paymentStatus, "FAILED"); await send(completed); assert.equal(store.holds.get(h3.id)!.paymentStatus, "SUCCEEDED"); assert.equal(store.reservations.size, 1);
});

test("a paid expired hold is confirmed when its nights remain free", async () => {
  const { handle, store, clock } = fixture();
  const quote = await (await post(handle, "/v1/quotes", { propertyId, checkIn: "2027-10-01", checkOut: "2027-10-03", guests: 2 }, "free-late-quote01")).json() as any;
  const hold = await (await post(handle, "/v1/holds", { quoteId: quote.id, guest: { firstName: "A", lastName: "B", email: "a@b.test" } }, "free-late-hold001")).json() as any;
  clock.advance(31 * 60_000);
  const event = JSON.stringify({ id: "evt_free_late", type: "checkout.session.completed", data: { object: { metadata: { holdId: hold.id } } } });
  const response = await call(handle, "/v1/webhooks/stripe", { method: "POST", headers: { "stripe-signature": "test-signature" }, body: event });
  assert.equal(response.status, 200); assert.equal(store.holds.get(hold.id)!.status, "CONSUMED"); assert.equal(store.holds.get(hold.id)!.paymentStatus, "SUCCEEDED"); assert.equal(store.paymentReconciliations.size, 0); assert.equal(store.reservations.size, 1);
});

test("owner auth, calendar block, iCal redaction and sync", async () => {
  const { handle } = fixture(), auth = { authorization: "Bearer owner-test-token" }, jsonHeaders = { ...auth, "content-type": "application/json", "idempotency-key": "owner-key-00000001" };
  assert.equal((await call(handle, `/v1/admin/calendar?propertyId=${propertyId}&from=2027-01-01&to=2027-02-01`)).status, 401);
  const block = await call(handle, "/v1/admin/blocks", { method: "POST", headers: jsonHeaders, body: JSON.stringify({ propertyId, checkIn: "2027-04-01", checkOut: "2027-04-03", reason: "Travaux" }) }); assert.equal(block.status, 201);
  const source = await call(handle, "/v1/admin/ical-sources/AIRBNB", { method: "PUT", headers: { ...jsonHeaders, "idempotency-key": "ical-key-00000001" }, body: JSON.stringify({ propertyId, url: "https://calendar.example.test/private.ics?secret=yes" }) }); const sourceBody = await source.json() as any; assert.equal(sourceBody.sourceHint, "calendar.example.test"); assert.equal(JSON.stringify(sourceBody).includes("secret=yes"), false);
  const listed = await (await call(handle, `/v1/admin/ical-sources?propertyId=${propertyId}`, { headers: auth })).json() as any; assert.equal(listed.items.length, 2);
  const sync = await call(handle, "/v1/admin/sync-runs", { method: "POST", headers: { ...jsonHeaders, "idempotency-key": "sync-key-00000001" }, body: JSON.stringify({ propertyId }) }); assert.equal(sync.status, 202);
  const calendar = await (await call(handle, `/v1/admin/calendar?propertyId=${propertyId}&from=2027-04-01&to=2027-04-05`, { headers: auth })).json() as any; assert.equal(calendar.items[0].kind, "MANUAL_BLOCK");
});

test("iCal synchronization is rate limited with Retry-After", async () => {
  const { handle } = fixture(); const headers = { authorization: "Bearer owner-test-token", "content-type": "application/json", "idempotency-key": "rate-sync-000001" };
  assert.equal((await call(handle, "/v1/admin/sync-runs", { method: "POST", headers, body: JSON.stringify({ propertyId }) })).status, 202);
  const limited = await call(handle, "/v1/admin/sync-runs", { method: "POST", headers: { ...headers, "idempotency-key": "rate-sync-000002" }, body: JSON.stringify({ propertyId }) });
  assert.equal(limited.status, 429); assert.equal(limited.headers.get("retry-after"), "60"); assert.equal((await limited.json() as any).code, "SYNC_RATE_LIMITED");
});

test("remaining owner reads and deletes follow the contract", async () => {
  const { handle, store } = fixture();
  const auth = { authorization: "Bearer owner-test-token" };
  const headers = { ...auth, "content-type": "application/json", "idempotency-key": "remaining-key-0001" };
  const created = await (await call(handle, "/v1/admin/blocks", { method: "POST", headers, body: JSON.stringify({ propertyId, checkIn: "2027-05-01", checkOut: "2027-05-02" }) })).json() as any;
  assert.equal((await call(handle, `/v1/admin/blocks/${created.id}`, { method: "DELETE", headers: auth })).status, 204);

  const now = "2027-01-01T10:00:00.000Z", reservationId = "20000000-0000-4000-8000-000000000001";
  store.reservations.set(reservationId, { id: reservationId, property: { name: "Chez Nours", slug: "chez-nours" }, stay: { checkIn: "2027-06-01", checkOut: "2027-06-03" }, status: "CONFIRMED", total: { amount: 26500, currency: "EUR" }, origin: "DIRECT", externalReference: "cs_test", createdAt: now, updatedAt: now });
  assert.equal((await call(handle, `/v1/admin/reservations?propertyId=${propertyId}`, { headers: auth })).status, 200);
  assert.equal((await call(handle, `/v1/admin/reservations/${reservationId}`, { headers: auth })).status, 200);

  const sourceHeaders = { ...headers, "idempotency-key": "remaining-ical-001" };
  await call(handle, "/v1/admin/ical-sources/BOOKING", { method: "PUT", headers: sourceHeaders, body: JSON.stringify({ propertyId, url: "https://booking.example.test/private.ics" }) });
  assert.equal((await call(handle, "/v1/admin/ical-sources/BOOKING", { method: "DELETE", headers: auth })).status, 204);
  const sync = await (await call(handle, "/v1/admin/sync-runs", { method: "POST", headers: { ...headers, "idempotency-key": "remaining-sync-001" }, body: JSON.stringify({ propertyId }) })).json() as any;
  assert.equal((await call(handle, `/v1/admin/sync-runs/${sync.id}`, { headers: auth })).status, 200);
});

test("problem details and invalid webhook signature are stable", async () => {
  const { handle } = fixture();
  const missing = await call(handle, "/v1/unknown"); const p = await missing.json() as any;
  assert.equal(missing.headers.get("content-type"), "application/problem+json"); assert.equal(p.code, "ROUTE_NOT_FOUND"); assert.ok(p.correlationId);
  const webhook = await call(handle, "/v1/webhooks/stripe", { method: "POST", headers: { "stripe-signature": "wrong" }, body: "{}" }); assert.equal(webhook.status, 400); assert.equal((await webhook.json() as any).code, "INVALID_STRIPE_SIGNATURE");
});
