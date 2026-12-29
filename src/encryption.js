import 'core-js/actual/typed-array/to-base64.js';
import 'core-js/actual/typed-array/from-base64.js';
// WebCrypto keys never leave the browser. Firebase holds public device keys,
// signed and encrypted message bodies, and the metadata needed to route them.
import { CompactSign, compactVerify, GeneralEncrypt, generalDecrypt, importJWK, exportJWK, base64url } from 'jose';
import { get, set, update } from 'idb-keyval';

const enc = new TextEncoder();
const dec = new TextDecoder();
const wrap = 'ECDH-ES+A256KW';
const algorithm = 'A256GCM';
const devices = new Map();
export const placeholder = 'Encrypted message';
export class ChatError extends Error {}

async function fingerprint({ agreement, verification }) {
  const points = [agreement, verification].map(k => {
    if (k?.kty !== 'EC' || k.crv !== 'P-256' || k.d || !k.x || !k.y) throw new Error('Invalid public key');
    return [k.x, k.y];
  });
  return base64url.encode(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(JSON.stringify(points)))));
}

export async function createDevice() {
  const [exchange, signing] = await Promise.all([
    crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']),
    crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  ]);
  const keys = {
    agreement: await exportJWK(exchange.publicKey),
    verification: await exportJWK(signing.publicKey)
  };
  return { id: await fingerprint(keys), keys, decrypt: exchange.privateKey, sign: signing.privateKey };
}

async function loadDevice(uid) {
  const key = 'stealth:device:' + uid;
  const existing = await get(key);
  if (existing) return existing;
  const device = await createDevice();
  // A second tab may have registered this account while key generation ran.
  await update(key, previous => previous || device);
  return get(key);
}

export function deviceFor(uid) {
  if (!devices.has(uid)) devices.set(uid, loadDevice(uid).catch(error => {
    devices.delete(uid);
    throw error;
  }));
  return devices.get(uid);
}

export async function publishDevice(db, uid) {
  const device = await deviceFor(uid);
  const ref = db.ref(`users/${uid}/chatKeys/${device.id}`);
  if (!(await ref.once('value')).exists()) await ref.set(device.keys);
  return device.id;
}

export async function seal(device, recipients, context, body) {
  const signed = await new CompactSign(enc.encode(JSON.stringify({ context, body })))
    .setProtectedHeader({ alg: 'ES256', kid: device.id }).sign(device.sign);
  const jwe = new GeneralEncrypt(enc.encode(signed)).setProtectedHeader({ enc: algorithm });
  for (const [kid, keys] of recipients) {
    if (kid !== await fingerprint(keys)) throw new Error('Device identity mismatch');
    const key = await importJWK(keys.agreement, wrap);
    jwe.addRecipient(key).setUnprotectedHeader({ alg: wrap, kid });
  }
  return { v: 1, signer: device.id, envelope: await jwe.encrypt() };
}

export async function open(device, keys, context, packet) {
  if (packet.v !== 1 || packet.signer !== await fingerprint(keys)) throw new Error('Unknown device');
  const recipient = packet.envelope.recipients.find(r => r.header.kid === device.id);
  if (!recipient) throw new Error('Not addressed to this device');
  const { plaintext } = await generalDecrypt({ ...packet.envelope, recipients: [recipient] }, device.decrypt, {
    keyManagementAlgorithms: [wrap], contentEncryptionAlgorithms: [algorithm]
  });
  const pub = await importJWK(keys.verification, 'ES256');
  const { payload, protectedHeader } = await compactVerify(plaintext, pub, { algorithms: ['ES256'] });
  const result = JSON.parse(dec.decode(payload));
  if (protectedHeader.kid !== packet.signer || JSON.stringify(context) !== JSON.stringify(result.context)) {
    throw new Error('Wrong message context');
  }
  return result.body;
}

