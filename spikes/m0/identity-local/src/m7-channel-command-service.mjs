import { randomUUID } from 'node:crypto';
import { transaction } from './database.mjs';
import { createChannelCommand, getChannelCommand, transitionChannelCommand } from './m7-channel-command-store.mjs';

export class ChannelCommandService {
  constructor({ db, propertyId, roomId, now = () => new Date().toISOString() } = {}) {
    if (!db?.prepare) throw new TypeError('db is required');
    if (typeof propertyId !== 'string' || !propertyId.trim() || typeof roomId !== 'string' || !roomId.trim()) throw new TypeError('property and room are required');
    this.db = db;
    this.propertyId = propertyId;
    this.roomId = roomId;
    this.now = now;
  }

  planCreateBlock({ holdId, arrival, departure, commandId = randomUUID() } = {}) {
    return transaction(this.db, () => createChannelCommand({
      db: this.db, commandId, holdId, propertyId: this.propertyId, roomId: this.roomId,
      arrival, departure, providerReference: `chez-nours:${commandId}`, now: this.now(),
    }));
  }

  begin(commandId) { return transitionChannelCommand(this.db, commandId, 'SENDING', { now: this.now() }); }
  providerAcknowledged(commandId, providerBookingId) { return transitionChannelCommand(this.db, commandId, 'ACKNOWLEDGED', { providerBookingId, now: this.now() }); }
  providerObserved(commandId, providerBookingId) { return transitionChannelCommand(this.db, commandId, 'OBSERVED', { providerBookingId, observedAt: this.now(), now: this.now() }); }
  beginCancellation(commandId) { return transitionChannelCommand(this.db, commandId, 'CANCEL_PENDING', { now: this.now() }); }
  providerCancelled(commandId) { return transitionChannelCommand(this.db, commandId, 'CANCELLED', { observedAt: this.now(), now: this.now() }); }
  manualReview(commandId, reason) { return transitionChannelCommand(this.db, commandId, 'MANUAL_REVIEW', { error: reason, now: this.now() }); }

  pendingReconciliation() {
    return this.db.prepare(`SELECT command_id FROM m7_channel_commands WHERE state IN ('SENDING', 'ACKNOWLEDGED', 'CANCEL_PENDING') ORDER BY updated_at, command_id`).all()
      .map(({ command_id: commandId }) => getChannelCommand(this.db, commandId));
  }
}
