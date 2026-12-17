import type { Property, Quote, Hold, Guest, Reservation, Store, UUID, DateRange } from "./types.ts";

export class MemoryStore implements Store {
  properties = new Map<UUID, Property>();
  propertyBySlug = new Map<string, UUID>();
  rates = new Map<UUID, { nightly: number; fee: number; minimumStay: number }>();
  quotes = new Map<UUID, Quote>();
  holds = new Map<UUID, Hold & { guest: Guest; checkoutId?: string }>();
  reservations = new Map<UUID, Reservation>();
  allocations = new Map<string, { propertyId: UUID; night: string; kind: string; ownerId: UUID; expiresAt?: string }>();
  blocks = new Map<UUID, DateRange & { propertyId: UUID; reason?: string; createdAt: string }>();
  travelerTokens = new Map<string, { reservationId: UUID; expiresAt: string; revoked: boolean }>();
  webhookEvents = new Set<string>();
  emailOutbox = new Map<UUID, { reservationId: UUID; email: string; token: string; status: "PENDING" | "SENT"; attempts: number; lastError: string | null }>();
  paymentReconciliations = new Map<string, { eventId: string; holdId: UUID; state: "MANUAL_REVIEW"; reason: string; createdAt: string }>();
  idempotency = new Map<string, { fingerprint: string; value: unknown }>();
  icalSources = new Map<string, { propertyId: UUID; provider: "AIRBNB" | "BOOKING"; encryptedUrl: string; sourceHint: string; enabled: boolean; configuredAt: string; lastSuccessAt: string | null; lastErrorCode: string | null; importedEventCount: number }>();
  syncRuns = new Map<UUID, { id: UUID; propertyId: UUID; state: string; requestedAt: string; completedAt: string | null; sources: unknown[] }>();
  syncLastRequestedAt = new Map<UUID, string>();

  atomicAllocate(propertyId: UUID, nights: string[], allocation: { kind: string; ownerId: UUID; expiresAt?: string }, now: Date): boolean {
    for (const night of nights) {
      const key = `${propertyId}:${night}`;
      const current = this.allocations.get(key);
      if (current?.expiresAt && new Date(current.expiresAt) <= now) this.allocations.delete(key);
      else if (current) return false;
    }
    for (const night of nights) this.allocations.set(`${propertyId}:${night}`, { propertyId, night, ...allocation });
    return true;
  }

  atomicPromotePaidHold(propertyId: UUID, nights: string[], holdId: UUID, reservationId: UUID, now: Date): boolean {
    for (const night of nights) {
      const key = `${propertyId}:${night}`, current = this.allocations.get(key);
      if (current?.expiresAt && new Date(current.expiresAt) <= now) this.allocations.delete(key);
      else if (current && current.ownerId !== holdId) return false;
    }
    for (const night of nights) this.allocations.set(`${propertyId}:${night}`, { propertyId, night, kind: "RESERVATION", ownerId: reservationId });
    return true;
  }
}

export function seedPreview(store: MemoryStore): Property {
  const property: Property = {
    id: "10000000-0000-4000-8000-000000000001", slug: "chez-nours", name: "Chez Nours",
    locale: "fr-FR", timezone: "Europe/Paris", currency: "EUR", bookingConfigured: false,
    content: { configured: false, message: "Contenu commercial à fournir avant publication." }
  };
  store.properties.set(property.id, property);
  store.propertyBySlug.set(property.slug, property.id);
  return property;
}
