import test from 'node:test';
import assert from 'node:assert/strict';
import { connectMedia } from '../src/rtc.js';

for (const incoming of [true, false]) {
  test(`ICE ordering and cleanup for ${incoming ? 'callee' : 'caller'}`, async t => {
    const original = globalThis.MediaStream;
    globalThis.MediaStream = class {};
    t.after(() => {
      if (original) globalThis.MediaStream = original;
      else delete globalThis.MediaStream;
    });
    let receive;
    const added = [];
    const sent = [];
    const ref = {
      child(path) {
        return {
          on(event, fn) {
            assert.equal(path, incoming ? 'callerCandidates' : 'calleeCandidates');
            receive = fn;
          },
          off(event, fn) {
            assert.equal(fn, receive);
            receive = null;
          },
          async push(value) { sent.push([path, value]); }
        };
      }
    };
    const pc = {
      async addIceCandidate(value) { added.push(value.candidate); },
      async setRemoteDescription() {},
      close() { this.closed = true; }
    };
    const media = connectMedia({ pc, incoming, ref, stream: { getTracks: () => [] } });
    const emit = candidate => receive({ val: () => ({ candidate }) });
    emit('first');
    const applying = media.apply({});
    emit('second');
    assert.deepEqual(added, []);
    await applying;
    emit('third');
    assert.deepEqual(added, ['first', 'second', 'third']);
    pc.onicecandidate({ candidate: { toJSON: () => ({ candidate: 'local' }) } });
    assert.deepEqual(sent, [[incoming ? 'calleeCandidates' : 'callerCandidates', { candidate: 'local' }]]);
    media.close();
    assert.equal(receive, null);
    assert.equal(pc.closed, true);
    assert.equal(pc.onicecandidate, null);
  });
}

test('late video and replacement tracks update playback without duplicate audio', t => {
  const original = globalThis.MediaStream;
  globalThis.MediaStream = class {
    constructor(tracks) { this.tracks = tracks; }
  };
  t.after(() => {
    if (original) globalThis.MediaStream = original;
    else delete globalThis.MediaStream;
  });
  const pc = { close() {} };
  const streams = [];
  const media = connectMedia({
    pc, ref: { child: () => ({ on() {}, off() {} }) },
    stream: { getTracks: () => [] },
    onRemote: stream => streams.push(stream)
  });
  const audio = { kind: 'audio' };
  const video = { kind: 'video' };
  const replacement = { kind: 'audio', id: 'replacement' };
  for (const track of [audio, video, replacement]) pc.ontrack({ track });
  assert.deepEqual(streams.map(s => s.tracks), [[audio], [audio, video], [replacement, video]]);
  media.close();
});
