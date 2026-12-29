// Firebase can replay ICE candidates before the answer arrives.
export function connectMedia({ pc, ref, incoming, stream, onRemote, onState, onError }) {
  const local = ref.child(incoming ? 'calleeCandidates' : 'callerCandidates');
  const remote = ref.child(incoming ? 'callerCandidates' : 'calleeCandidates');
  const pending = [];
  const tracks = new MediaStream();
  let closed = false;
  let ready = false;

  stream.getTracks().forEach(track => pc.addTrack(track, stream));
  pc.ontrack = ({ track }) => {
    tracks.addTrack(track);
    onRemote(tracks);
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
