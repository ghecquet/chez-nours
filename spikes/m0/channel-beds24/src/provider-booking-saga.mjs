/**
 * Provider booking saga boundary. It deliberately contains no database or
 * provider-specific payload logic; callers inject Beds24 write/read functions.
 * A provider acknowledgement is not treated as a confirmed block until a
 * read-back proves the exact command reference and stay.
 */
export async function establishProviderBlock({ command, provider, now = () => new Date().toISOString() } = {}) {
  if (!command || typeof command !== 'object' || typeof command.commandId !== 'string' || !command.commandId.trim()) {
    return Object.freeze({ state: 'manual_review', reason: 'invalid_command' });
  }
  if (!provider || typeof provider.createBooking !== 'function' || typeof provider.findBookingByReference !== 'function') {
    return Object.freeze({ state: 'manual_review', reason: 'provider_adapter_incomplete', commandId: command.commandId });
  }
  let created;
  let createError = null;
  try {
    created = await provider.createBooking(command);
  } catch (error) {
    createError = error;
  }
  if (createError || !created || typeof created !== 'object') {
    // A lost response may still have committed. Always reconcile by the
    // immutable reference before classifying the command as ambiguous.
    let recovered;
    try { recovered = await provider.findBookingByReference(command.commandId); } catch {
      return Object.freeze({ state: 'ambiguous', reason: 'provider_create_failed', commandId: command.commandId, observedAt: now() });
    }
    if (!recovered || recovered.state !== 'found' || recovered.commandId !== command.commandId
      || recovered.arrival !== command.arrival || recovered.departure !== command.departure
      || recovered.roomId !== command.roomId || recovered.status === 'cancelled') {
      return Object.freeze({ state: 'ambiguous', reason: 'provider_create_failed_unresolved', commandId: command.commandId, observedAt: now() });
    }
    return Object.freeze({ state: 'confirmed', commandId: command.commandId, bookingId: String(recovered.bookingId), recoveredAfterCreateFailure: true, observedAt: now() });
  }
  if (!created || typeof created !== 'object') {
    return Object.freeze({ state: 'ambiguous', reason: 'provider_ack_invalid', commandId: command.commandId, observedAt: now() });
  }
  let readBack;
  try {
    readBack = await provider.findBookingByReference(command.commandId);
  } catch {
    return Object.freeze({ state: 'ambiguous', reason: 'provider_readback_failed', commandId: command.commandId, observedAt: now() });
  }
  if (!readBack || readBack.state !== 'found' || readBack.commandId !== command.commandId
    || readBack.arrival !== command.arrival || readBack.departure !== command.departure
    || readBack.roomId !== command.roomId || readBack.status === 'cancelled') {
    return Object.freeze({ state: 'manual_review', reason: 'provider_readback_mismatch', commandId: command.commandId, observedAt: now() });
  }
  return Object.freeze({ state: 'confirmed', commandId: command.commandId, bookingId: String(readBack.bookingId), observedAt: now() });
}

export async function releaseProviderBlock({ bookingId, commandId, provider, now = () => new Date().toISOString() } = {}) {
  if (!/^\d{1,16}$/.test(String(bookingId ?? '')) || typeof commandId !== 'string' || !commandId.trim()
    || !provider || typeof provider.cancelBooking !== 'function') {
    return Object.freeze({ state: 'manual_review', reason: 'invalid_release_command' });
  }
  try {
    await provider.cancelBooking({ bookingId: String(bookingId), commandId });
    return Object.freeze({ state: 'released', bookingId: String(bookingId), commandId, observedAt: now() });
  } catch {
    return Object.freeze({ state: 'ambiguous', reason: 'provider_cancel_failed', bookingId: String(bookingId), commandId, observedAt: now() });
  }
}
