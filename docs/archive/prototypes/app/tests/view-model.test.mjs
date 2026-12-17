import test from "node:test";
import assert from "node:assert/strict";
import { activePropertyId, availabilityNightModel, bookingSearchValues, escapeHtml, formatMoney, isBookingOpen, isTerminalHold, parseRoute } from "../js/view-model.js";

test("parseRoute conserve le jeton dans le fragment applicatif", () => {
  const route = parseRoute("#/reservation?token=secret-value");
  assert.equal(route.path, "/reservation");
  assert.equal(route.query.get("token"), "secret-value");
});

test("les critères de recherche sont restaurés depuis le fragment", () => {
  const route = parseRoute("#/reserver?checkIn=2027-02-10&checkOut=2027-02-14&guests=3");
  assert.deepEqual(bookingSearchValues(route.query), { checkIn: "2027-02-10", checkOut: "2027-02-14", guests: 3 });
});

test("l'identifiant actif vient toujours du Property chargé", () => {
  const id = "80000000-0000-4000-8000-000000000008";
  assert.equal(activePropertyId({ id }), id);
  assert.throws(() => activePropertyId({}), /identifiant/);
});

test("une nuit indisponible est désactivée et libellée sans couleur", () => {
  assert.deepEqual(availabilityNightModel({ available: false }), { available: false, disabled: true, label: "Indisponible" });
  assert.deepEqual(availabilityNightModel({ available: true }), { available: true, disabled: false, label: "Disponible" });
});

test("formatMoney traite les montants en unité mineure", () => {
  assert.match(formatMoney({ amount: 12345, currency: "EUR" }), /123,45/);
});

test("seuls les états terminaux arrêtent le polling", () => {
  assert.equal(isTerminalHold({ status: "ACTIVE", paymentStatus: "PROCESSING" }), false);
  assert.equal(isTerminalHold({ status: "CONSUMED", paymentStatus: "SUCCEEDED" }), true);
  assert.equal(isTerminalHold({ status: "ACTIVE", paymentStatus: "FAILED" }), true);
});

test("les actions commerciales restent fermées sans configuration explicite", () => {
  assert.equal(isBookingOpen({ bookingConfigured: false }), false);
  assert.equal(isBookingOpen({}), false);
  assert.equal(isBookingOpen({ bookingConfigured: true }), true);
});

test("escapeHtml neutralise le contenu injecté", () => {
  assert.equal(escapeHtml('<img src=x onerror="x">'), "&lt;img src=x onerror=&quot;x&quot;&gt;");
});
