import type { CalendarImporter, Clock, Guest, Hold, Ids, Mailer, OwnerAuthenticator, PaymentGateway, Quote, Reservation, Store, UUID } from "./types.ts";

export class ApiError extends Error {
  status: number; code: string; field?: string; retryAfter?: number;
  constructor(status: number, code: string, message: string, field?: string, retryAfter?: number) { super(message); this.status = status; this.code = code; this.field = field; this.retryAfter = retryAfter; }
}

const DAY = 86_400_000;
const fingerprint = (value: unknown) => JSON.stringify(value);
const isoDate = (date: Date) => date.toISOString().slice(0, 10);
function strictDate(value: string, field: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new ApiError(422, "INVALID_DATE", "Date calendaire invalide.", field);
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day || isoDate(parsed) !== value) throw new ApiError(422, "INVALID_DATE", "Date calendaire inexistante.", field);
  return parsed;
}
export function nights(checkIn: string, checkOut: string): string[] {
  const start = strictDate(checkIn, "checkIn"), end = strictDate(checkOut, "checkOut");
  if (!(start < end)) throw new ApiError(422, "INVALID_STAY", "La date de départ doit suivre l'arrivée.", "checkOut");
  const result: string[] = [];
  for (let cursor = start; cursor < end; cursor = new Date(cursor.getTime() + DAY)) result.push(isoDate(cursor));
  return result;
}

