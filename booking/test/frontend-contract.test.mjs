import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";
import {
  API_ROUTES,
  COPY,
  CUSTOMER_WELCOME_COPY,
  apiJson,
  formatReservation,
  initialState,
  isValidEmail,
  normalizeOtp,
  translate,
  transition,
} from "../public/app.js";

const publicRoot = new URL("../public/", import.meta.url);
const text = (name) => readFile(new URL(name, publicRoot), "utf8");

test("static document exposes accessible home, OTP and account landmarks", async () => {
  const html = await text("index.html");
  assert.match(html, /<html lang="fr" data-analytics-app="booking">/);
  assert.match(html, /class="skip-link" href="#main-content"/);
  assert.match(html, /<main id="main-content" tabindex="-1">/);
  assert.match(html, /data-screen="home"/);
  assert.match(html, /data-screen="signin"[^>]*aria-labelledby="signin-title"/);
  assert.match(html, /data-screen="account"[^>]*aria-labelledby="account-title"/);
  assert.match(html, /id="otp"[^>]*inputmode="numeric"[^>]*autocomplete="one-time-code"[^>]*pattern="\[0-9\]\{6\}"/);
  assert.match(html, /id="otp-error" aria-live="polite"/);
  assert.match(html, /data-global-status role="status" aria-live="polite" aria-atomic="true"/);
  assert.doesNotMatch(html, /data-reveal-code/);
});

