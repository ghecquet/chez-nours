const DEFAULT_PROPERTY_ID = "00000000-0000-4000-8000-000000000001";

function response(status, value) {
  return new Response(value === undefined ? null : JSON.stringify(value), {
    status,
    headers: value === undefined ? {} : { "Content-Type": "application/json" },
  });
}

function problem(status, code, detail) {
  return response(status, {
    type: "about:blank",
    title: status === 401 ? "Authentification requise" : "Configuration incomplète",
    status,
    code,
    detail,
    correlationId: "mock-correlation-id",
  });
}

function previewNights() {
  const start = new Date();
  start.setUTCHours(12, 0, 0, 0);
  return Array.from({ length: 21 }, (_, index) => {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + index);
    return { date: date.toISOString().slice(0, 10), available: index % 5 !== 3, minimumStay: 2 };
  });
}

export function createMockFetch({ configuredQuote = null, propertyId = DEFAULT_PROPERTY_ID, nights = null } = {}) {
  const availabilityNights = nights ?? previewNights();
  const property = {
    id: propertyId,
    slug: "chez-nours",
    name: "Chez Nours",
    locale: "fr-FR",
    timezone: "Europe/Paris",
    currency: "EUR",
    bookingConfigured: Boolean(configuredQuote),
    content: {
      eyebrow: "Une parenthèse au cœur des Pyrénées",
      summary: "Un duplex cosy à Cauterets.",
      missing: ["tarifs", "conditions de réservation", "capacité", "galerie complète"],
    },
  };
  const state = {
    authenticated: false,
    blocks: [],
    sources: ["AIRBNB", "BOOKING"].map((provider) => ({ propertyId, provider, configured: false, enabled: false, sourceHint: null, configuredAt: null, lastSuccessAt: null, lastErrorCode: null, importedEventCount: 0 })),
  };

  const requireOwner = (headers) => headers.get("Authorization") === "Bearer mock-owner-token";

  return Object.assign(async (url, options = {}) => {
    const target = new URL(url.replace("mock://chez-nours", "https://mock.invalid"));
    const method = options.method || "GET";
    const headers = new Headers(options.headers);
    const body = options.body ? JSON.parse(options.body) : undefined;
    const path = target.pathname;

    if (method === "GET" && path === "/v1/properties/chez-nours") return response(200, property);
    if (method === "GET" && path.endsWith("/availability")) {
      const from = target.searchParams.get("from");
      const to = target.searchParams.get("to");
      return response(200, { propertyId, from, to, nights: availabilityNights, generatedAt: new Date().toISOString() });
    }
    if (method === "POST" && path === "/v1/quotes") {
      if (body.propertyId !== propertyId) return problem(404, "PROPERTY_NOT_FOUND", "Logement introuvable.");
      if (!configuredQuote) return problem(409, "PROPERTY_BOOKING_NOT_CONFIGURED", "Les tarifs et règles de séjour doivent être configurés avant l’ouverture des réservations.");
      return response(201, { ...configuredQuote, propertyId, stay: { checkIn: body.checkIn, checkOut: body.checkOut }, guests: body.guests });
    }
    if (method === "POST" && (path === "/v1/holds" || path.endsWith("/checkout-session"))) return problem(409, "PROPERTY_BOOKING_NOT_CONFIGURED", "Le parcours commercial de démonstration n’est pas configuré.");
    if (method === "GET" && /^\/v1\/holds\//.test(path)) return problem(404, "HOLD_NOT_FOUND", "Verrou introuvable.");
    if (method === "GET" && path === "/v1/traveler/reservation") return problem(404, "RESERVATION_NOT_FOUND", "Lien invalide, expiré ou révoqué.");

    if (path.startsWith("/v1/admin/") && !requireOwner(headers)) return problem(401, "UNAUTHORIZED", "Connectez-vous pour accéder à cet espace.");
    if (method === "GET" && path === "/v1/admin/calendar") return response(200, { items: [...state.blocks], syncFreshness: state.sources.map(({ provider, lastSuccessAt, lastErrorCode }) => ({ provider, state: "IDLE", lastSuccessAt, nextAttemptAt: null, lastErrorCode })) });
    if (method === "GET" && path === "/v1/admin/reservations") return response(200, { items: [] });
    if (method === "GET" && /^\/v1\/admin\/reservations\//.test(path)) return problem(404, "RESERVATION_NOT_FOUND", "Réservation introuvable.");
    if (method === "POST" && path === "/v1/admin/blocks") {
      const item = { id: crypto.randomUUID(), propertyId: body.propertyId, kind: "MANUAL_BLOCK", range: { checkIn: body.checkIn, checkOut: body.checkOut }, label: body.reason || "Blocage manuel", origin: "MANUAL", status: "CONFIRMED", createdAt: new Date().toISOString() };
      state.blocks.push(item);
      return response(201, { id: item.id, propertyId: item.propertyId, checkIn: body.checkIn, checkOut: body.checkOut, reason: body.reason, createdAt: item.createdAt });
    }
    if (method === "DELETE" && /^\/v1\/admin\/blocks\//.test(path)) {
      const id = path.split("/").at(-1);
      const index = state.blocks.findIndex((item) => item.id === id);
      if (index < 0) return problem(404, "BLOCK_NOT_FOUND", "Blocage introuvable.");
      state.blocks.splice(index, 1);
      return response(204);
    }
    if (method === "GET" && path === "/v1/admin/ical-sources") return response(200, { items: state.sources });
    if (method === "PUT" && /^\/v1\/admin\/ical-sources\//.test(path)) {
      const provider = path.split("/").at(-1);
      if (!/^https:\/\//.test(body.url)) return problem(422, "INVALID_ICAL_URL", "L’URL iCal doit utiliser HTTPS.");
      const item = state.sources.find((source) => source.provider === provider);
      Object.assign(item, { configured: true, enabled: true, sourceHint: new URL(body.url).hostname, configuredAt: new Date().toISOString() });
      return response(200, item);
    }
    if (method === "DELETE" && /^\/v1\/admin\/ical-sources\//.test(path)) {
      const provider = path.split("/").at(-1);
      const item = state.sources.find((source) => source.provider === provider);
      Object.assign(item, { configured: false, enabled: false, sourceHint: null, configuredAt: null });
      return response(204);
    }
    if (method === "POST" && path === "/v1/admin/sync-runs") return response(202, { id: crypto.randomUUID(), propertyId: body.propertyId, state: "SUCCEEDED", requestedAt: new Date().toISOString(), completedAt: new Date().toISOString(), sources: state.sources.map(({ provider }) => ({ provider, state: "SUCCEEDED", lastSuccessAt: new Date().toISOString(), nextAttemptAt: null, lastErrorCode: null })) });
    if (method === "GET" && /^\/v1\/admin\/sync-runs\//.test(path)) return problem(404, "SYNC_NOT_FOUND", "Synchronisation introuvable.");
    return problem(404, "NOT_FOUND", "Ressource introuvable.");
  }, { state, authenticate() { state.authenticated = true; return "mock-owner-token"; } });
}
