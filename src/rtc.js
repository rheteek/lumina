import { notifyEndpoint } from './android.js';

// Firebase can replay ICE candidates before the answer arrives.
export function connectMedia({ pc, ref, incoming, stream, onRemote, onState, onError }) {
  const local = ref.child(incoming ? 'calleeCandidates' : 'callerCandidates');
  const remote = ref.child(incoming ? 'callerCandidates' : 'calleeCandidates');
  const pending = [];
  const tracks = new Map();
  let closed = false;
  let ready = false;

  stream.getTracks().forEach(track => pc.addTrack(track, stream));
  pc.ontrack = ({ track }) => {
    if (closed) return;
    tracks.set(track.kind, track);
    // A new snapshot also re-renders when video arrives after audio.
    onRemote(new MediaStream([...tracks.values()]));
  };
  pc.onconnectionstatechange = () => onState(pc.connectionState);
  pc.onicecandidate = ({ candidate }) => {
    if (candidate) local.push(candidate.toJSON()).catch(onError);
  };
  function add(candidate) {
    if (!closed) pc.addIceCandidate(candidate).catch(error => {
      // Other candidates may still succeed. The connection state decides failure.
      if (!closed) console.warn('ICE candidate rejected', error.name);
    });
  }
  function receive(snap) {
    const value = snap.val();
    if (!value?.candidate) return;
    if (ready) add(value);
    else pending.push(value);
  }
  remote.on('child_added', receive, onError);

  return {
    async apply(description) {
      await pc.setRemoteDescription(description);
      ready = true;
      pending.splice(0).forEach(add);
    },
    close() {
      closed = true;
      remote.off('child_added', receive);
      pc.onconnectionstatechange = pc.ontrack = pc.onicecandidate = null;
      pc.close();
    }
  };
}

export const microphone = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
  channelCount: { ideal: 1 }
};

export async function getIceServers() {
  const user = window.firebase.auth().currentUser;
  const token = await user.getIdToken();
  const response = await fetch(notifyEndpoint + '?action=turn', {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout?.(8000),
    cache: 'no-store'
  });
  if (!response.ok) throw new Error('Call service unavailable');
  const { iceServers } = await response.json();
  if (!Array.isArray(iceServers) || !iceServers.length) throw new Error('No call servers');
  return iceServers;
}

export function hasRelay(servers) {
  return servers.some(server => [server.urls].flat().some(url => /^turns?:/i.test(url)));
}

// A TURN allocation tests the running deployment without starting a call or recording audio.
export async function checkRelay() {
  let pc;
  let timer;
  try {
    const iceServers = await getIceServers();
    if (!hasRelay(iceServers)) return 'STUN only. Check Firebase Admin and TURN settings on the server.';
    pc = new RTCPeerConnection({ iceServers, iceTransportPolicy: 'relay' });
    pc.createDataChannel('check');
    const gathered = new Promise(resolve => {
      timer = setTimeout(() => resolve(false), 12000);
      pc.onicecandidate = ({ candidate }) => {
        if (!candidate || candidate.type === 'relay') resolve(Boolean(candidate));
      };
    });
    await pc.setLocalDescription(await pc.createOffer());
    return await gathered ? 'Relay reachable from this network.' : 'Relay unreachable. Check TURN credentials and TCP support.';
  } catch {
    return 'Could not check the relay. Check sign-in and the call service.';
  } finally {
    clearTimeout(timer);
    pc?.close();
  }
}
