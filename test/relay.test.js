import test from 'node:test';
import assert from 'node:assert/strict';
import admin from 'firebase-admin';
import handler from '../api/notify.js';
import { hasRelay } from '../src/rtc.js';

function request(authorization) {
  const response = {
    headers: {},
    setHeader(key, value) { this.headers[key] = value; },
    status(code) { this.code = code; return this; },
    json(body) { this.body = body; return this; }
  };
  return handler({ method: 'GET', query: { action: 'turn' }, headers: { authorization } }, response);
}

test('relay responses require Firebase authentication', async () => {
  assert.equal((await request()).code, 401);
  const invalid = await request('Bearer invalid');
  assert.equal(invalid.code, 401);
  assert.equal(invalid.body.iceServers, undefined);
});

test('verified callers can receive a TURN configuration without a push service account', async t => {
  const app = admin.apps.find(item => item.name === 'relay-verifier') ||
    admin.initializeApp({ projectId: 'test-project' }, 'relay-verifier');
  t.mock.method(app.auth(), 'verifyIdToken', async token => {
    assert.equal(token, 'test-user-token');
    return { uid: 'test-user' };
  });
  const keys = ['TURN_URLS', 'TURN_SHARED_SECRET', 'METERED_API_KEY'];
  const saved = keys.map(key => process.env[key]);
  t.after(() => keys.forEach((key, i) => {
    if (saved[i] === undefined) delete process.env[key];
    else process.env[key] = saved[i];
  }));
  delete process.env.METERED_API_KEY;
  process.env.TURN_SHARED_SECRET = 'test-only';
  process.env.TURN_URLS = 'turn:relay.example.org,turns:relay.example.org:443?transport=tcp';
  const response = await request('Bearer test-user-token');
  assert.equal(response.code, 200);
  assert.equal(response.headers['Cache-Control'], 'private, no-store');
  assert.ok(hasRelay(response.body.iceServers));
  assert.equal(hasRelay([{ urls: 'stun:example.org' }]), false);
});
