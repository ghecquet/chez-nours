export type UUID = string;
export type Money = { amount: number; currency: string };
export type DateRange = { checkIn: string; checkOut: string };
export type Guest = { firstName: string; lastName: string; email: string; phone?: string };
export type PaymentStatus = "NOT_STARTED" | "CREATED" | "PROCESSING" | "SUCCEEDED" | "FAILED" | "EXPIRED";
export type HoldStatus = "ACTIVE" | "CONSUMED" | "EXPIRED" | "RELEASED";

export type Property = {
  id: UUID; slug: string; name: string; locale: "fr-FR";
  timezone: string; currency: string; bookingConfigured: boolean;
  content: Record<string, unknown>;
};

export type Quote = {
  id: UUID; propertyId: UUID; stay: DateRange; guests: number;
  lineItems: Array<{ code: string; label: string; amount: Money }>;
  total: Money; expiresAt: string;
};

export type Hold = {
  id: UUID; status: HoldStatus; paymentStatus: PaymentStatus;
  reservationId: UUID | null; quote: Quote; expiresAt: string;
};

export type Reservation = {
  id: UUID; property: { name: string; slug: string }; stay: DateRange;
  status: "PENDING_PAYMENT" | "CONFIRMED" | "EXPIRED" | "REFUND_PENDING" | "CANCELLED";
  total: Money; guest?: Guest; origin: "DIRECT" | "AIRBNB_ICAL" | "BOOKING_ICAL" | "MANUAL";
  externalReference: string | null; createdAt: string; updatedAt: string;
};

export interface Clock { now(): Date }
export interface Ids { next(): UUID }
export interface PaymentGateway {
  createCheckout(input: { holdId: UUID; amount: Money; successUrl: string; cancelUrl: string; expiresAt: string }): Promise<{ id: string; url: string }>;
  verifyWebhook(rawBody: string, signature: string): Promise<{ id: string; type: string; holdId?: UUID }>;
}
export interface Mailer { sendReservationLink(input: { email: string; reservationId: UUID; token: string }): Promise<void> }
export interface CalendarImporter { run(propertyId: UUID): Promise<void> }
export interface OwnerAuthenticator { authenticate(request: Request): Promise<boolean> }

export interface Store {
  properties: Map<UUID, Property>;
  propertyBySlug: Map<string, UUID>;
  rates: Map<UUID, { nightly: number; fee: number; minimumStay: number }>;
  quotes: Map<UUID, Quote>;
  holds: Map<UUID, Hold & { guest: Guest; checkoutId?: string }>;
  reservations: Map<UUID, Reservation>;
  allocations: Map<string, { propertyId: UUID; night: string; kind: string; ownerId: UUID; expiresAt?: string }>;
  blocks: Map<UUID, DateRange & { propertyId: UUID; reason?: string; createdAt: string }>;
  travelerTokens: Map<string, { reservationId: UUID; expiresAt: string; revoked: boolean }>;
  webhookEvents: Set<string>;
  emailOutbox: Map<UUID, { reservationId: UUID; email: string; token: string; status: "PENDING" | "SENT"; attempts: number; lastError: string | null }>;
  paymentReconciliations: Map<string, { eventId: string; holdId: UUID; state: "MANUAL_REVIEW"; reason: string; createdAt: string }>;
  idempotency: Map<string, { fingerprint: string; value: unknown }>;
  icalSources: Map<string, { propertyId: UUID; provider: "AIRBNB" | "BOOKING"; encryptedUrl: string; sourceHint: string; enabled: boolean; configuredAt: string; lastSuccessAt: string | null; lastErrorCode: string | null; importedEventCount: number }>;
  syncRuns: Map<UUID, { id: UUID; propertyId: UUID; state: string; requestedAt: string; completedAt: string | null; sources: unknown[] }>;
  syncLastRequestedAt: Map<UUID, string>;
  atomicAllocate(propertyId: UUID, nights: string[], allocation: { kind: string; ownerId: UUID; expiresAt?: string }, now: Date): boolean;
  atomicPromotePaidHold(propertyId: UUID, nights: string[], holdId: UUID, reservationId: UUID, now: Date): boolean;
}
