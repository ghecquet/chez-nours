import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './helpers.mjs';
import { ChannelCommandService } from '../src/m7-channel-command-service.mjs';

test('plans a provider block from a local hold and exposes only pending reconciliation work', () => {
  const f = fixture();
  const clock = { value: '2026-11-04T12:00:00.000Z' };
  const service = new ChannelCommandService({ db: f.db, propertyId: '365750', roomId: '753106', now: () => clock.value });
  const planned = service.planCreateBlock({ holdId: 'hold-local-1', commandId: 'cmd-local-1', arrival: '2027-06-10', departure: '2027-06-13' });
  assert.equal(planned.state, 'PLANNED');
  assert.equal(service.pendingReconciliation().length, 0);
  service.begin('cmd-local-1');
  assert.equal(service.pendingReconciliation().length, 1);
  service.providerAcknowledged('cmd-local-1', '95700262');
  service.providerObserved('cmd-local-1', '95700262');
  assert.equal(service.pendingReconciliation().length, 0);
  service.beginCancellation('cmd-local-1');
  assert.equal(service.pendingReconciliation()[0].state, 'CANCEL_PENDING');
  service.providerCancelled('cmd-local-1');
  assert.equal(service.pendingReconciliation().length, 0);
  f.close();
});

test('lost provider response stays pending and can be moved to manual review without retry', () => {
  const f = fixture();
  const service = new ChannelCommandService({ db: f.db, propertyId: '365750', roomId: '753106' });
  service.planCreateBlock({ holdId: 'hold-local-2', commandId: 'cmd-local-2', arrival: '2027-06-10', departure: '2027-06-13' });
  service.begin('cmd-local-2');
  assert.equal(service.pendingReconciliation()[0].attempts, 1);
  const review = service.manualReview('cmd-local-2', 'provider_response_lost');
  assert.equal(review.state, 'MANUAL_REVIEW');
  assert.equal(service.pendingReconciliation().length, 0);
  f.close();
});
