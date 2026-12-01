import { establishProviderBlock } from '../../channel-beds24/src/provider-booking-saga.mjs';

/** Runs one persisted CREATE_BLOCK command. It never retries an ambiguous create. */
export async function runCreateBlockCommand({ commandService, command, provider, reconcileOccupied, now } = {}) {
  if (!commandService || !command || command.operation !== 'CREATE_BLOCK') return { state: 'manual_review', reason: 'invalid_command' };
  if (['OBSERVED', 'CANCEL_PENDING', 'CANCELLED'].includes(command.state)) return { state: 'already_complete', commandId: command.commandId };
  if (command.state === 'MANUAL_REVIEW') return { state: 'manual_review', reason: command.lastError ?? 'manual_review_required', commandId: command.commandId };
  if (command.state !== 'PLANNED') return { state: 'manual_review', reason: 'command_not_ready', commandId: command.commandId };
  commandService.begin(command.commandId);
  const result = await establishProviderBlock({
    command: {
      commandId: command.providerReference,
      arrival: command.arrival,
      departure: command.departure,
      roomId: command.roomId,
    },
    provider,
    now,
  });
  if (result.state !== 'confirmed') {
    commandService.manualReview(command.commandId, result.reason ?? 'provider_block_unconfirmed');
    return { ...result, localCommandId: command.commandId };
  }
  if (typeof reconcileOccupied === 'function') {
    const gate = await reconcileOccupied({ command, providerBookingId: result.bookingId });
    if (gate?.state !== 'reconciled') {
      commandService.manualReview(command.commandId, gate?.reason ?? 'provider_occupancy_not_reconciled');
      return { state: 'manual_review', reason: gate?.reason ?? 'provider_occupancy_not_reconciled', localCommandId: command.commandId };
    }
  }
  commandService.providerAcknowledged(command.commandId, result.bookingId);
  const observed = commandService.providerObserved(command.commandId, result.bookingId);
  return { ...result, localCommandId: command.commandId, command: observed };
}

/** Runs one persisted CANCEL_BLOCK command and reconciles cancellation by ID. */
export async function runCancelBlockCommand({ commandService, command, provider, reconcileReleased, now } = {}) {
  if (!commandService || !command || command.operation !== 'CANCEL_BLOCK' || !command.providerBookingId
    || !provider || typeof provider.cancelBooking !== 'function' || typeof provider.findBookingById !== 'function') {
    return { state: 'manual_review', reason: 'invalid_cancel_command' };
  }
  if (command.state === 'CANCELLED') return { state: 'already_complete', commandId: command.commandId };
  if (command.state === 'MANUAL_REVIEW') return { state: 'manual_review', reason: command.lastError ?? 'manual_review_required', commandId: command.commandId };
  if (command.state !== 'PLANNED') return { state: 'manual_review', reason: 'cancel_command_not_ready', commandId: command.commandId };
  commandService.begin(command.commandId);
  let cancelError = null;
  try { await provider.cancelBooking({ bookingId: command.providerBookingId, commandId: command.providerReference }); } catch (error) { cancelError = error; }
  let observed;
  try { observed = await provider.findBookingById(command.providerBookingId); } catch {
    commandService.manualReview(command.commandId, 'provider_cancel_readback_failed');
    return { state: 'manual_review', reason: 'provider_cancel_readback_failed', commandId: command.commandId };
  }
  if (!observed || observed.state !== 'found' || String(observed.bookingId) !== String(command.providerBookingId)
    || observed.status !== 'cancelled') {
    commandService.manualReview(command.commandId, cancelError ? 'provider_cancel_failed_unresolved' : 'provider_cancel_not_observed');
    return { state: 'manual_review', reason: cancelError ? 'provider_cancel_failed_unresolved' : 'provider_cancel_not_observed', commandId: command.commandId };
  }
  if (typeof reconcileReleased === 'function') {
    const gate = await reconcileReleased({ command, providerBookingId: command.providerBookingId });
    if (gate?.state !== 'reconciled') {
      commandService.manualReview(command.commandId, gate?.reason ?? 'provider_release_not_reconciled');
      return { state: 'manual_review', reason: gate?.reason ?? 'provider_release_not_reconciled', commandId: command.commandId };
    }
  }
  commandService.providerAcknowledged(command.commandId, command.providerBookingId);
  commandService.providerObserved(command.commandId, command.providerBookingId);
  commandService.beginCancellation(command.commandId);
  const cancelled = commandService.providerCancelled(command.commandId);
  return { state: 'cancelled', recoveredAfterCancelFailure: Boolean(cancelError), command: cancelled };
}
