import test from 'node:test';
import assert from 'node:assert/strict';
import { createDevice, seal, open, createReader } from '../src/encryption.js';

const context = ['a_b', 'message-1', 'a', 'message'];
const directory = (...devices) => new Map(devices.map(d => [d.id, d.keys]));

test('device private keys are non-extractable and only public keys are published', async () => {
  const device = await createDevice();
  for (const key of [device.decrypt, device.sign]) {
    assert.equal(key.type, 'private');
    assert.equal(key.extractable, false);
  }
  for (const jwk of Object.values(device.keys)) {
    assert.equal(jwk.kty, 'EC');
    assert.equal(jwk.d, undefined);
  }
});

test('sender and recipient can read a signed direct message after JSON transport', async () => {
  const [a, b] = await Promise.all([createDevice(), createDevice()]);
  const body = {
    text: 'Private caption 🌙', th: 'data:image/png;base64,iVBORw0KGgo=',
    voice: 'private-audio-data', replyText: 'Private reply', edits: [{ text: 'Previous draft' }]
  };
  const wire = JSON.stringify(await seal(a, directory(a, b), context, body));
  for (const value of [body.text, body.th, body.voice, body.replyText, body.edits[0].text]) {
    assert.ok(!wire.includes(value));
  }
  for (const device of [a, b]) {
    assert.deepEqual(await open(device, a.keys, context, JSON.parse(wire)), body);
  }
});

test('multi-device groups can read reactions and votes only on included browsers', async () => {
  const [a, b, c, phone, other] = await Promise.all(Array.from({ length: 5 }, createDevice));
  const members = [a, b, c, phone];
  for (const [kind, value] of [['reaction', '💜'], ['vote', 0]]) {
    const group = ['g_123', 'poll-1', 'b', kind];
    const packet = await seal(b, directory(...members), group, value);
    for (const device of members) assert.equal(await open(device, b.keys, group, packet), value);
    await assert.rejects(open(other, b.keys, group, packet));
  }
});

test('only the matching chat, message, author and content type are accepted', async () => {
  const a = await createDevice();
  const packet = await seal(a, directory(a), context, { text: 'Good afternoon' });
  for (let i = 0; i < context.length; i++) {
    await assert.rejects(open(a, a.keys, context.with(i, 'unrelated'), packet));
  }
});

test('legacy text remains readable and inaccessible encrypted messages show a locked state', async () => {
  const read = createReader({ ref: () => ({ once: async () => ({ val: () => null }) }) }, 'b', 'a_b');
  const legacy = { uid: 'a', key: 'old', text: 'Older message', reactions: { b: '👍' } };
  assert.deepEqual(await read(legacy), legacy);
  const unreadable = await read({ ...legacy, sealed: { signer: 'unknown' } });
  assert.equal(unreadable.locked, true);
  assert.equal(unreadable.text, 'Encrypted message unavailable on this device');
});
