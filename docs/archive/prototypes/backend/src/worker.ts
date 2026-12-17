import { BearerOwnerAuth, FakeMailer, NoopCalendarImporter, RandomIds, StripePayments, SystemClock } from "./adapters.ts";
import { MemoryStore, seedPreview } from "./memory-store.ts";
import { createHandler } from "./router.ts";
import { BookingService } from "./service.ts";

type Env = { ALLOWED_ORIGIN: string; STRIPE_SECRET_KEY?: string; STRIPE_WEBHOOK_SECRET?: string };
let handler: ((request: Request) => Promise<Response>) | undefined;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    // Preview bootstrap. Production must replace MemoryStore with the D1 adapter
    // backed by migrations/0001_init.sql before accepting real reservations.
    if (!handler) {
      const store = new MemoryStore(); seedPreview(store);
      const service = new BookingService({ store, clock: new SystemClock(), ids: new RandomIds(), payments: new StripePayments(env.STRIPE_SECRET_KEY ?? "", env.STRIPE_WEBHOOK_SECRET ?? ""), mailer: new FakeMailer(), importer: new NoopCalendarImporter(), auth: new BearerOwnerAuth() });
      handler = createHandler(service, env.ALLOWED_ORIGIN);
    }
    const response = await handler(request), headers = new Headers(response.headers); headers.set("access-control-allow-origin", env.ALLOWED_ORIGIN); headers.set("vary", "Origin");
    return new Response(response.body, { status: response.status, headers });
  }
};
