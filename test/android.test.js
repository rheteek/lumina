import assert from 'node:assert/strict';
import test from 'node:test';
import { hasIncomingMessage, notifyEndpoint } from '../src/android.js';

test('web calls use same-origin services', () => {
  assert.equal(notifyEndpoint, '/api/notify');
});

test('alerts skip history, muted chats, outgoing messages and metadata updates', () => {
  const before = { a: { from: 'a', ts: 10 } };
  assert.equal(hasIncomingMessage(null, before, 'b'), false);
  const changed = entry => hasIncomingMessage(before, { a: entry }, 'b');
  assert.equal(changed({ from: 'a', ts: 10, pinned: true }), false);
  assert.equal(changed({ from: 'a', ts: 11, muted: true }), false);
  assert.equal(changed({ from: 'b', ts: 11 }), false);
  assert.equal(changed({ from: 'a', ts: 12 }), true);
  assert.equal(hasIncomingMessage({}, before, 'b'), true);
});
