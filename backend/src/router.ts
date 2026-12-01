import { ApiError, BookingService } from "./service.ts";

const json = (body: unknown, status = 200, headers: HeadersInit = {}) => new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
const problem = (error: ApiError) => json({ type: `urn:chez-nours:error:${error.code.toLowerCase()}`, title: error.message, status: error.status, code: error.code, correlationId: crypto.randomUUID(), ...(error.field ? { errors: [{ field: error.field, code: error.code }] } : {}) }, error.status, { "content-type": "application/problem+json", ...(error.retryAfter ? { "retry-after": String(error.retryAfter) } : {}) });
const body = async (request: Request) => { try { return await request.json(); } catch { throw new ApiError(422, "INVALID_JSON", "Corps JSON invalide."); } };

export function createHandler(service: BookingService, allowedOrigin = "http://localhost:8000") {
  return async function handle(request: Request): Promise<Response> {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "access-control-allow-origin": allowedOrigin, "access-control-allow-methods": "GET,POST,PUT,DELETE,OPTIONS", "access-control-allow-headers": "Authorization,Content-Type,Idempotency-Key,Stripe-Signature" } });
    const url = new URL(request.url), p = url.pathname, method = request.method, idem = request.headers.get("idempotency-key") ?? "";
    try {
      let match;
      if (method === "GET" && (match = p.match(/^\/v1\/properties\/([^/]+)$/))) return json(service.property(match[1]));
      if (method === "GET" && (match = p.match(/^\/v1\/properties\/([^/]+)\/availability$/))) return json(service.availability(match[1], url.searchParams.get("from") ?? "", url.searchParams.get("to") ?? ""));
      if (method === "POST" && p === "/v1/quotes") return json(service.quote(await body(request) as any, idem), 201);
      if (method === "POST" && p === "/v1/holds") return json(service.hold(await body(request) as any, idem), 201);
      if (method === "GET" && (match = p.match(/^\/v1\/holds\/([^/]+)$/))) return json(service.getHold(match[1]));
      if (method === "POST" && (match = p.match(/^\/v1\/holds\/([^/]+)\/checkout-session$/))) return json(await service.checkout(match[1], await body(request) as any, idem), 201);
      if (method === "GET" && p === "/v1/traveler/reservation") return json(service.traveler((request.headers.get("authorization") ?? "").replace(/^Bearer /, "")));
      if (method === "POST" && p === "/v1/webhooks/stripe") { await service.stripeWebhook(await request.text(), request.headers.get("stripe-signature") ?? ""); return new Response(null, { status: 200 }); }
      if (p.startsWith("/v1/admin/")) await service.requireOwner(request);
      if (method === "GET" && p === "/v1/admin/calendar") return json(service.calendar(url.searchParams.get("propertyId") ?? "", url.searchParams.get("from") ?? "", url.searchParams.get("to") ?? ""));
      if (method === "GET" && p === "/v1/admin/reservations") return json(service.ownerReservations(url.searchParams.get("propertyId") ?? "", url.searchParams.get("status") ?? undefined));
      if (method === "GET" && (match = p.match(/^\/v1\/admin\/reservations\/([^/]+)$/))) return json(service.ownerReservation(match[1]));
      if (method === "POST" && p === "/v1/admin/blocks") return json(service.block(await body(request) as any, idem), 201);
      if (method === "DELETE" && (match = p.match(/^\/v1\/admin\/blocks\/([^/]+)$/))) { service.deleteBlock(match[1]); return new Response(null, { status: 204 }); }
      if (method === "GET" && p === "/v1/admin/ical-sources") return json(service.listIcal(url.searchParams.get("propertyId") ?? ""));
      if (method === "PUT" && (match = p.match(/^\/v1\/admin\/ical-sources\/(AIRBNB|BOOKING)$/))) return json(service.configureIcal(match[1] as any, await body(request) as any, idem));
      if (method === "DELETE" && (match = p.match(/^\/v1\/admin\/ical-sources\/(AIRBNB|BOOKING)$/))) { service.disableIcal(match[1]); return new Response(null, { status: 204 }); }
      if (method === "POST" && p === "/v1/admin/sync-runs") return json(await service.sync((await body(request) as any).propertyId, idem), 202);
      if (method === "GET" && (match = p.match(/^\/v1\/admin\/sync-runs\/([^/]+)$/))) return json(service.getSync(match[1]));
      throw new ApiError(404, "ROUTE_NOT_FOUND", "Route introuvable.");
    } catch (error) { return problem(error instanceof ApiError ? error : new ApiError(500, "INTERNAL_ERROR", "Erreur interne.")); }
  };
}