test("approved local fonts and v3 visual safeguards are bundled without network CSS", async () => {
  const css = await text("styles.css");
  assert.match(css, /font-family: "Chez Cormorant"/);
  assert.match(css, /font-family: "Chez Jost"/);
  assert.match(css, /CormorantGaramond-latin-ext\.woff2/);
  assert.match(css, /Jost-latin-ext\.woff2/);
  assert.doesNotMatch(css, /@import|url\(\s*["']?https?:\/\//i);
  assert.match(css, /--white: #ffffff/);
  assert.match(css, /--oxblood: #722f37/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.doesNotMatch(css, /media-breathe/);
  assert.match(css, /@media \(max-width: 480px\)/);
  for (const asset of [
    "fonts/CormorantGaramond-latin-ext.woff2",
    "fonts/Jost-latin-ext.woff2",
    "fonts/OFL-CormorantGaramond.txt",
    "fonts/OFL-Jost.txt",
    "assets/chez-nours-brand-320.jpeg",
    "assets/favicon.svg",
  ]) await access(new URL(asset, publicRoot));
});

test("FR, EN and ES copy catalogs have exact parity", () => {
  const expected = Object.keys(COPY.fr).sort();
  assert.deepEqual(Object.keys(COPY.en).sort(), expected);
  assert.deepEqual(Object.keys(COPY.es).sort(), expected);
  for (const locale of ["fr", "en", "es"]) {
    for (const [key, value] of Object.entries(COPY[locale])) {
      assert.equal(typeof value, "string", `${locale}.${key}`);
      assert.ok(value.trim().length > 0, `${locale}.${key}`);
    }
  }
});

test("locale lookup is strict and navigation metadata is translated", async () => {
  assert.equal(translate("fr", "brandHomeLabel"), "Chez Nours — accueil");
  assert.equal(translate("en", "brandHomeLabel"), "Chez Nours — home");
  assert.equal(translate("es", "brandHomeLabel"), "Chez Nours — inicio");
  assert.throws(() => translate("en", "missingKey"), /Missing translation: en\.missingKey/);
  assert.throws(() => translate("de", "titleHome"), /Unsupported locale: de/);

  const html = await text("index.html");
  const source = await text("app.js");
  assert.match(html, /class="brand"[^>]*data-i18n-aria-label="brandHomeLabel"/);
  assert.match(source, /home: "titleHome", signin: "titleSignin", account: "titleAccount", owner: "titleOwner", availability: "titleAvailability", booking: "titleBooking", checkout: "titleCheckout", error: "titleError"/);
  assert.doesNotMatch(source, /COPY\.fr\[key\]|`Chez Nours — \$\{name\}`/);
  for (const locale of ["fr", "en", "es"]) {
    for (const key of ["brandHomeLabel", "titleHome", "titleSignin", "titleAccount", "titleError"]) {
      assert.ok(translate(locale, key).startsWith("Chez Nours — "), `${locale}.${key}`);
    }
    for (const key of ["loading", "locked", "released", "expired", "offline", "error"]) {
      assert.ok(CUSTOMER_WELCOME_COPY[locale][key].trim().length > 0, `${locale}.customerWelcome.${key}`);
    }
  }
});

test("frontend uses only the approved same-origin slice endpoints", async () => {
  const { documentSpecimen, customerWelcome, customerPoliceForms, financialDocuments, stayRequests, stayGuide, stayWeather, acceptCancellation, ownerCancellation, ...staticRoutes } = API_ROUTES;
  assert.deepEqual(staticRoutes, {
    startOtp: "/api/v1/auth/customer/otp/start",
    latestDemoMail: "/__test/mail/latest",
    verifyOtp: "/api/v1/auth/customer/otp/complete",
    reservationHistory: "/api/v1/me/reservations",
    logout: "/api/v1/auth/customer/logout",
    availability: "/api/v1/availability",
    quote: "/api/v1/quotes",
    demoFlows: "/__test/checkout/flows",
    ownerMfa: "/owner/mfa/verify",
    ownerOperations: "/api/v1/owner/operations",
    ownerBookingDeposit: "/api/v1/owner/booking-deposit",
    ownerStayRequests: "/api/v1/owner/stay-requests",
    ownerCalendar: "/api/v1/owner/calendar",
    ownerContinuityExport: "/api/v1/owner/continuity/export",
    ownerBeds24Status: "/api/v1/owner/beds24/status",
    ownerBeds24Sync: "/api/v1/owner/beds24/sync",
    ownerPassword: "/api/v1/auth/owner/password",
    ownerWelcome: "/api/v1/owner/content/welcome",
    ownerWelcomePublish: "/api/v1/owner/content/welcome/publish",
    ownerWelcomeRollback: "/api/v1/owner/content/welcome/rollback",
  });
  assert.equal(documentSpecimen("reservation id"), "/api/v1/me/reservations/reservation%20id/documents/specimen");
  assert.equal(customerWelcome("reservation id", "es", true), "/api/v1/me/reservations/reservation%20id/welcome?locale=es&demoState=released");
  assert.equal(customerPoliceForms("reservation id"), "/api/v1/me/reservations/reservation%20id/police-forms");
  assert.equal(financialDocuments("reservation id"), "/api/v1/me/reservations/reservation%20id/financial-documents");
  assert.equal(stayRequests("reservation id"), "/api/v1/me/reservations/reservation%20id/requests");
  assert.equal(stayGuide("reservation id", "es"), "/api/v1/me/reservations/reservation%20id/guide?locale=es");
  assert.equal(stayWeather("reservation id"), "/api/v1/me/reservations/reservation%20id/weather");
  assert.equal(acceptCancellation("reservation id", "request id"), "/api/v1/me/reservations/reservation%20id/requests/request%20id/accept");
  assert.equal(ownerCancellation("request id"), "/api/v1/owner/stay-requests/request%20id/cancellation");
  const source = await text("app.js");
  assert.match(source, /"X-Demo-Mail-Key": demoKey/);
  assert.match(source, /windowRef\.__CN_LOCAL_DEMO__\?\.mailKey/);
  assert.doesNotMatch(source, /localStorage/);
  assert.match(source, /sessionStorage\.(?:setItem|getItem)\("cn-demo-booker-email"/);
  assert.doesNotMatch(source.replace('"https://login.smoobu.com/fr/booking/detail/"', '""'), /https?:\/\//);
  assert.match(source, /apiJson\("\/api\/v1\/checkout" \+ path/);
});

test("authentication state transitions never infer a reservation from OTP start", () => {
  const start = initialState();
  const signin = transition(start, { type: "START_SIGNIN" });
  assert.equal(signin.screen, "signin");
  assert.equal(signin.authStage, "email");
  const sent = transition(signin, { type: "OTP_SENT", email: "camille.chez-nours@example.com" });
  assert.equal(sent.authStage, "otp");
  assert.equal(sent.reservation, null);
  const authenticated = transition(sent, { type: "AUTHENTICATED", csrfToken: "opaque-csrf" });
  assert.equal(authenticated.screen, "signin");
  assert.equal(authenticated.reservation, null);
  const account = transition(authenticated, { type: "ACCOUNT_LOADED", reservation: { id: "reservation-cn-m0-001" } });
  assert.equal(account.screen, "account");
  const logout = transition(account, { type: "LOGOUT" });
  assert.equal(logout.screen, "home");
  assert.equal(logout.csrfToken, null);
  assert.equal(logout.reservation, null);
});

test("unconfirmed logout preserves authenticated account state and recovery copy", async () => {
  const authenticated = {
    ...initialState(),
    screen: "account",
    csrfToken: "opaque-csrf",
    reservation: { id: "reservation-cn-m0-001" },
  };
  const failed = transition(authenticated, { type: "LOGOUT_FAILED" });
  assert.equal(failed.screen, "account");
  assert.equal(failed.csrfToken, "opaque-csrf");
  assert.deepEqual(failed.reservation, authenticated.reservation);
  assert.equal(failed.error, "LOGOUT_UNCONFIRMED");

  for (const locale of ["fr", "en", "es"]) {
    assert.ok(translate(locale, "logoutUnconfirmed").length > 50);
  }

  const source = await text("app.js");
  assert.match(source, /if \(requestError\.status === 401\)/);
  assert.match(source, /transition\(state, \{ type: "LOGOUT_FAILED" \}\)/);
  assert.match(source, /showScreen\("account", \{ focus: false \}\)/);
  assert.match(source, /setStatus\(t\("logoutUnconfirmed"\), "error"\)/);
  assert.match(source, /if \(restoreLogoutFocus\) button\.focus\(\)/);
});

test("OTP and email inputs are normalized and validated without account enumeration", () => {
  assert.equal(normalizeOtp(" 12a-34 56 "), "123456");
  assert.equal(normalizeOtp("123456789"), "123456");
  assert.equal(isValidEmail("camille.chez-nours@example.com"), true);
  assert.equal(isValidEmail("not-an-email"), false);
  for (const locale of ["fr", "en", "es"]) {
    assert.ok(COPY[locale].genericOtpSent.length > 20);
    assert.doesNotMatch(COPY[locale].genericOtpSent, /camille|known|exists|existe|existe/i);
  }
});

test("reservation projection formats Europe/Paris dates and EUR consistently by locale", () => {
  const fixture = {
    id: "reservation-cn-m0-001",
    itinerary: { checkIn: "2028-11-13", checkOut: "2028-11-15" },
    billing: { currency: "EUR", totalMinor: 12345 },
  };
  const fr = formatReservation(fixture, "fr");
  const en = formatReservation(fixture, "en");
  const es = formatReservation(fixture, "es");
  assert.equal(fr.id, fixture.id);
  assert.match(fr.checkIn, /13/);
  assert.match(en.checkIn, /13/);
  assert.match(es.checkIn, /13/);
  assert.match(fr.total, /123,45/);
  assert.match(en.total, /123\.45/);
  assert.match(es.total, /123,45/);
});

test("JSON client enforces same-origin credentials, no-store and stable errors", async () => {
  let captured;
  const success = await apiJson("/example", { method: "POST", body: "{}" }, async (route, options) => {
    captured = { route, options };
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "Content-Type": "application/json" } });
  });
  assert.deepEqual(success, { ok: true });
  assert.equal(captured.route, "/example");
  assert.equal(captured.options.credentials, "same-origin");
  assert.equal(captured.options.cache, "no-store");
  assert.equal(captured.options.headers["Content-Type"], "application/json");
  await assert.rejects(
    () => apiJson("/example", {}, async () => new Response(JSON.stringify({ code: "UNAUTHENTICATED" }), { status: 401 })),
    (error) => error.status === 401 && error.code === "UNAUTHENTICATED",
  );
});

test("the static shell contains calendar, quote and a checkout that requires a configured runtime", async () => {
  const html = await text("index.html");
  assert.match(html, /data-i18n="syntheticFixture"/);
  assert.match(html, /data-i18n-alt="living-room-alt"[^>]*fetchpriority="high"/);
  assert.match(html, /<video controls playsinline preload="none"/);
  assert.doesNotMatch(html, /<video[^>]*\bautoplay\b/);
  assert.match(html, /data-screen="availability"/);
  assert.match(html, /data-booking-dates/);
  assert.match(html, /data-calendar-days/);
  assert.match(html, /data-quote-panel/);
  assert.match(html, /quoteWarning/);
  assert.match(html, /data-screen="checkout"[^>]*hidden/);
  assert.match(html, /data-demo-checkout-submit[^>]*disabled/);
  assert.doesNotMatch(html, /data-guest-checkout="enabled"/);
});

test("Beds24 read-only quote branch preserves guest count and never enables checkout", async () => {
  const app = await text("../public/app.js");
  assert.match(app, /guestCount/);
  assert.match(app, /state\.quote\?\.environment === "BEDS24_READ_ONLY"/);
  assert.match(app, /state\.quote\.bookable === false/);
  assert.match(app, /state\.quote\.validForPayment === false/);
  assert.match(app, /lineItems\.slice\(1\)\.reduce/);
});
