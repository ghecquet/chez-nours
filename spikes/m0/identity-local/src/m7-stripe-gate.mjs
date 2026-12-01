/**
 * Join point between the provider block saga and the existing Stripe test
 * booking service. It never changes provider or payment state itself.
 */
export async function startProviderGatedStripeCheckout({ stripeBookingService, flowId, holdId, channelCommand, reconciliation } = {}) {
  if (!stripeBookingService || typeof stripeBookingService.startCheckout !== 'function') {
    return Object.freeze({ state: 'manual_review', reason: 'stripe_service_unavailable' });
  }
  if (typeof flowId !== 'string' || typeof holdId !== 'string' || !channelCommand || channelCommand.holdId !== holdId) {
    return Object.freeze({ state: 'manual_review', reason: 'provider_command_hold_mismatch' });
  }
  if (channelCommand.state !== 'OBSERVED' || !channelCommand.providerBookingId) {
    return Object.freeze({ state: 'closed', reason: 'provider_block_not_observed' });
  }
  if (reconciliation?.state !== 'reconciled' || reconciliation.phase !== 'occupied') {
    return Object.freeze({ state: 'closed', reason: 'provider_occupancy_not_reconciled' });
  }
  try {
    const result = await stripeBookingService.startCheckout(flowId, holdId);
    return Object.freeze({ state: 'checkout_created', result });
  } catch (error) {
    return Object.freeze({ state: 'manual_review', reason: 'stripe_checkout_creation_failed', errorCode: error?.code ?? 'unknown' });
  }
}
