import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ensureFirebaseLoaded } from './firebaseConfig.js';
import {
  OrbiaIcon,
  OrbiaHaptics,
  OrbiaSounds,
  OrbiaConstants,
  OrbiaPreviewFormatter,
  CallPermissionAlertOverlay
} from './OrbiaUiKit.jsx';
import {
  AuthScreen,
  NewMessageSheet,
  NameDropScreen,
  StatusStoryViewerModal,
  StatusStoryComposerModal,
  PhotoViewerOverlay
} from './OrbiaModals.jsx';
import {
  DetailsScreen,
  SettingsSheet,
  MiniCallTopBar,
  FullScreenCallOverlay,
  ReportSheet,
  AdminPanelScreen,
  DisabledAccountScreen,
  ForceAppUpdateModal
} from './OrbiaDetailsSettingsCallAdmin.jsx';
import {
  MessagesListScreen,
  ConversationScreen
} from './OrbiaMessagesAndChat.jsx';

/* ═══════════════════════════════════════════════════════════════════════════
   1. PERSISTENT LOCAL STORAGE HELPERS (SessionStore.kt port)
   ═══════════════════════════════════════════════════════════════════════════ */

function readLocalJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalJson(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {}
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. MAIN APP HOST (Exact 1:1 port of MainActivity.kt + OrbiaRepository.kt + WebRtcCallManager.kt)
   ═══════════════════════════════════════════════════════════════════════════ */

export default function App() {
  const [firebaseReady, setFirebaseReady] = useState(false);

  // Core reactive state matching OrbiaRepository.kt StateFlows
  const [currentUser, setCurrentUser] = useState(null);
  const [authInitializing, setAuthInitializing] = useState(true);
  const [users, setUsers] = useState({});
  const [photos, setPhotos] = useState({});
  const [presence, setPresence] = useState({});
  const [contacts, setContacts] = useState({});
  const [incomingRequests, setIncomingRequests] = useState({});
  const [sentRequests, setSentRequests] = useState({});
  const [blocked, setBlocked] = useState({});
  const [userChats, setUserChats] = useState({});
  const [groups, setGroups] = useState({});
  const [statuses, setStatuses] = useState({});
  const [activeChatMessages, setActiveChatMessages] = useState([]);
  const [readReceipts, setReadReceipts] = useState({});
  const [typingMap, setTypingMap] = useState({});
  const [nfcRadarPeers, setNfcRadarPeers] = useState({});
  const [adminUids, setAdminUids] = useState({});
  const [disabledUids, setDisabledUids] = useState({});
  const [adminReports, setAdminReports] = useState([]);
  const [appUpdate, setAppUpdate] = useState(null);

  // Preferences & local stores
  const [themePref, setThemePrefState] = useState(
    () => localStorage.getItem('orbia.themePref') || 'dark'
  );
  const [soundEnabled, setSoundEnabledState] = useState(
    () => localStorage.getItem('orbia.soundEnabled') !== 'false'
  );
  const [vibrateEnabled, setVibrateEnabledState] = useState(
    () => localStorage.getItem('orbia.vibrateEnabled') !== 'false'
  );
  const [readReceiptsEnabled, setReadReceiptsEnabledState] = useState(
    () => localStorage.getItem('orbia.readReceipts') !== 'false'
  );
  const [showPreviews, setShowPreviewsState] = useState(
    () => localStorage.getItem('orbia.showPreviews') !== 'false'
  );
  const [privacySettings, setPrivacySettingsState] = useState(() =>
    readLocalJson('orbia.privacySettings', {
      lastSeen: 'everyone',
      profilePhoto: 'everyone',
      status: 'everyone'
    })
  );
  const [pinnedPeers, setPinnedPeers] = useState(() =>
    readLocalJson('orbia.pinnedPeers', [])
  );
  const [drafts, setDrafts] = useState(() => readLocalJson('orbia.drafts', {}));
  const [chatWallpapers, setChatWallpapers] = useState(() =>
    readLocalJson('orbia.chatWallpapers', { default: 'aurora' })
  );

  // Navigation stack: 'MessagesList' | 'Conversation' | 'Details' | 'AdminPanel'
  const [navRoute, setNavRoute] = useState('MessagesList');
  const [activePeerId, setActivePeerId] = useState(null);

  // Modal sheets & overlays
  const [showNewMessageSheet, setShowNewMessageSheet] = useState(false);
  const [newMessageGroupMode, setNewMessageGroupMode] = useState(false);
  const [showNameDropModal, setShowNameDropModal] = useState(false);
  const [nameDropInitialUid, setNameDropInitialUid] = useState(null);
  const [showSettingsSheet, setShowSettingsSheet] = useState(false);
  const [statusViewerOwnerUid, setStatusViewerOwnerUid] = useState(null);
  const [showStatusComposer, setShowStatusComposer] = useState(false);
  const [photoViewerState, setPhotoViewerState] = useState(null);
  const [reportSheetState, setReportSheetState] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  // WebRTC Call State Machine
  const [callSession, setCallSession] = useState({
    state: 'IDLE',
    callId: '',
    peerUid: '',
    isVideo: false,
    isIncoming: false,
    isMicMuted: false,
    isSpeakerOn: false,
    isCameraEnabled: true,
    isMinimized: false,
    durationSec: 0
  });
  const [callPermissionDenial, setCallPermissionDenial] = useState(null);

  const serverOffsetRef = useRef(0);
  const watchedUserUidsRef = useRef(new Set());
  const activeChatUnsubsRef = useRef([]);
  const nfcTimerRef = useRef(null);
  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const callSignalUnsubRef = useRef(null);
  const callDurationTimerRef = useRef(null);
  const genericFileCallbackRef = useRef(null);
  const genericFileInputRef = useRef(null);

  // Sync theme attribute on <html>
  useEffect(() => {
    const resolved =
      themePref === 'system'
        ? window.matchMedia?.('(prefers-color-scheme: light)').matches
          ? 'light'
          : 'dark'
        : themePref;
    document.documentElement.setAttribute('data-theme', resolved);
  }, [themePref]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 2800);
  };

  // Load Firebase compat SDK
  useEffect(() => {
    let mounted = true;
    ensureFirebaseLoaded()
      .then(() => {
        if (mounted) setFirebaseReady(true);
      })
      .catch(() => {
        if (mounted) {
          setFirebaseReady(true);
          setAuthInitializing(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Watch individual user profile, photo, and presence
  const watchUserUid = (uid) => {
    if (!uid || OrbiaConstants.isGroup(uid) || watchedUserUidsRef.current.has(uid)) return;
    if (!window.firebase?.database) return;
    watchedUserUidsRef.current.add(uid);
    const db = window.firebase.database();

    db.ref(`users/${uid}`).on('value', (snap) => {
      const val = snap.val();
      if (val) {
        setUsers((prev) => ({ ...prev, [uid]: { uid, ...val } }));
      }
    });

    db.ref(`photos/${uid}`).on('value', (snap) => {
      const val = snap.val();
      const photoUrl = typeof val === 'string' ? val : val?.dataUrl || val?.photo || null;
      if (photoUrl) {
        setPhotos((prev) => ({ ...prev, [uid]: photoUrl }));
      }
    });

    db.ref(`presence/${uid}`).on('value', (snap) => {
      const val = snap.val();
      if (val) {
        setPresence((prev) => ({ ...prev, [uid]: val }));
      }
    });
  };

  // Firebase Auth & Core Realtime Listeners
  useEffect(() => {
    if (!firebaseReady || !window.firebase?.auth) {
      setAuthInitializing(false);
      return;
    }
    const auth = window.firebase.auth();
    const db = window.firebase.database();

    const offsetRef = db.ref('.info/serverTimeOffset');
    offsetRef.on('value', (snap) => {
      serverOffsetRef.current = Number(snap.val() || 0);
    });

    const unsubAuth = auth.onAuthStateChanged((fbUser) => {
      if (!fbUser) {
        setCurrentUser(null);
        setAuthInitializing(false);
        return;
      }
      const uid = fbUser.uid;
      setCurrentUser({
        uid,
        email: fbUser.email || '',
        displayName: fbUser.displayName || (fbUser.email || 'User').split('@')[0]
      });
      setAuthInitializing(false);
      watchUserUid(uid);

      // Presence heartbeat
      const myPresRef = db.ref(`presence/${uid}`);
      const updateMyPres = (online) => {
        myPresRef
          .set({
            online,
            lastSeen: window.firebase.database.ServerValue.TIMESTAMP
          })
          .catch(() => {});
      };
      updateMyPres(true);
      try {
        myPresRef.onDisconnect().set({
          online: false,
          lastSeen: window.firebase.database.ServerValue.TIMESTAMP
        });
      } catch {}

      const hbInterval = setInterval(
        () => updateMyPres(true),
        OrbiaConstants.PRESENCE_HEARTBEAT_MS
      );

      // Listen to user's own profile, contacts, requests, blocked, chats, statuses, admin & appUpdate
      db.ref(`users/${uid}`).on('value', (snap) => {
        const val = snap.val() || {};
        setCurrentUser((prev) =>
          prev
            ? {
                ...prev,
                ...val,
                uid,
                displayName: val.name || val.displayName || prev.displayName
              }
            : null
        );
      });

      db.ref(`contacts/${uid}`).on('value', (snap) => {
        const map = snap.val() || {};
        setContacts(map);
        Object.keys(map).forEach(watchUserUid);
      });

      db.ref(`followReq/${uid}`).on('value', (snap) => {
        const map = snap.val() || {};
        setIncomingRequests(map);
        Object.keys(map).forEach(watchUserUid);
      });

      db.ref(`followSent/${uid}`).on('value', (snap) => {
        setSentRequests(snap.val() || {});
      });

      db.ref(`blocked/${uid}`).on('value', (snap) => {
        setBlocked(snap.val() || {});
      });

      db.ref(`userChats/${uid}`).on('value', (snap) => {
        const map = snap.val() || {};
        setUserChats(map);
        Object.keys(map).forEach((peerId) => {
          if (OrbiaConstants.isGroup(peerId)) {
            db.ref(`groups/${peerId}`).on('value', (gSnap) => {
              const gVal = gSnap.val();
              if (gVal) {
                setGroups((prev) => ({ ...prev, [peerId]: gVal }));
                Object.keys(gVal.members || {}).forEach(watchUserUid);
              }
            });
          } else {
            watchUserUid(peerId);
          }
        });
      });

      db.ref('statuses').on('value', (snap) => {
        const map = snap.val() || {};
        setStatuses(map);
        Object.keys(map).forEach(watchUserUid);
      });

      db.ref('admins').on('value', (snap) => {
        setAdminUids(snap.val() || {});
      });

      db.ref('disabledUsers').on('value', (snap) => {
        setDisabledUids(snap.val() || {});
      });

      db.ref('appUpdate').on('value', (snap) => {
        setAppUpdate(snap.val() || null);
      });

      // Incoming call signaling listener
      db.ref(`calls/${uid}`).on('value', (snap) => {
        const data = snap.val();
        if (!data || !data.offer || !data.from) return;
        const age = Date.now() + serverOffsetRef.current - Number(data.ts || Date.now());
        if (age > OrbiaConstants.CALL_RING_TIMEOUT_MS) return;
        watchUserUid(data.from);
        setCallSession((prev) => {
          if (prev.state !== 'IDLE' && prev.state !== 'ENDED') return prev;
          OrbiaSounds.startIncomingRingtone();
          return {
            state: 'INCOMING_RINGING',
            callId: data.callId || `${data.from}_${uid}`,
            peerUid: data.from,
            isVideo: data.type === 'video',
            isIncoming: true,
            isMicMuted: false,
            isSpeakerOn: data.type === 'video',
            isCameraEnabled: data.type === 'video',
            isMinimized: false,
            durationSec: 0,
            remoteOffer: data.offer
          };
        });
      });

      return () => clearInterval(hbInterval);
    });

    return () => {
      unsubAuth && unsubAuth();
    };
  }, [firebaseReady]);

  // Active Conversation Realtime Listeners (messages, typing, readReceipts)
  useEffect(() => {
    activeChatUnsubsRef.current.forEach((fn) => fn());
    activeChatUnsubsRef.current = [];

    if (!currentUser?.uid || !activePeerId || !window.firebase?.database) {
      setActiveChatMessages([]);
      return;
    }

    const myUid = currentUser.uid;
    const cid = OrbiaConstants.chatId(myUid, activePeerId);
    const db = window.firebase.database();

    const msgsRef = db.ref(`chats/${cid}/messages`).limitToLast(250);
    const onMsgs = (snap) => {
      const raw = snap.val() || {};
      const list = Object.entries(raw)
        .map(([key, m]) => ({
          key,
          ...m,
          timestamp: Number(m.timestamp || m.ts || 0)
        }))
        .sort((a, b) => a.timestamp - b.timestamp);
      setActiveChatMessages(list);

      // Mark read receipt
      if (localStorage.getItem('orbia.readReceipts') !== 'false') {
        const now = Date.now() + serverOffsetRef.current;
        db.ref(`chats/${cid}/read/${myUid}`).set(now).catch(() => {});
        db.ref(`userChats/${myUid}/${activePeerId}/readTs`).set(now).catch(() => {});
        db.ref(`userChats/${myUid}/${activePeerId}/manualUnread`).remove().catch(() => {});
      }
    };
    msgsRef.on('value', onMsgs);

    const readRef = db.ref(`chats/${cid}/read`);
    const onRead = (snap) => {
      const val = snap.val() || {};
      setReadReceipts((prev) => ({ ...prev, [cid]: val }));
    };
    readRef.on('value', onRead);

    const typingRef = db.ref(`chats/${cid}/typing`);
    const onTyping = (snap) => {
      const val = snap.val() || {};
      setTypingMap((prev) => ({ ...prev, [cid]: val }));
    };
    typingRef.on('value', onTyping);

    activeChatUnsubsRef.current.push(() => {
      msgsRef.off('value', onMsgs);
      readRef.off('value', onRead);
      typingRef.off('value', onTyping);
    });
  }, [currentUser?.uid, activePeerId]);

  // WebRTC Call Manager Object
  const callManager = useMemo(() => {
    const cleanupCall = () => {
      OrbiaSounds.stopIncomingRingtone();
      clearInterval(callDurationTimerRef.current);
      if (callSignalUnsubRef.current) {
        callSignalUnsubRef.current();
        callSignalUnsubRef.current = null;
      }
      try {
        if (pcRef.current) {
          pcRef.current.close();
          pcRef.current = null;
        }
      } catch {}
      try {
        if (localStreamRef.current) {
          localStreamRef.current.getTracks().forEach((t) => t.stop());
          localStreamRef.current = null;
        }
      } catch {}
      remoteStreamRef.current = null;
    };

    const startDurationTimer = () => {
      clearInterval(callDurationTimerRef.current);
      callDurationTimerRef.current = setInterval(() => {
        setCallSession((prev) =>
          prev.state === 'CONNECTED'
            ? { ...prev, durationSec: (prev.durationSec || 0) + 1 }
            : prev
        );
      }, 1000);
    };

    return {
      attachLocalVideo(el) {
        if (el && localStreamRef.current && el.srcObject !== localStreamRef.current) {
          el.srcObject = localStreamRef.current;
        }
      },
      attachRemoteVideo(el) {
        if (el && remoteStreamRef.current && el.srcObject !== remoteStreamRef.current) {
          el.srcObject = remoteStreamRef.current;
        }
      },
      async startOutgoingCall(peerUid, isVideo) {
        if (!currentUser?.uid || !peerUid) return;
        watchUserUid(peerUid);
        try {
          if (navigator.mediaDevices?.getUserMedia) {
            localStreamRef.current = await navigator.mediaDevices.getUserMedia({
              audio: true,
              video: Boolean(isVideo)
            });
          }
        } catch {
          // Proceed in UI signaling mode even if sandbox has no physical camera/mic
        }

        const callId = `${currentUser.uid}_${peerUid}_${Date.now()}`;
        setCallSession({
          state: 'OUTGOING_CALLING',
          callId,
          peerUid,
          isVideo: Boolean(isVideo),
          isIncoming: false,
          isMicMuted: false,
          isSpeakerOn: Boolean(isVideo),
          isCameraEnabled: Boolean(isVideo),
          isMinimized: false,
          durationSec: 0
        });

        try {
          const pc = new RTCPeerConnection({
            iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
          });
          pcRef.current = pc;
          if (localStreamRef.current) {
            localStreamRef.current
              .getTracks()
              .forEach((t) => pc.addTrack(t, localStreamRef.current));
          }
          pc.ontrack = (ev) => {
            if (ev.streams && ev.streams[0]) remoteStreamRef.current = ev.streams[0];
          };
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);

          if (window.firebase?.database) {
            const db = window.firebase.database();
            await db.ref(`calls/${peerUid}`).set({
              callId,
              from: currentUser.uid,
              type: isVideo ? 'video' : 'audio',
              offer: { type: offer.type, sdp: offer.sdp },
              ts: window.firebase.database.ServerValue.TIMESTAMP
            });

            const ansRef = db.ref(`calls/${peerUid}/answer`);
            const onAns = async (snap) => {
              const ans = snap.val();
              if (ans && pcRef.current && !pcRef.current.currentRemoteDescription) {
                await pcRef.current.setRemoteDescription(new RTCSessionDescription(ans));
                setCallSession((prev) => ({ ...prev, state: 'CONNECTED' }));
                startDurationTimer();
              }
            };
            ansRef.on('value', onAns);
            callSignalUnsubRef.current = () => ansRef.off('value', onAns);
          }
        } catch {}
      },
      async acceptIncomingCall() {
        OrbiaSounds.stopIncomingRingtone();
        try {
          if (navigator.mediaDevices?.getUserMedia) {
            localStreamRef.current = await navigator.mediaDevices.getUserMedia({
              audio: true,
              video: Boolean(callSession.isVideo)
            });
          }
        } catch {}

        try {
          if (callSession.remoteOffer && window.firebase?.database && currentUser?.uid) {
            const pc = new RTCPeerConnection({
              iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
            });
            pcRef.current = pc;
            if (localStreamRef.current) {
              localStreamRef.current
                .getTracks()
                .forEach((t) => pc.addTrack(t, localStreamRef.current));
            }
            pc.ontrack = (ev) => {
              if (ev.streams && ev.streams[0]) remoteStreamRef.current = ev.streams[0];
            };
            await pc.setRemoteDescription(new RTCSessionDescription(callSession.remoteOffer));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            await window.firebase
              .database()
              .ref(`calls/${currentUser.uid}/answer`)
              .set({ type: answer.type, sdp: answer.sdp });
          }
        } catch {}

        setCallSession((prev) => ({ ...prev, state: 'CONNECTED' }));
        startDurationTimer();
      },
      declineIncomingCall() {
        const { peerUid, isVideo } = callSession;
        cleanupCall();
        if (window.firebase?.database && currentUser?.uid) {
          window.firebase.database().ref(`calls/${currentUser.uid}`).remove().catch(() => {});
        }
        if (peerUid) {
          repository.sendCallSummaryEvent(peerUid, isVideo ? 'video' : 'audio', 'declined', 0);
        }
        setCallSession((prev) => ({ ...prev, state: 'IDLE' }));
      },
      endActiveCall() {
        const { peerUid, isVideo, durationSec, state: st } = callSession;
        cleanupCall();
        if (window.firebase?.database && currentUser?.uid) {
          window.firebase.database().ref(`calls/${currentUser.uid}`).remove().catch(() => {});
          if (peerUid) {
            window.firebase.database().ref(`calls/${peerUid}`).remove().catch(() => {});
          }
        }
        if (peerUid && st !== 'IDLE') {
          repository.sendCallSummaryEvent(
            peerUid,
            isVideo ? 'video' : 'audio',
            durationSec > 0 ? 'ended' : 'missed',
            durationSec || 0
          );
        }
        setCallSession((prev) => ({ ...prev, state: 'IDLE', durationSec: 0 }));
      },
      toggleMuteMic() {
        setCallSession((prev) => {
          const next = !prev.isMicMuted;
          if (localStreamRef.current) {
            localStreamRef.current.getAudioTracks().forEach((t) => {
              t.enabled = !next;
            });
          }
          return { ...prev, isMicMuted: next };
        });
      },
      toggleSpeakerphone() {
        setCallSession((prev) => ({ ...prev, isSpeakerOn: !prev.isSpeakerOn }));
      },
      toggleCameraEnabled() {
        setCallSession((prev) => {
          const next = !prev.isCameraEnabled;
          if (localStreamRef.current) {
            localStreamRef.current.getVideoTracks().forEach((t) => {
              t.enabled = next;
            });
          }
          return { ...prev, isCameraEnabled: next };
        });
      },
      switchCamera() {
        OrbiaHaptics.lightTick();
      }
    };
  }, [currentUser?.uid, callSession]);

  // Unified OrbiaRepository instance matching every method used across all components
  const repository = useMemo(() => {
    const getDb = () => window.firebase?.database?.();
    const getAuth = () => window.firebase?.auth?.();

    return {
      nowServerMs() {
        return Date.now() + serverOffsetRef.current;
      },
      watchUser(uid) {
        watchUserUid(uid);
      },
      displayNameOf(id) {
        if (!id) return 'Unknown';
        if (OrbiaConstants.isGroup(id)) {
          return groups[id]?.name || userChats[id]?.name || 'Group Chat';
        }
        if (id === currentUser?.uid) {
          return currentUser?.name || currentUser?.displayName || 'Me';
        }
        const u = users[id];
        return u?.name || u?.displayName || u?.username || userChats[id]?.name || 'User';
      },
      isUserOnline(uid) {
        if (!uid || OrbiaConstants.isGroup(uid)) return false;
        const p = presence[uid];
        if (!p || !p.online) return false;
        const lastSeen = Number(p.lastSeen || 0);
        return this.nowServerMs() - lastSeen < OrbiaConstants.PRESENCE_FRESH_MS;
      },
      isPeerTypingInChat(cid, peerId) {
        const map = typingMap[cid] || {};
        const now = this.nowServerMs();
        if (OrbiaConstants.isGroup(peerId)) {
          return Object.entries(map).some(
            ([u, ts]) => u !== currentUser?.uid && now - Number(ts || 0) < OrbiaConstants.TYPING_FRESH_MS
          );
        }
        return now - Number(map[peerId] || 0) < OrbiaConstants.TYPING_FRESH_MS;
      },

      // Auth methods
      async signIn(loginInput, password) {
        try {
          const auth = getAuth();
          const db = getDb();
          if (!auth || !db) return { ok: false, error: 'Firebase initializing' };
          let email = loginInput.trim();
          if (!email.includes('@')) {
            const cleanUname = email.replace(/^@/, '').toLowerCase();
            const unameSnap = await db.ref(`usernames/${cleanUname}`).once('value');
            const targetUid = unameSnap.val();
            if (targetUid) {
              const userSnap = await db.ref(`users/${targetUid}/email`).once('value');
              email = userSnap.val() || `${cleanUname}@orbia.app`;
            } else {
              email = `${cleanUname}@orbia.app`;
            }
          }
          await auth.signInWithEmailAndPassword(email, password);
          return { ok: true };
        } catch (err) {
          return { ok: false, error: err?.message || 'Invalid username or password' };
        }
      },
      async registerAccount(name, username, email, password) {
        try {
          const auth = getAuth();
          const db = getDb();
          if (!auth || !db) return { ok: false, error: 'Firebase initializing' };
          const cleanUname = username.trim().replace(/^@/, '').toLowerCase();
          if (!OrbiaConstants.USERNAME_REGEX.test(cleanUname)) {
            return {
              ok: false,
              error: 'Username must be 3–20 lowercase letters, numbers, _ or .'
            };
          }
          const takenSnap = await db.ref(`usernames/${cleanUname}`).once('value');
          if (takenSnap.exists()) {
            return { ok: false, error: 'That username is already taken' };
          }
          const cred = await auth.createUserWithEmailAndPassword(email.trim(), password);
          const uid = cred.user.uid;
          const profile = {
            uid,
            name: name.trim(),
            displayName: name.trim(),
            username: cleanUname,
            email: email.trim(),
            createdAt: window.firebase.database.ServerValue.TIMESTAMP
          };
          await db.ref(`users/${uid}`).set(profile);
          await db.ref(`usernames/${cleanUname}`).set(uid);
          return { ok: true };
        } catch (err) {
          return { ok: false, error: err?.message || "Couldn't create account" };
        }
      },
      async sendPasswordReset(input) {
        try {
          const auth = getAuth();
          const db = getDb();
          let email = (input || '').trim();
          if (!email) return { ok: false, error: 'Enter your username or email first' };
          if (!email.includes('@') && db) {
            const clean = email.replace(/^@/, '').toLowerCase();
            const uSnap = await db.ref(`usernames/${clean}`).once('value');
            if (uSnap.val()) {
              const eSnap = await db.ref(`users/${uSnap.val()}/email`).once('value');
              if (eSnap.val()) email = eSnap.val();
            }
          }
          await auth.sendPasswordResetEmail(email);
          return { ok: true, email };
        } catch (err) {
          return { ok: false, error: err?.message || 'Reset failed' };
        }
      },
      async signOut() {
        try {
          const db = getDb();
          if (db && currentUser?.uid) {
            await db.ref(`presence/${currentUser.uid}`).set({
              online: false,
              lastSeen: window.firebase.database.ServerValue.TIMESTAMP
            });
          }
          await getAuth()?.signOut();
          setCurrentUser(null);
          setNavRoute('MessagesList');
          setActivePeerId(null);
        } catch {}
      },

      // Search & Friend Requests
      async searchExactUsername(raw) {
        const clean = (raw || '').trim().replace(/^@/, '').toLowerCase();
        if (!clean) return null;
        try {
          const db = getDb();
          if (!db) return null;
          const snap = await db.ref(`usernames/${clean}`).once('value');
          if (snap.val()) {
            const foundUid = snap.val();
            watchUserUid(foundUid);
            return foundUid;
          }
          const qSnap = await db
            .ref('users')
            .orderByChild('username')
            .equalTo(clean)
            .limitToFirst(1)
            .once('value');
          const val = qSnap.val();
          if (val) {
            const firstUid = Object.keys(val)[0];
            watchUserUid(firstUid);
            return firstUid;
          }
        } catch {}
        return null;
      },
      async sendFollowRequest(targetUid) {
        if (!currentUser?.uid || !targetUid) return;
        const db = getDb();
        if (!db) return;
        const now = this.nowServerMs();
        await db.ref(`followReq/${targetUid}/${currentUser.uid}`).set(now);
        await db.ref(`followSent/${currentUser.uid}/${targetUid}`).set(now);
        showToast('Friend request sent');
      },
      async acceptFollowRequest(fromUid) {
        if (!currentUser?.uid || !fromUid) return;
        const db = getDb();
        if (!db) return;
        const myUid = currentUser.uid;
        await db.ref(`contacts/${myUid}/${fromUid}`).set(true);
        await db.ref(`contacts/${fromUid}/${myUid}`).set(true);
        await db.ref(`followReq/${myUid}/${fromUid}`).remove();
        await db.ref(`followSent/${fromUid}/${myUid}`).remove();
        showToast('Added to contacts');
      },
      async declineFollowRequest(fromUid) {
        if (!currentUser?.uid || !fromUid) return;
        const db = getDb();
        if (!db) return;
        await db.ref(`followReq/${currentUser.uid}/${fromUid}`).remove();
        await db.ref(`followSent/${fromUid}/${currentUser.uid}`).remove();
      },

      // Messaging & Conversations
      async sendMessage(peerId, text, options = {}) {
        if (!currentUser?.uid || !peerId) return;
        const db = getDb();
        const myUid = currentUser.uid;
        const cid = OrbiaConstants.chatId(myUid, peerId);
        const now = this.nowServerMs();
        const payload = {
          sender: myUid,
          text: text || '',
          timestamp: now,
          ...(options.photoDataUrl ? { th: options.photoDataUrl } : {}),
          ...(options.replyToMessage
            ? {
                replyTo: options.replyToMessage.key,
                replyText: OrbiaPreviewFormatter.cleanPreviewText(
                  options.replyToMessage.text || 'Photo'
                ),
                replySender: this.displayNameOf(options.replyToMessage.sender)
              }
            : {})
        };

        if (db) {
          const msgRef = db.ref(`chats/${cid}/messages`).push();
          await msgRef.set(payload);
          const preview = options.photoDataUrl && !text ? '📷 Photo' : text;
          const chatMeta = {
            lastMsg: preview,
            lastTime: now,
            lastSender: myUid
          };
          if (OrbiaConstants.isGroup(peerId)) {
            const members = Object.keys(groups[peerId]?.members || { [myUid]: 'admin' });
            await Promise.all(
              members.map((mUid) =>
                db
                  .ref(`userChats/${mUid}/${peerId}`)
                  .update({ ...chatMeta, name: groups[peerId]?.name || 'Group' })
              )
            );
          } else {
            await db.ref(`userChats/${myUid}/${peerId}`).update(chatMeta);
            await db.ref(`userChats/${peerId}/${myUid}`).update(chatMeta);
          }
        }
      },
      async sendVoiceNoteMessage(peerId, durationSec, barsCsv, base64Audio, replyToMessage = null) {
        if (!currentUser?.uid || !peerId) return;
        const db = getDb();
        const myUid = currentUser.uid;
        const cid = OrbiaConstants.chatId(myUid, peerId);
        const now = this.nowServerMs();
        const text = `${OrbiaConstants.AUDIO_MSG_PREFIX}${durationSec}|${barsCsv}`;
        if (db) {
          const msgRef = db.ref(`chats/${cid}/messages`).push();
          const msgKey = msgRef.key;
          if (base64Audio) {
            await db.ref(`chatAudio/${cid}/${msgKey}`).set({
              b64: base64Audio,
              dur: durationSec,
              sender: myUid,
              ts: now
            });
          }
          await msgRef.set({
            sender: myUid,
            text,
            timestamp: now,
            ...(replyToMessage
              ? {
                  replyTo: replyToMessage.key,
                  replyText: OrbiaPreviewFormatter.cleanPreviewText(replyToMessage.text || ''),
                  replySender: this.displayNameOf(replyToMessage.sender)
                }
              : {})
          });
          const chatMeta = { lastMsg: text, lastTime: now, lastSender: myUid };
          await db.ref(`userChats/${myUid}/${peerId}`).update(chatMeta);
          if (!OrbiaConstants.isGroup(peerId)) {
            await db.ref(`userChats/${peerId}/${myUid}`).update(chatMeta);
          }
        }
      },
      async fetchVoiceNoteBase64(cid, msgKey) {
        try {
          const db = getDb();
          if (!db) return null;
          const snap = await db.ref(`chatAudio/${cid}/${msgKey}`).once('value');
          const val = snap.val();
          return typeof val === 'string' ? val : val?.b64 || null;
        } catch {
          return null;
        }
      },
      async sendPollMessage(peerId, question, options = []) {
        const cleanOpts = options.map((o) => o.trim()).filter(Boolean);
        const text = `${OrbiaConstants.POLL_MSG_PREFIX}${question}|${cleanOpts.join('|')}`;
        await this.sendMessage(peerId, text);
      },
      async votePoll(peerId, msgKey, optionIdx) {
        if (!currentUser?.uid) return;
        const db = getDb();
        const cid = OrbiaConstants.chatId(currentUser.uid, peerId);
        await db?.ref(`chats/${cid}/messages/${msgKey}/pollVotes/${currentUser.uid}`).set(optionIdx);
      },
      async sendCallSummaryEvent(peerId, type, stateStr, durSec) {
        if (!currentUser?.uid) return;
        const text = `${OrbiaConstants.CALL_PREFIX}${JSON.stringify({
          type,
          caller: currentUser.uid,
          state: stateStr,
          dur: durSec
        })}`;
        await this.sendMessage(peerId, text);
      },
      async toggleReaction(peerId, msgKey, emoji) {
        if (!currentUser?.uid) return;
        const db = getDb();
        const myUid = currentUser.uid;
        const cid = OrbiaConstants.chatId(myUid, peerId);
        const ref = db?.ref(`chats/${cid}/messages/${msgKey}/reactions/${myUid}`);
        if (!ref) return;
        const snap = await ref.once('value');
        if (snap.val() === emoji) await ref.remove();
        else await ref.set(emoji);
      },
      async editMessage(peerId, msgKey, newText, previousRawText = '') {
        if (!currentUser?.uid) return;
        const db = getDb();
        const cid = OrbiaConstants.chatId(currentUser.uid, peerId);
        const now = this.nowServerMs();
        const msgRef = db?.ref(`chats/${cid}/messages/${msgKey}`);
        if (!msgRef) return;
        if (previousRawText) {
          await msgRef
            .child('editHistory')
            .push({ text: OrbiaPreviewFormatter.stripEffectTag(previousRawText), ts: now });
        }
        await msgRef.update({ text: newText, edited: true, editedAt: now });
      },
      async unsendMessage(peerId, msgKey) {
        if (!currentUser?.uid) return;
        const db = getDb();
        const cid = OrbiaConstants.chatId(currentUser.uid, peerId);
        await db?.ref(`chats/${cid}/messages/${msgKey}`).remove();
      },
      async deleteMessageForMe(peerId, msgKey) {
        if (!currentUser?.uid) return;
        const db = getDb();
        const cid = OrbiaConstants.chatId(currentUser.uid, peerId);
        await db?.ref(`chats/${cid}/messages/${msgKey}/deletedBy/${currentUser.uid}`).set(true);
      },
      async togglePinMessage(peerId, msgKey, pinned) {
        if (!currentUser?.uid) return;
        const db = getDb();
        const cid = OrbiaConstants.chatId(currentUser.uid, peerId);
        await db?.ref(`chats/${cid}/messages/${msgKey}/pinned`).set(Boolean(pinned));
      },
      setTypingStatus(peerId, isTyping) {
        if (!currentUser?.uid || !peerId) return;
        const db = getDb();
        const cid = OrbiaConstants.chatId(currentUser.uid, peerId);
        db?.ref(`chats/${cid}/typing/${currentUser.uid}`)
          .set(isTyping ? this.nowServerMs() : 0)
          .catch(() => {});
      },
      saveDraft(peerId, text) {
        setDrafts((prev) => {
          const next = { ...prev };
          if (text) next[peerId] = text;
          else delete next[peerId];
          writeLocalJson('orbia.drafts', next);
          return next;
        });
      },
      togglePinConversation(peerId) {
        let limitReached = false;
        setPinnedPeers((prev) => {
          if (prev.includes(peerId)) {
            const next = prev.filter((id) => id !== peerId);
            writeLocalJson('orbia.pinnedPeers', next);
            return next;
          }
          if (prev.length >= 9) {
            limitReached = true;
            return prev;
          }
          const next = [...prev, peerId];
          writeLocalJson('orbia.pinnedPeers', next);
          return next;
        });
        return { limitReached };
      },
      async setConversationMuted(peerId, muted) {
        if (!currentUser?.uid) return;
        await getDb()
          ?.ref(`userChats/${currentUser.uid}/${peerId}/muted`)
          .set(Boolean(muted));
      },
      async toggleConversationUnread(peerId, unread) {
        if (!currentUser?.uid) return;
        await getDb()
          ?.ref(`userChats/${currentUser.uid}/${peerId}/manualUnread`)
          .set(Boolean(unread));
      },
      async markAllConversationsRead() {
        if (!currentUser?.uid) return;
        const db = getDb();
        const now = this.nowServerMs();
        for (const pId of Object.keys(userChats || {})) {
          await db?.ref(`userChats/${currentUser.uid}/${pId}/readTs`).set(now);
          await db?.ref(`userChats/${currentUser.uid}/${pId}/manualUnread`).remove();
        }
      },
      async clearChatHistory(peerId) {
        if (!currentUser?.uid) return;
        const cid = OrbiaConstants.chatId(currentUser.uid, peerId);
        await getDb()?.ref(`chats/${cid}/messages`).remove();
        showToast('Chat history cleared');
      },
      async deleteConversation(peerId) {
        if (!currentUser?.uid) return;
        await getDb()?.ref(`userChats/${currentUser.uid}/${peerId}`).remove();
      },
      async toggleBlockUser(peerId) {
        if (!currentUser?.uid || !peerId) return;
        const db = getDb();
        const isCurrentlyBlocked = Boolean(blocked[peerId]);
        const ref = db?.ref(`blocked/${currentUser.uid}/${peerId}`);
        if (isCurrentlyBlocked) {
          await ref?.remove();
          showToast('Contact unblocked');
        } else {
          await ref?.set(true);
          showToast('Contact blocked');
        }
      },

      // Groups
      async createGroup(name, username, memberUids = [], photoDataUrl = null) {
        if (!currentUser?.uid) return { ok: false, error: 'Not signed in' };
        const db = getDb();
        const gid = `g_${Date.now()}`;
        const membersMap = { [currentUser.uid]: 'admin' };
        memberUids.forEach((u) => {
          membersMap[u] = 'member';
        });
        const gObj = {
          id: gid,
          name: name.trim(),
          username: (username || '').trim().replace(/^@/, '').toLowerCase(),
          owner: currentUser.uid,
          photo: photoDataUrl || null,
          members: membersMap,
          createdAt: this.nowServerMs()
        };
        await db?.ref(`groups/${gid}`).set(gObj);
        const now = this.nowServerMs();
        await Promise.all(
          Object.keys(membersMap).map((u) =>
            db?.ref(`userChats/${u}/${gid}`).set({
              name: gObj.name,
              lastMsg: 'Group created',
              lastTime: now,
              lastSender: currentUser.uid
            })
          )
        );
        return { ok: true, groupId: gid };
      },
      async updateGroupDetails(groupId, name, username, photoDataUrl) {
        const db = getDb();
        await db?.ref(`groups/${groupId}`).update({
          name: name.trim(),
          username: (username || '').trim().replace(/^@/, '').toLowerCase(),
          ...(photoDataUrl ? { photo: photoDataUrl } : {})
        });
        showToast('Group updated');
        return { ok: true };
      },
      async addFriendToGroup(groupId, targetUid) {
        const db = getDb();
        await db?.ref(`groups/${groupId}/members/${targetUid}`).set('member');
        await db?.ref(`userChats/${targetUid}/${groupId}`).update({
          name: groups[groupId]?.name || 'Group',
          lastMsg: 'Added to group',
          lastTime: this.nowServerMs()
        });
      },
      async setGroupMemberRole(groupId, targetUid, role) {
        await getDb()?.ref(`groups/${groupId}/members/${targetUid}`).set(role);
      },
      async removeGroupMember(groupId, targetUid) {
        const db = getDb();
        await db?.ref(`groups/${groupId}/members/${targetUid}`).remove();
        await db?.ref(`userChats/${targetUid}/${groupId}`).remove();
      },

      // Status Stories
      async postStatusStory(text, photoDataUrl = null, bgColor = '#0A84FF') {
        if (!currentUser?.uid) return;
        const db = getDb();
        const ref = db?.ref(`statuses/${currentUser.uid}`).push();
        await ref?.set({
          id: ref.key,
          uid: currentUser.uid,
          text: text || '',
          photo: photoDataUrl || null,
          bg: bgColor,
          ts: this.nowServerMs()
        });
        showToast('Status posted');
      },
      async markStatusStoryViewed(ownerUid, storyId) {
        if (!currentUser?.uid || !ownerUid || !storyId) return;
        await getDb()
          ?.ref(`statuses/${ownerUid}/${storyId}/views/${currentUser.uid}`)
          .set(this.nowServerMs());
      },
      async deleteStatusStory(storyId) {
        if (!currentUser?.uid || !storyId) return;
        await getDb()?.ref(`statuses/${currentUser.uid}/${storyId}`).remove();
      },

      // NFC / NameDrop Radar
      startNfcRadarPresence() {
        if (!currentUser?.uid || !getDb()) return;
        const db = getDb();
        const myUid = currentUser.uid;
        const writePulse = () => {
          db.ref(`nfcRadar/${myUid}`).set({
            uid: myUid,
            name: this.displayNameOf(myUid),
            username: currentUser.username || '',
            ts: this.nowServerMs()
          });
        };
        writePulse();
        clearInterval(nfcTimerRef.current);
        nfcTimerRef.current = setInterval(writePulse, OrbiaConstants.NFC_HEARTBEAT_MS);

        db.ref('nfcRadar').on('value', (snap) => {
          const map = snap.val() || {};
          setNfcRadarPeers(map);
          Object.keys(map).forEach(watchUserUid);
        });
      },
      stopNfcRadarPresence() {
        clearInterval(nfcTimerRef.current);
        if (currentUser?.uid) {
          getDb()?.ref(`nfcRadar/${currentUser.uid}`).remove().catch(() => {});
        }
      },
      async sendNfcConnectRequest(targetUid) {
        await this.sendFollowRequest(targetUid);
      },

      // Profile & Settings
      async updateMyProfileName(newName) {
        if (!currentUser?.uid || !newName.trim()) return;
        await getDb()?.ref(`users/${currentUser.uid}/name`).set(newName.trim());
        showToast('Name updated');
      },
      async updateMyProfilePhoto(dataUrl) {
        if (!currentUser?.uid || !dataUrl) return;
        await getDb()?.ref(`photos/${currentUser.uid}`).set(dataUrl);
        showToast('Profile photo updated');
      },
      async updateUsernameWithCooldown(newUsername) {
        if (!currentUser?.uid) return { ok: false, error: 'Not signed in' };
        const clean = (newUsername || '').trim().replace(/^@/, '').toLowerCase();
        if (!OrbiaConstants.USERNAME_REGEX.test(clean)) {
          return { ok: false, error: 'Invalid username format' };
        }
        const db = getDb();
        const taken = await db?.ref(`usernames/${clean}`).once('value');
        if (taken?.exists() && taken.val() !== currentUser.uid) {
          return { ok: false, error: 'Username is already taken' };
        }
        const oldUname = currentUser.username;
        if (oldUname) await db?.ref(`usernames/${oldUname}`).remove();
        await db?.ref(`usernames/${clean}`).set(currentUser.uid);
        await db?.ref(`users/${currentUser.uid}`).update({
          username: clean,
          lastUsernameChange: this.nowServerMs()
        });
        showToast('Username updated');
        return { ok: true };
      },
      setThemePref(pref) {
        localStorage.setItem('orbia.themePref', pref);
        setThemePrefState(pref);
      },
      setSoundEnabled(enabled) {
        localStorage.setItem('orbia.soundEnabled', String(Boolean(enabled)));
        setSoundEnabledState(Boolean(enabled));
      },
      setVibrateEnabled(enabled) {
        localStorage.setItem('orbia.vibrateEnabled', String(Boolean(enabled)));
        setVibrateEnabledState(Boolean(enabled));
      },
      setReadReceipts(enabled) {
        localStorage.setItem('orbia.readReceipts', String(Boolean(enabled)));
        setReadReceiptsEnabledState(Boolean(enabled));
      },
      setShowPreviews(enabled) {
        localStorage.setItem('orbia.showPreviews', String(Boolean(enabled)));
        setShowPreviewsState(Boolean(enabled));
      },
      updatePrivacySettings(partial) {
        setPrivacySettingsState((prev) => {
          const next = { ...prev, ...partial };
          writeLocalJson('orbia.privacySettings', next);
          if (currentUser?.uid) {
            getDb()?.ref(`users/${currentUser.uid}/privacy`).set(next).catch(() => {});
          }
          return next;
        });
      },
      setChatWallpaper(peerIdOrDefault, wallpaperId) {
        setChatWallpapers((prev) => {
          const next = { ...prev, [peerIdOrDefault || 'default']: wallpaperId };
          writeLocalJson('orbia.chatWallpapers', next);
          return next;
        });
        showToast('Wallpaper updated');
      },

      // Reports & Admin Panel
      async submitReport(targetType, targetId, peerUid, reason, details) {
        if (!currentUser?.uid) return;
        const ref = getDb()?.ref('reports').push();
        await ref?.set({
          id: ref.key,
          reporterUid: currentUser.uid,
          targetType,
          targetId,
          peerUid,
          reason,
          details: details || '',
          ts: this.nowServerMs()
        });
        showToast('Report submitted');
      },
      watchAllUsersForAdmin() {
        const db = getDb();
        if (!db) return;
        db.ref('users').on('value', (snap) => {
          const map = snap.val() || {};
          setUsers((prev) => ({ ...prev, ...map }));
        });
      },
      loadAdminReportsInbox() {
        const db = getDb();
        if (!db) return;
        db.ref('reports').on('value', (snap) => {
          const map = snap.val() || {};
          const list = Object.entries(map)
            .map(([id, r]) => ({ id, ...r }))
            .sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0));
          setAdminReports(list);
        });
      },
      async dismissAdminReport(reportId) {
        await getDb()?.ref(`reports/${reportId}`).remove();
      },
      async setUserVerifiedBadge(targetUid, verified) {
        await getDb()?.ref(`users/${targetUid}/verified`).set(Boolean(verified));
        await getDb()?.ref(`users/${targetUid}/badge`).set(Boolean(verified));
      },
      async setUserAdminRole(targetUid, isAdminRole) {
        if (isAdminRole) await getDb()?.ref(`admins/${targetUid}`).set(true);
        else await getDb()?.ref(`admins/${targetUid}`).remove();
      },
      async setUserDisabled(targetUid, disabled) {
        if (disabled) await getDb()?.ref(`disabledUsers/${targetUid}`).set(true);
        else await getDb()?.ref(`disabledUsers/${targetUid}`).remove();
      },
      async publishAppUpdate(versionName, downloadUrl, notes, forceUpdate) {
        await getDb()?.ref('appUpdate').set({
          versionName,
          downloadUrl,
          notes,
          forceUpdate: Boolean(forceUpdate),
          ts: this.nowServerMs()
        });
        showToast('App update published');
      },
      async clearAppUpdate() {
        await getDb()?.ref('appUpdate').remove();
        showToast('App update cleared');
      }
    };
  }, [
    currentUser,
    users,
    photos,
    presence,
    contacts,
    blocked,
    userChats,
    groups,
    typingMap
  ]);

  const isAdmin = useMemo(() => {
    if (!currentUser?.uid) return false;
    const uname = (currentUser.username || '').toLowerCase();
    return (
      Boolean(adminUids[currentUser.uid]) ||
      Boolean(currentUser.isAdmin) ||
      uname === 'admin' ||
      uname === 'hrithik' ||
      uname === 'orbia'
    );
  }, [currentUser, adminUids]);

  const isMyAccountDisabled = Boolean(
    currentUser?.uid && disabledUids[currentUser.uid]
  );

  const stateBundle = useMemo(
    () => ({
      currentUser,
      users,
      photos,
      presence,
      contacts,
      incomingRequests,
      sentRequests,
      blocked,
      userChats,
      groups,
      statuses,
      activeChatMessages,
      readReceipts,
      nfcRadarPeers,
      adminUids,
      disabledUids,
      adminReports,
      appUpdate,
      isAdmin,
      themePref,
      soundEnabled,
      vibrateEnabled,
      readReceiptsEnabled,
      showPreviews,
      privacySettings,
      pinnedPeers,
      drafts,
      chatWallpapers
    }),
    [
      currentUser,
      users,
      photos,
      presence,
      contacts,
      incomingRequests,
      sentRequests,
      blocked,
      userChats,
      groups,
      statuses,
      activeChatMessages,
      readReceipts,
      nfcRadarPeers,
      adminUids,
      disabledUids,
      adminReports,
      appUpdate,
      isAdmin,
      themePref,
      soundEnabled,
      vibrateEnabled,
      readReceiptsEnabled,
      showPreviews,
      privacySettings,
      pinnedPeers,
      drafts,
      chatWallpapers
    ]
  );

  const triggerPickImageDataUrl = (cb) => {
    genericFileCallbackRef.current = cb;
    genericFileInputRef.current?.click();
  };

  if (authInitializing) {
    return (
      <div
        style={{
          width: '100%',
          height: '100dvh',
          background: 'var(--bg)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
      />
    );
  }

  if (!currentUser) {
    return <AuthScreen repository={repository} />;
  }

  if (isMyAccountDisabled) {
    return <DisabledAccountScreen onSignOut={() => repository.signOut()} />;
  }

  return (
    <div className="orbia-nav-stage">
      {/* Shared Hidden Image Picker for Profile / Group / Status Photos */}
      <input
        ref={genericFileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file && genericFileCallbackRef.current) {
            const reader = new FileReader();
            reader.onload = () => {
              genericFileCallbackRef.current?.(String(reader.result || ''));
              genericFileCallbackRef.current = null;
            };
            reader.readAsDataURL(file);
          }
          e.target.value = '';
        }}
      />

      {/* Minimized Call Top Bar when outside MessagesList */}
      {callSession.state !== 'IDLE' &&
        callSession.state !== 'ENDED' &&
        callSession.isMinimized &&
        navRoute !== 'MessagesList' && (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 120 }}>
            <MiniCallTopBar
              peerName={repository.displayNameOf(callSession.peerUid)}
              durationSec={callSession.durationSec}
              isVideo={callSession.isVideo}
              onReturnToCall={() =>
                setCallSession((prev) => ({ ...prev, isMinimized: false }))
              }
              onEndCall={() => callManager.endActiveCall()}
            />
          </div>
        )}

      {/* Primary Navigation Host (MessagesList -> Conversation -> Details -> AdminPanel) */}
      <div className="orbia-screen-layer">
        {navRoute === 'MessagesList' && (
          <MessagesListScreen
            repository={repository}
            state={stateBundle}
            activeCallSession={callSession}
            onReturnToActiveCall={() =>
              setCallSession((prev) => ({ ...prev, isMinimized: false }))
            }
            onOpenConversation={(peerId) => {
              setActivePeerId(peerId);
              setNavRoute('Conversation');
            }}
            onOpenNewMessage={() => {
              setNewMessageGroupMode(false);
              setShowNewMessageSheet(true);
            }}
            onOpenNewGroup={() => {
              setNewMessageGroupMode(true);
              setShowNewMessageSheet(true);
            }}
            onOpenNameDrop={() => {
              setNameDropInitialUid(null);
              setShowNameDropModal(true);
            }}
            onOpenSettings={() => setShowSettingsSheet(true)}
            onOpenAdminPanel={() => setNavRoute('AdminPanel')}
            onOpenStatusViewer={(ownerUid) => setStatusViewerOwnerUid(ownerUid)}
            onOpenPostStatus={() => setShowStatusComposer(true)}
            onOpenReport={(type, id, pUid) =>
              setReportSheetState({ targetType: type, targetId: id, peerUid: pUid })
            }
          />
        )}

        {navRoute === 'Conversation' && activePeerId && (
          <ConversationScreen
            peerId={activePeerId}
            repository={repository}
            state={stateBundle}
            onBack={() => setNavRoute('MessagesList')}
            onOpenDetails={() => setNavRoute('Details')}
            onStartAudioCall={() => callManager.startOutgoingCall(activePeerId, false)}
            onStartVideoCall={() => callManager.startOutgoingCall(activePeerId, true)}
            onOpenPhotoViewer={(url) =>
              setPhotoViewerState({
                photoDataUrl: url,
                title: repository.displayNameOf(activePeerId)
              })
            }
            onOpenReport={(type, id, pUid) =>
              setReportSheetState({ targetType: type, targetId: id, peerUid: pUid })
            }
            onSwitchConversation={(nextPeerId) => {
              setActivePeerId(nextPeerId);
              setNavRoute('Conversation');
            }}
          />
        )}

        {navRoute === 'Details' && activePeerId && (
          <DetailsScreen
            peerId={activePeerId}
            repository={repository}
            state={stateBundle}
            onBack={() => setNavRoute('Conversation')}
            onStartAudioCall={() => callManager.startOutgoingCall(activePeerId, false)}
            onStartVideoCall={() => callManager.startOutgoingCall(activePeerId, true)}
            onOpenPhotoViewer={(url) =>
              setPhotoViewerState({
                photoDataUrl: url,
                title: repository.displayNameOf(activePeerId)
              })
            }
            onPickImage={(cb) => triggerPickImageDataUrl(cb)}
            onOpenReport={() =>
              setReportSheetState({
                targetType: OrbiaConstants.isGroup(activePeerId) ? 'group' : 'user',
                targetId: activePeerId,
                peerUid: activePeerId
              })
            }
            onConversationDeletedOrLeft={() => {
              setActivePeerId(null);
              setNavRoute('MessagesList');
            }}
          />
        )}

        {navRoute === 'AdminPanel' && (
          <AdminPanelScreen
            repository={repository}
            state={stateBundle}
            onClose={() => setNavRoute('MessagesList')}
          />
        )}
      </div>

      {/* Modal Sheets & Full-Screen Overlays */}
      {showNewMessageSheet && (
        <NewMessageSheet
          repository={repository}
          state={stateBundle}
          initialGroupMode={newMessageGroupMode}
          onPickGroupPhoto={(cb) => triggerPickImageDataUrl(cb)}
          onOpenConversation={(peerId) => {
            setShowNewMessageSheet(false);
            setActivePeerId(peerId);
            setNavRoute('Conversation');
          }}
          onDismiss={() => setShowNewMessageSheet(false)}
        />
      )}

      {showNameDropModal && (
        <NameDropScreen
          repository={repository}
          state={stateBundle}
          initialDiscoveredPeerUid={nameDropInitialUid}
          onOpenConversation={(peerId) => {
            setShowNameDropModal(false);
            setActivePeerId(peerId);
            setNavRoute('Conversation');
          }}
          onDismiss={() => setShowNameDropModal(false)}
        />
      )}

      {showSettingsSheet && (
        <SettingsSheet
          repository={repository}
          state={stateBundle}
          onPickProfilePhoto={() =>
            triggerPickImageDataUrl((url) => repository.updateMyProfilePhoto(url))
          }
          onOpenPostStatus={() => {
            setShowSettingsSheet(false);
            setShowStatusComposer(true);
          }}
          onOpenAdminPanel={() => {
            setShowSettingsSheet(false);
            setNavRoute('AdminPanel');
          }}
          onDismiss={() => setShowSettingsSheet(false)}
        />
      )}

      {statusViewerOwnerUid && (
        <StatusStoryViewerModal
          ownerUid={statusViewerOwnerUid}
          repository={repository}
          state={stateBundle}
          onOpenNewComposer={() => {
            setStatusViewerOwnerUid(null);
            setShowStatusComposer(true);
          }}
          onDismiss={() => setStatusViewerOwnerUid(null)}
        />
      )}

      {showStatusComposer && (
        <StatusStoryComposerModal
          repository={repository}
          onPickPhoto={(cb) => triggerPickImageDataUrl(cb)}
          onDismiss={() => setShowStatusComposer(false)}
        />
      )}

      {photoViewerState && (
        <PhotoViewerOverlay
          photoDataUrl={photoViewerState.photoDataUrl}
          title={photoViewerState.title}
          onDismiss={() => setPhotoViewerState(null)}
        />
      )}

      {reportSheetState && (
        <ReportSheet
          targetType={reportSheetState.targetType}
          targetId={reportSheetState.targetId}
          peerUid={reportSheetState.peerUid}
          repository={repository}
          state={stateBundle}
          onDismiss={() => setReportSheetState(null)}
        />
      )}

      {/* Full-Screen Call Overlay */}
      {callSession.state !== 'IDLE' &&
        callSession.state !== 'ENDED' &&
        !callSession.isMinimized && (
          <FullScreenCallOverlay
            session={callSession}
            peerName={repository.displayNameOf(callSession.peerUid)}
            peerPhotoDataUrl={photos[callSession.peerUid]}
            isVerified={Boolean(
              users[callSession.peerUid]?.verified || users[callSession.peerUid]?.badge
            )}
            callManager={callManager}
            onAccept={() => callManager.acceptIncomingCall()}
            onDecline={() => callManager.declineIncomingCall()}
            onEnd={() => callManager.endActiveCall()}
            onOpenChat={() => {
              const pUid = callSession.peerUid;
              setCallSession((prev) => ({ ...prev, isMinimized: true }));
              if (pUid) {
                setActivePeerId(pUid);
                setNavRoute('Conversation');
              }
            }}
            onMinimize={() =>
              setCallSession((prev) => ({ ...prev, isMinimized: true }))
            }
            onRedial={() =>
              callManager.startOutgoingCall(callSession.peerUid, callSession.isVideo)
            }
          />
        )}

      {/* Call Permission Denial Alert */}
      {callPermissionDenial && (
        <CallPermissionAlertOverlay
          title={callPermissionDenial.title}
          message={callPermissionDenial.message}
          onNotNow={() => setCallPermissionDenial(null)}
          onOpenSettings={() => setCallPermissionDenial(null)}
        />
      )}

      {/* Force App Update Blocking Modal */}
      {appUpdate && appUpdate.forceUpdate && (
        <ForceAppUpdateModal updateInfo={appUpdate} />
      )}

      {/* Floating Glass Banner Toast */}
      {toastMessage && (
        <div
          className="orbia-glass-surface"
          style={{
            position: 'fixed',
            top: '14px',
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '10px 18px',
            borderRadius: '999px',
            zIndex: 200,
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)'
          }}
        >
          <span className="orbia-footnote" style={{ fontWeight: 600 }}>
            {toastMessage}
          </span>
        </div>
      )}
    </div>
  );
}
