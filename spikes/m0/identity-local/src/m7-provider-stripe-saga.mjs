import { runCancelBlockCommand } from './m7-provider-command-worker.mjs';
import { startProviderGatedStripeCheckout } from './m7-stripe-gate.mjs';

/** Test/staging-only orchestration boundary. It never enables live Stripe. */
export async function startProviderStripeSaga({ stripeBookingService, flowId, holdId, channelCommand, reconciliation } = {}) {
  return startProviderGatedStripeCheckout({ stripeBookingService, flowId, holdId, channelCommand, reconciliation });
}

export async function abortProviderStripeSaga({ commandService, cancelCommand, provider, reconcileReleased } = {}) {
  const result = await runCancelBlockCommand({ commandService, command: cancelCommand, provider, reconcileReleased });
  return result.state === 'cancelled'
    ? { state: 'provider_released', command: result.command, recoveredAfterCancelFailure: result.recoveredAfterCancelFailure }
    : { state: result.state, reason: result.reason ?? 'provider_release_not_confirmed' };
}
