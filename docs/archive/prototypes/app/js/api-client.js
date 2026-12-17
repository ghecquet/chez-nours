export class ApiProblem extends Error {
  constructor(problem, status = 500) {
    super(problem?.detail || problem?.title || "Une erreur est survenue.");
    this.name = "ApiProblem";
    this.status = status;
    this.code = problem?.code || "UNKNOWN_ERROR";
    this.problem = problem;
  }
}

export function createIdempotencyKey(prefix = "web") {
  const random = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
  return `${prefix}-${random}`;
}

export class ApiClient {
  constructor({ baseUrl, fetchImpl = globalThis.fetch, ownerToken = () => null }) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.fetchImpl = fetchImpl;
    this.ownerToken = ownerToken;
  }

  async request(path, { method = "GET", body, owner = false, travelerToken, idempotencyKey } = {}) {
    const headers = { Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
    const token = owner ? this.ownerToken() : travelerToken;
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (response.status === 204) return undefined;
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new ApiProblem(payload, response.status);
    return payload;
  }

  getProperty(slug) { return this.request(`/v1/properties/${encodeURIComponent(slug)}`); }
  getAvailability(slug, from, to) { return this.request(`/v1/properties/${encodeURIComponent(slug)}/availability?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`); }
  createQuote(input) { return this.request("/v1/quotes", { method: "POST", body: input, idempotencyKey: createIdempotencyKey("quote") }); }
  createHold(input) { return this.request("/v1/holds", { method: "POST", body: input, idempotencyKey: createIdempotencyKey("hold") }); }
  getHold(id) { return this.request(`/v1/holds/${encodeURIComponent(id)}`); }
  createCheckoutSession(id, input) { return this.request(`/v1/holds/${encodeURIComponent(id)}/checkout-session`, { method: "POST", body: input, idempotencyKey: createIdempotencyKey("checkout") }); }
  getTravelerReservation(token) { return this.request("/v1/traveler/reservation", { travelerToken: token }); }
  getOwnerCalendar(propertyId, from, to) { return this.request(`/v1/admin/calendar?propertyId=${encodeURIComponent(propertyId)}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, { owner: true }); }
  listReservations(propertyId, status = "") { return this.request(`/v1/admin/reservations?propertyId=${encodeURIComponent(propertyId)}${status ? `&status=${encodeURIComponent(status)}` : ""}`, { owner: true }); }
  getOwnerReservation(id) { return this.request(`/v1/admin/reservations/${encodeURIComponent(id)}`, { owner: true }); }
  createManualBlock(input) { return this.request("/v1/admin/blocks", { method: "POST", body: input, owner: true, idempotencyKey: createIdempotencyKey("block") }); }
  deleteManualBlock(id) { return this.request(`/v1/admin/blocks/${encodeURIComponent(id)}`, { method: "DELETE", owner: true }); }
  listIcalSources(propertyId) { return this.request(`/v1/admin/ical-sources?propertyId=${encodeURIComponent(propertyId)}`, { owner: true }); }
  configureIcalSource(provider, input) { return this.request(`/v1/admin/ical-sources/${encodeURIComponent(provider)}`, { method: "PUT", body: input, owner: true, idempotencyKey: createIdempotencyKey("ical") }); }
  disableIcalSource(provider) { return this.request(`/v1/admin/ical-sources/${encodeURIComponent(provider)}`, { method: "DELETE", owner: true }); }
  startCalendarSync(propertyId) { return this.request("/v1/admin/sync-runs", { method: "POST", body: { propertyId }, owner: true, idempotencyKey: createIdempotencyKey("sync") }); }
  getCalendarSync(id) { return this.request(`/v1/admin/sync-runs/${encodeURIComponent(id)}`, { owner: true }); }
}