export async function prepareChat(db, uid, peer, group) {
  const members = group
    ? Object.keys((await db.ref(`groups/${peer}/members`).once('value')).val() || {})
    : [uid, peer];
  if (!members.includes(uid)) throw new ChatError('You are no longer in this group.');
  const device = await deviceFor(uid);
  const recipients = new Map();
  const directories = await Promise.all(members.map(async member => {
    const records = (await db.ref(`users/${member}/chatKeys`).once('value')).val() || {};
    if (member === uid && !records[device.id]) {
      await db.ref(`users/${uid}/chatKeys/${device.id}`).set(device.keys);
      records[device.id] = device.keys;
    }
    if (member === uid && records[device.id]?.excluded) {
      throw new ChatError('This browser was excluded. Enable it from another registered browser in Settings.');
    }
    const ids = Object.keys(records).filter(id => !records[id]?.excluded).sort();
    if (!ids.length) throw new ChatError(group
      ? 'Everyone in this group needs to open the updated app before you can send.'
      : 'Your contact needs to open the updated app before you can send securely.');
    const trustKey = JSON.stringify(['stealth:trusted', uid, member]);
    const trusted = await get(trustKey);
    return { trustKey, trusted, ids, records, member };
  }));
  const membershipKey = JSON.stringify(['stealth:members', uid, peer]);
  const previousMembers = group && await get(membershipKey);
  const additions = previousMembers && members.filter(id => !previousMembers.includes(id));
  if (additions?.length && !window.confirm('New accounts joined this group. Check the member list before sending.\n\n' + additions.join('\n') + '\n\nSend to this group?')) {
    throw new ChatError('Message not sent. Group changes were not approved.');
  }
  for (const { trustKey, trusted, ids, records, member } of directories) {
    const added = trusted && ids.filter(id => !trusted.includes(id));
    if (added?.length && !window.confirm('New device for ' + (member === uid ? 'your account' : member) + '. Compare fingerprints outside this chat before trusting it.\n\n' + added.join('\n') + '\n\nTrust this device?')) {
      throw new ChatError('Message not sent. Device change was not approved.');
    }
    for (const id of ids) {
      if (await fingerprint(records[id]) !== id) throw new Error('Invalid device key');
      recipients.set(id, records[id]);
    }
    if (!trusted || added.length || trusted.length !== ids.length) await set(trustKey, ids);
  }
  if (group) await set(membershipKey, members);
  return { members, encrypt: (context, body) => seal(device, recipients, context, body) };
}

// Cache only for the lifetime of the open chat. Read the signing key from the
// claimed author's directory, never from a key supplied by the message.
export function createReader(db, uid, cid) {
  const publicKeys = new Map();
  const bodies = new Map();
  async function read(packet, key, author, kind) {
    if (!/^[\w-]+$/.test(packet.signer) || !/^[\w-]+$/.test(author)) throw new Error('Invalid identity');
    const path = `users/${author}/chatKeys/${packet.signer}`;
    if (!publicKeys.has(path)) publicKeys.set(path, db.ref(path).once('value').then(s => s.val()));
    const keys = await publicKeys.get(path).catch(() => null);
    if (!keys) publicKeys.delete(path);
    return open(await deviceFor(uid), keys, [cid, key, author, kind], packet);
  }
  async function extras(values, key, kind) {
    const entries = await Promise.all(Object.entries(values || {}).map(async ([author, value]) => {
      if (typeof value !== 'object') return [author, value]; // legacy reactions and votes
      try { return [author, await read(value, key, author, kind)]; }
      catch { return null; }
    }));
    return Object.fromEntries(entries.filter(Boolean));
  }
  return async message => {
    const { key, uid: author, sealed, reactions, pollVotes } = message;
    const output = { ...message };
    if (sealed) {
      try {
        // Firebase replays the whole window on every change. Only reuse
        // verified bodies for exactly the same author, message and envelope.
        const serialized = JSON.stringify(sealed);
        const cached = bodies.get(key);
        const body = cached?.author === author && cached?.serialized === serialized
          ? cached.body : await read(sealed, key, author, 'message');
        if (body !== cached?.body) {
          bodies.set(key, { author, serialized, body });
          if (bodies.size > 120) bodies.delete(bodies.keys().next().value);
        }
        Object.assign(output, {
          text: body.text, th: body.th, voice: body.voice, edits: body.edits || [],
          replyText: body.replyText, replyTo: body.replyTo, replyUid: body.replyUid, replySender: body.replySender
        });
      } catch {
        output.text = 'Encrypted message unavailable on this device';
        output.locked = true;
        output.th = output.replyText = output.voice = null;
        output.edits = [];
      }
    }
    if (reactions) output.reactions = await extras(reactions, key, 'reaction');
    if (pollVotes) output.pollVotes = await extras(pollVotes, key, 'vote');
    return output;
  };
}