export class BookingService {
  store: Store; clock: Clock; ids: Ids; payments: PaymentGateway; mailer: Mailer; importer: CalendarImporter; auth: OwnerAuthenticator;
  constructor(deps: { store: Store; clock: Clock; ids: Ids; payments: PaymentGateway; mailer: Mailer; importer: CalendarImporter; auth: OwnerAuthenticator }) { Object.assign(this, deps); this.store = deps.store; this.clock = deps.clock; this.ids = deps.ids; this.payments = deps.payments; this.mailer = deps.mailer; this.importer = deps.importer; this.auth = deps.auth; }
  now() { return this.clock.now(); }
  purgeExpiredAllocations(propertyId?: UUID) {
    const now = this.now();
    for (const [key, allocation] of this.store.allocations) {
      if (propertyId && allocation.propertyId !== propertyId) continue;
      if (allocation.expiresAt && new Date(allocation.expiresAt) <= now) {
        this.store.allocations.delete(key);
        const hold = this.store.holds.get(allocation.ownerId);
        if (hold?.status === "ACTIVE") { hold.status = "EXPIRED"; hold.paymentStatus = "EXPIRED"; }
      }
    }
  }
  property(slug: string) { const id = this.store.propertyBySlug.get(slug); const p = id && this.store.properties.get(id); if (!p) throw new ApiError(404, "PROPERTY_NOT_FOUND", "Logement introuvable."); return p; }
  availability(slug: string, from: string, to: string) {
    const p = this.property(slug), dates = nights(from, to), rate = this.store.rates.get(p.id);
    this.purgeExpiredAllocations(p.id);
    return { propertyId: p.id, from, to, nights: dates.map(date => ({ date, available: !this.store.allocations.has(`${p.id}:${date}`), ...(rate ? { minimumStay: rate.minimumStay } : {}) })), generatedAt: this.now().toISOString() };
  }
  idempotent<T>(key: string, body: unknown, work: () => T): T {
    if (!key || key.length < 16) throw new ApiError(422, "IDEMPOTENCY_KEY_REQUIRED", "Clé d'idempotence invalide.", "Idempotency-Key");
    const fp = fingerprint(body), prior = this.store.idempotency.get(key);
    if (prior) { if (prior.fingerprint !== fp) throw new ApiError(409, "IDEMPOTENCY_CONFLICT", "La clé a déjà servi avec une autre requête."); return prior.value as T; }
    const value = work(); this.store.idempotency.set(key, { fingerprint: fp, value }); return value;
  }
  quote(body: { propertyId: UUID; checkIn: string; checkOut: string; guests: number }, key: string): Quote {
    return this.idempotent(key, body, () => {
      const property = this.store.properties.get(body.propertyId); if (!property) throw new ApiError(422, "PROPERTY_NOT_FOUND", "Logement introuvable.", "propertyId");
      const rate = this.store.rates.get(body.propertyId);
      if (!property.bookingConfigured || !rate) throw new ApiError(409, "PROPERTY_BOOKING_NOT_CONFIGURED", "La réservation directe n'est pas encore configurée pour ce logement.");
      const stayNights = nights(body.checkIn, body.checkOut); if (stayNights.length < rate.minimumStay) throw new ApiError(422, "MINIMUM_STAY", "Durée minimale non respectée.");
      this.purgeExpiredAllocations(property.id);
      if (!Number.isInteger(body.guests) || body.guests < 1) throw new ApiError(422, "INVALID_GUESTS", "Nombre de voyageurs invalide.", "guests");
      if (stayNights.some(n => this.store.allocations.has(`${property.id}:${n}`))) throw new ApiError(409, "DATES_UNAVAILABLE", "Ces dates ne sont plus disponibles.");
      const lineItems = [{ code: "NIGHTS", label: "Hébergement", amount: { amount: rate.nightly * stayNights.length, currency: property.currency } }];
      if (rate.fee) lineItems.push({ code: "FEE", label: "Frais", amount: { amount: rate.fee, currency: property.currency } });
      const q: Quote = { id: this.ids.next(), propertyId: property.id, stay: { checkIn: body.checkIn, checkOut: body.checkOut }, guests: body.guests, lineItems, total: { amount: lineItems.reduce((sum, x) => sum + x.amount.amount, 0), currency: property.currency }, expiresAt: new Date(this.now().getTime() + 15 * 60_000).toISOString() };
      this.store.quotes.set(q.id, q); return q;
    });
  }
  hold(body: { quoteId: UUID; guest: Guest }, key: string): Hold {
    return this.idempotent(key, body, () => {
      const quote = this.store.quotes.get(body.quoteId); if (!quote || new Date(quote.expiresAt) <= this.now()) throw new ApiError(409, "QUOTE_EXPIRED", "Le devis a expiré.");
      const property = this.store.properties.get(quote.propertyId);
      if (!property?.bookingConfigured || !this.store.rates.has(quote.propertyId)) throw new ApiError(409, "PROPERTY_BOOKING_NOT_CONFIGURED", "La réservation directe n'est pas encore configurée pour ce logement.");
      if (!body.guest?.firstName || !body.guest?.lastName || !body.guest?.email?.includes("@")) throw new ApiError(422, "INVALID_GUEST", "Coordonnées voyageur invalides.", "guest");
      const id = this.ids.next(), expiresAt = new Date(this.now().getTime() + 30 * 60_000).toISOString();
      if (!this.store.atomicAllocate(quote.propertyId, nights(quote.stay.checkIn, quote.stay.checkOut), { kind: "HOLD", ownerId: id, expiresAt }, this.now())) throw new ApiError(409, "DATES_UNAVAILABLE", "Ces dates ne sont plus disponibles.");
      const hold = { id, status: "ACTIVE" as const, paymentStatus: "NOT_STARTED" as const, reservationId: null, quote, expiresAt, guest: body.guest };
      this.store.holds.set(id, hold); return hold;
    });
  }
  getHold(id: UUID): Hold { const hold = this.store.holds.get(id); if (!hold) throw new ApiError(404, "HOLD_NOT_FOUND", "Verrou introuvable."); if (hold.status === "ACTIVE" && new Date(hold.expiresAt) <= this.now()) { hold.status = "EXPIRED"; hold.paymentStatus = "EXPIRED"; } return hold; }
  async checkout(id: UUID, body: { successUrl: string; cancelUrl: string }, key: string) {
    const previous = this.store.idempotency.get(key); if (previous) { if (previous.fingerprint !== fingerprint({ id, ...body })) throw new ApiError(409, "IDEMPOTENCY_CONFLICT", "Clé incompatible."); return previous.value; }
    const hold = this.getHold(id); if (hold.status !== "ACTIVE") throw new ApiError(409, "HOLD_NOT_ACTIVE", "Le verrou n'est plus actif.");
    if (!body.successUrl?.startsWith("https://") && !body.successUrl?.startsWith("http://localhost")) throw new ApiError(422, "INVALID_RETURN_URL", "URL de retour invalide.");
    const session = await this.payments.createCheckout({ holdId: id, amount: hold.quote.total, successUrl: body.successUrl, cancelUrl: body.cancelUrl, expiresAt: hold.expiresAt });
    const mutable = this.store.holds.get(id)!; mutable.paymentStatus = "CREATED"; mutable.checkoutId = session.id;
    const result = { id: session.id, checkoutUrl: session.url, expiresAt: hold.expiresAt };
    this.store.idempotency.set(key, { fingerprint: fingerprint({ id, ...body }), value: result }); return result;
  }
  async deliverReservationEmail(reservationId: UUID) {
    const item = this.store.emailOutbox.get(reservationId); if (!item || item.status === "SENT") return;
    item.attempts++;
    try { await this.mailer.sendReservationLink({ email: item.email, reservationId, token: item.token }); item.status = "SENT"; item.lastError = null; }
    catch (error) { item.lastError = error instanceof Error ? error.message : "MAIL_DELIVERY_FAILED"; }
  }
  async retryPendingEmails() { for (const [reservationId, item] of this.store.emailOutbox) if (item.status === "PENDING") await this.deliverReservationEmail(reservationId); }
  async stripeWebhook(raw: string, signature: string) {
    let event; try { event = await this.payments.verifyWebhook(raw, signature); } catch { throw new ApiError(400, "INVALID_STRIPE_SIGNATURE", "Signature Stripe invalide."); }
    if (this.store.webhookEvents.has(event.id)) { if (event.holdId) { const replayHold = this.store.holds.get(event.holdId); if (replayHold?.reservationId) await this.deliverReservationEmail(replayHold.reservationId); } return; }
    if (!event.holdId) { this.store.webhookEvents.add(event.id); return; }
    const hold = this.store.holds.get(event.holdId); if (!hold) { this.store.paymentReconciliations.set(event.id, { eventId: event.id, holdId: event.holdId, state: "MANUAL_REVIEW", reason: "HOLD_NOT_FOUND", createdAt: this.now().toISOString() }); this.store.webhookEvents.add(event.id); return; }
    if (event.type === "checkout.session.async_payment_failed" || event.type === "checkout.session.expired") {
      if (hold.status === "ACTIVE") hold.paymentStatus = event.type.endsWith("failed") ? "FAILED" : "EXPIRED";
      this.store.webhookEvents.add(event.id); return;
    }
    if (event.type !== "checkout.session.completed") { this.store.webhookEvents.add(event.id); return; }
    if (hold.status === "CONSUMED") { this.store.webhookEvents.add(event.id); if (hold.reservationId) await this.deliverReservationEmail(hold.reservationId); return; }
    const property = this.store.properties.get(hold.quote.propertyId)!; const id = this.ids.next(); const now = this.now().toISOString();
    const stayNights = nights(hold.quote.stay.checkIn, hold.quote.stay.checkOut);
    if (!this.store.atomicPromotePaidHold(property.id, stayNights, hold.id, id, this.now())) {
      hold.status = "EXPIRED"; hold.paymentStatus = "PROCESSING";
      this.store.paymentReconciliations.set(event.id, { eventId: event.id, holdId: hold.id, state: "MANUAL_REVIEW", reason: "PAID_DATES_REALLOCATED", createdAt: now });
      this.store.webhookEvents.add(event.id); return;
    }
    const reservation: Reservation = { id, property: { name: property.name, slug: property.slug }, stay: hold.quote.stay, status: "CONFIRMED", total: hold.quote.total, guest: this.store.holds.get(hold.id)!.guest, origin: "DIRECT", externalReference: this.store.holds.get(hold.id)!.checkoutId ?? null, createdAt: now, updatedAt: now };
    this.store.reservations.set(id, reservation); const mutable = this.store.holds.get(hold.id)!; mutable.status = "CONSUMED"; mutable.paymentStatus = "SUCCEEDED"; mutable.reservationId = id;
    const token = crypto.randomUUID() + crypto.randomUUID(); this.store.travelerTokens.set(token, { reservationId: id, expiresAt: new Date(this.now().getTime() + 90 * DAY).toISOString(), revoked: false });
    this.store.emailOutbox.set(id, { reservationId: id, email: reservation.guest!.email, token, status: "PENDING", attempts: 0, lastError: null });
    this.store.webhookEvents.add(event.id); await this.deliverReservationEmail(id);
  }
  traveler(token: string) { const access = this.store.travelerTokens.get(token); if (!access || access.revoked || new Date(access.expiresAt) <= this.now()) throw new ApiError(401, "INVALID_TRAVELER_TOKEN", "Lien invalide ou expiré."); const r = this.store.reservations.get(access.reservationId); if (!r) throw new ApiError(404, "RESERVATION_NOT_FOUND", "Réservation introuvable."); const { origin, externalReference, createdAt, updatedAt, ...publicReservation } = r; return publicReservation; }
  requireOwner = async (request: Request) => { if (!await this.auth.authenticate(request)) throw new ApiError(401, "UNAUTHORIZED", "Authentification propriétaire requise."); };
  ownerReservations(propertyId: UUID, status?: string) { return { items: [...this.store.reservations.values()].filter(r => (!status || r.status === status) && [...this.store.properties.values()].some(p => p.id === propertyId && p.slug === r.property.slug)) }; }
  ownerReservation(id: UUID) { const r = this.store.reservations.get(id); if (!r) throw new ApiError(404, "RESERVATION_NOT_FOUND", "Réservation introuvable."); return r; }
  calendar(propertyId: UUID, from: string, to: string) {
    nights(from, to); const items: any[] = [];
    for (const h of this.store.holds.values()) if (h.quote.propertyId === propertyId) items.push({ id: h.id, propertyId, kind: "HOLD", range: h.quote.stay, label: "Paiement en cours", status: h.status });
    for (const r of this.store.reservations.values()) if ([...this.store.properties.values()].some(p => p.id === propertyId && p.slug === r.property.slug)) items.push({ id: r.id, propertyId, kind: "RESERVATION", range: r.stay, label: "Réservation", origin: r.origin, status: r.status });
    for (const b of this.store.blocks.values()) if (b.propertyId === propertyId) items.push({ id: b.id, propertyId, kind: "MANUAL_BLOCK", range: { checkIn: b.checkIn, checkOut: b.checkOut }, label: b.reason || "Blocage manuel", origin: "MANUAL" });
    return { items, syncFreshness: ["AIRBNB", "BOOKING"].map(provider => { const s = this.store.icalSources.get(`${propertyId}:${provider}`); return { provider, state: s?.enabled ? "IDLE" : "FAILED", lastSuccessAt: s?.lastSuccessAt ?? null, lastErrorCode: s?.lastErrorCode ?? (s ? null : "NOT_CONFIGURED") }; }) };
  }
  block(body: { propertyId: UUID; checkIn: string; checkOut: string; reason?: string }, key: string) { return this.idempotent(key, body, () => { const id = this.ids.next(), dates = nights(body.checkIn, body.checkOut); if (!this.store.atomicAllocate(body.propertyId, dates, { kind: "MANUAL_BLOCK", ownerId: id }, this.now())) throw new ApiError(409, "DATES_UNAVAILABLE", "Conflit de calendrier."); const block = { id, ...body, createdAt: this.now().toISOString() }; this.store.blocks.set(id, block); return block; }); }
  deleteBlock(id: UUID) { if (!this.store.blocks.delete(id)) throw new ApiError(404, "BLOCK_NOT_FOUND", "Blocage introuvable."); for (const [key, a] of this.store.allocations) if (a.ownerId === id) this.store.allocations.delete(key); }
  listIcal(propertyId: UUID) { return { items: ["AIRBNB", "BOOKING"].map(provider => { const s = this.store.icalSources.get(`${propertyId}:${provider}`); return s ? this.publicIcal(s) : { propertyId, provider, configured: false, enabled: false, sourceHint: null, configuredAt: null, lastSuccessAt: null, lastErrorCode: null, importedEventCount: 0 }; }) }; }
  publicIcal(s: any) { const { encryptedUrl, ...safe } = s; return { ...safe, configured: true }; }
  configureIcal(provider: "AIRBNB" | "BOOKING", body: { propertyId: UUID; url: string }, key: string) { return this.idempotent(key, { provider, ...body }, () => { let parsed; try { parsed = new URL(body.url); } catch { throw new ApiError(422, "INVALID_ICAL_URL", "URL iCal invalide."); } if (parsed.protocol !== "https:") throw new ApiError(422, "INVALID_ICAL_URL", "HTTPS est obligatoire."); const source = { propertyId: body.propertyId, provider, encryptedUrl: `sealed:${body.url}`, sourceHint: parsed.hostname, enabled: true, configuredAt: this.now().toISOString(), lastSuccessAt: null, lastErrorCode: null, importedEventCount: 0 }; this.store.icalSources.set(`${body.propertyId}:${provider}`, source); return this.publicIcal(source); }); }
  disableIcal(provider: string) { const entry = [...this.store.icalSources.entries()].find(([,v]) => v.provider === provider && v.enabled); if (!entry) throw new ApiError(404, "ICAL_SOURCE_NOT_FOUND", "Source iCal introuvable."); entry[1].enabled = false; entry[1].encryptedUrl = ""; }
  async sync(propertyId: UUID, key: string) { return this.idempotent(key, { propertyId }, () => { const now = this.now(), last = this.store.syncLastRequestedAt.get(propertyId); if (last) { const remaining = 60 - Math.floor((now.getTime() - new Date(last).getTime()) / 1000); if (remaining > 0) throw new ApiError(429, "SYNC_RATE_LIMITED", "Synchronisation demandée trop récemment.", undefined, remaining); } const id = this.ids.next(), requestedAt = now.toISOString(); const sources = this.listIcal(propertyId).items.map((s:any) => ({ provider: s.provider, state: s.enabled ? "RUNNING" : "FAILED", lastSuccessAt: s.lastSuccessAt, lastErrorCode: s.enabled ? null : "NOT_CONFIGURED" })); const run = { id, propertyId, state: sources.some((s:any) => s.state === "RUNNING") ? "RUNNING" : "FAILED", requestedAt, completedAt: null, sources }; this.store.syncRuns.set(id, run); this.store.syncLastRequestedAt.set(propertyId, requestedAt); void this.importer.run(propertyId); return run; }); }
  getSync(id: UUID) { const run = this.store.syncRuns.get(id); if (!run) throw new ApiError(404, "SYNC_NOT_FOUND", "Synchronisation introuvable."); return run; }
}
