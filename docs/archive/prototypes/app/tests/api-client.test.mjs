import test from "node:test";
import assert from "node:assert/strict";
import { ApiClient, ApiProblem } from "../js/api-client.js";
import { createMockFetch } from "../js/mock-api.js";

const propertyId = "00000000-0000-4000-8000-000000000001";

test("le mock expose le contenu réel connu sans tarif inventé", async () => {
  const api = new ApiClient({ baseUrl: "mock://chez-nours", fetchImpl: createMockFetch() });
  const property = await api.getProperty("chez-nours");
  assert.equal(property.name, "Chez Nours");
  assert.equal(property.bookingConfigured, false);
  await assert.rejects(() => api.createQuote({ propertyId, checkIn: "2027-01-10", checkOut: "2027-01-12", guests: 2 }), (error) => error instanceof ApiProblem && error.code === "PROPERTY_BOOKING_NOT_CONFIGURED" && error.status === 409);
  await assert.rejects(() => api.createHold({ quoteId: "00000000-0000-4000-8000-000000000099", guest: { firstName: "Test", lastName: "QA", email: "qa@example.test" } }), (error) => error instanceof ApiProblem && error.code === "PROPERTY_BOOKING_NOT_CONFIGURED" && error.status === 409);
});

test("l'identifiant du Property chargé pilote les appels métier", async () => {
  const remotePropertyId = "90000000-0000-4000-8000-000000000009";
  const quote = { id: "91000000-0000-4000-8000-000000000009", lineItems: [], total: { amount: 12300, currency: "EUR" }, expiresAt: "2027-01-01T00:00:00Z" };
  const api = new ApiClient({ baseUrl: "mock://chez-nours", fetchImpl: createMockFetch({ propertyId: remotePropertyId, configuredQuote: quote }) });
  const loaded = await api.getProperty("chez-nours");
  const created = await api.createQuote({ propertyId: loaded.id, checkIn: "2027-01-10", checkOut: "2027-01-12", guests: 2 });
  assert.equal(created.propertyId, remotePropertyId);
  await assert.rejects(() => api.createQuote({ propertyId, checkIn: "2027-01-10", checkOut: "2027-01-12", guests: 2 }), (error) => error.code === "PROPERTY_NOT_FOUND");
});

test("la disponibilité transporte les nuits disponibles et indisponibles", async () => {
  const nights = [{ date: "2027-01-10", available: true, minimumStay: 2 }, { date: "2027-01-11", available: false }];
  const api = new ApiClient({ baseUrl: "mock://chez-nours", fetchImpl: createMockFetch({ nights }) });
  const availability = await api.getAvailability("chez-nours", "2027-01-10", "2027-01-12");
  assert.deepEqual(availability.nights, nights);
});

test("les opérations owner exigent un bearer token", async () => {
  const mock = createMockFetch();
  const api = new ApiClient({ baseUrl: "mock://chez-nours", fetchImpl: mock, ownerToken: () => null });
  await assert.rejects(() => api.listReservations(propertyId), (error) => error.status === 401);
});

test("une URL iCal est acceptée en écriture mais jamais retournée", async () => {
  const mock = createMockFetch();
  const api = new ApiClient({ baseUrl: "mock://chez-nours", fetchImpl: mock, ownerToken: () => "mock-owner-token" });
  const saved = await api.configureIcalSource("AIRBNB", { propertyId, url: "https://calendar.example/secret.ics" });
  assert.equal(saved.configured, true);
  assert.equal(saved.sourceHint, "calendar.example");
  assert.equal("url" in saved, false);
  const listed = await api.listIcalSources(propertyId);
  assert.equal("url" in listed.items[0], false);
});

test("un blocage manuel apparaît dans le calendrier unifié", async () => {
  const mock = createMockFetch();
  const api = new ApiClient({ baseUrl: "mock://chez-nours", fetchImpl: mock, ownerToken: () => "mock-owner-token" });
  await api.createManualBlock({ propertyId, checkIn: "2027-02-01", checkOut: "2027-02-03", reason: "Travaux" });
  const calendar = await api.getOwnerCalendar(propertyId, "2027-02-01", "2027-03-01");
  assert.equal(calendar.items.length, 1);
  assert.equal(calendar.items[0].kind, "MANUAL_BLOCK");
});

test("les écritures envoient une clé d'idempotence", async () => {
  let headers;
  const fetchImpl = async (_url, options) => { headers = new Headers(options.headers); return new Response(JSON.stringify({ id: "q", propertyId, stay: {}, guests: 1, lineItems: [], total: { amount: 0, currency: "EUR" }, expiresAt: new Date().toISOString() }), { status: 201, headers: { "Content-Type": "application/json" } }); };
  const api = new ApiClient({ baseUrl: "https://api.example", fetchImpl });
  await api.createQuote({ propertyId, checkIn: "2027-01-10", checkOut: "2027-01-12", guests: 1 });
  assert.ok(headers.get("Idempotency-Key")?.length >= 16);
});
