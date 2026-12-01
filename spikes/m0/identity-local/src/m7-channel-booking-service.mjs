import { randomUUID } from 'node:crypto';
import { ChannelCommandService } from './m7-channel-command-service.mjs';
import { findChannelCommandForHold } from './m7-channel-command-store.mjs';

export class M7ChannelBookingService {
  constructor({ db, bookingDemoService, propertyId, roomId, now } = {}) {
    if (!db?.prepare || !bookingDemoService) throw new TypeError('db and bookingDemoService are required');
    this.db = db;
    this.bookingDemoService = bookingDemoService;
    this.commands = new ChannelCommandService({ db, propertyId, roomId, now });
  }

  /** Persist provider intent after the local hold exists. No provider request is made. */
  prepareProviderBlock(flowId, holdId) {
    const hold = this.bookingDemoService.getHold(flowId, holdId);
    if (hold.status !== 'ACTIVE') return { state: 'manual_review', reason: 'hold_not_active', holdId };
    const existing = findChannelCommandForHold(this.db, holdId, 'CREATE_BLOCK');
    if (existing) return { state: 'planned', duplicate: true, command: existing };
    const commandId = randomUUID();
    const command = this.commands.planCreateBlock({
      holdId, commandId, arrival: hold.quote.stay.checkIn, departure: hold.quote.stay.checkOut,
    });
    return { state: 'planned', duplicate: false, command };
  }

  pendingProviderWork() { return this.commands.pendingReconciliation(); }
}
