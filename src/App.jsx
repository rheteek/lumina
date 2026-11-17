import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ensureFirebaseLoaded } from './firebaseConfig.js';
import {
  OrbiaIcon,
  OrbiaHaptics,
  OrbiaSounds,
  OrbiaConstants,
  OrbiaClock,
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

function attachSetCompat(obj) {
  const copy = { ...(obj || {}) };
  Object.defineProperty(copy, 'has', {
    value: (k) => Boolean(copy[k]),
    enumerable: false,
    configurable: true
  });
  return copy;
}

const DEFAULT_STUN_ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
  { urls: 'stun:stun4.l.google.com:19302' }
];

/* ═══════════════════════════════════════════════════════════════════════════
   2. MAIN APP HOST (Exact 1:1 port of MainActivity.kt + StealthRepository.kt + WebRtcCallManager.kt)
   ═══════════════════════════════════════════════════════════════════════════ */

export default function App() {
  const [firebaseReady, setFirebaseReady] = useState(false);

  // Core reactive state matching StealthRepository.kt StateFlows
  const [currentUser, setCurrentUser] = useState(() =>
    readLocalJson('orbia.cachedCurrentUser', null)
  );
  const [authInitializing, setAuthInitializing] = useState(
    () => !readLocalJson('orbia.cachedCurrentUser', null)
  );
  const [users, setUsers] = useState(() => readLocalJson('orbia.cachedUsers', {}));
  const [photos, setPhotos] = useState(() => readLocalJson('orbia.cachedPhotos', {}));
  const [presence, setPresence] = useState({});
  const [contacts, setContacts] = useState(() => readLocalJson('orbia.cachedContacts', {}));
  const [incomingRequests, setIncomingRequests] = useState({});
  const [sentRequests, setSentRequests] = useState(() => attachSetCompat({}));
  const [blocked, setBlocked] = useState({});
  const [clearedChats, setClearedChats] = useState({});
  const [userChats, setUserChats] = useState(() => readLocalJson('orbia.cachedUserChats', {}));
  const [groups, setGroups] = useState(() => readLocalJson('orbia.cachedGroups', {}));
  const [statuses, setStatuses] = useState({});
  const [activeChatMessages, setActiveChatMessages] = useState([]);
  const [activePinnedMessage, setActivePinnedMessage] = useState(null);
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
      lastSeenVisibility: 'everyone',
      photoVisibility: 'everyone',
      emailVisibility: 'everyone',
      autoDelete24h: false
    })
  );
  const [peerPrivacy, setPeerPrivacy] = useState({});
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
    cid: '',
    peerUid: '',
    isVideo: false,
    isIncoming: false,
    isMicMuted: false,
    isSpeakerOn: false,
    isCameraEnabled: true,
    isMinimized: false,
    durationSec: 0,
    remoteOffer: null
  });
  const [callPermissionDenial, setCallPermissionDenial] = useState(null);

  const serverOffsetRef = useRef(0);
  const privacyRef = useRef(null);
  privacyRef.current = privacySettings;
  const navPrevDepthRef = useRef(0);
  const NAV_DEPTH = { MessagesList: 0, Conversation: 1, AdminPanel: 1, Details: 2 };
  const navDepth = NAV_DEPTH[navRoute] ?? 1;
  const navIsPop = navDepth < navPrevDepthRef.current;
  useEffect(() => {
    navPrevDepthRef.current = navDepth;
  }, [navDepth]);
  const watchedUserUidsRef = useRef(new Set());
  const watchedGroupIdsRef = useRef(new Set());
  const watchedCallPeersRef = useRef(new Set());
  const handledCallIdsRef = useRef(new Set());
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
    OrbiaSounds.preload();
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
    if (!uid) return;
    if (OrbiaConstants.isGroup(uid)) {
      watchGroupId(uid);
      return;
    }
    if (watchedUserUidsRef.current.has(uid)) return;
    if (!window.firebase?.database) return;
    watchedUserUidsRef.current.add(uid);
    const db = window.firebase.database();

    db.ref(`users/${uid}`).on('value', (snap) => {
      const val = snap.val();
      if (val) {
        setUsers((prev) => {
          const next = { ...prev, [uid]: { uid, ...val } };
          writeLocalJson('orbia.cachedUsers', next);
          return next;
        });
        if (val.privacy && typeof val.privacy === 'object') {
          setPeerPrivacy((prev) => ({
            ...prev,
            [uid]: {
              lastSeenVisibility: val.privacy.lastSeenVisibility || 'everyone',
              photoVisibility: val.privacy.photoVisibility || 'everyone',
              emailVisibility: val.privacy.emailVisibility || 'everyone',
              autoDelete24h: Boolean(val.privacy.autoDelete24h)
            }
          }));
        }
      }
    });

    db.ref(`photos/${uid}`).on('value', (snap) => {
      const val = snap.val();
      const photoUrl = typeof val === 'string' ? val : val?.dataUrl || val?.photo || null;
      setPhotos((prev) => {
        const next = { ...prev };
        if (photoUrl) next[uid] = photoUrl;
        else delete next[uid];
        return next;
      });
    });

    db.ref(`presence/${uid}`).on('value', (snap) => {
      const val = snap.val();
      if (val) {
        setPresence((prev) => ({ ...prev, [uid]: val }));
      }
    });
  };

  const watchGroupId = (gid) => {
    if (!gid || !OrbiaConstants.isGroup(gid) || watchedGroupIdsRef.current.has(gid)) return;
    if (!window.firebase?.database) return;
    watchedGroupIdsRef.current.add(gid);
    const db = window.firebase.database();

    db.ref(`groups/${gid}`).on('value', (gSnap) => {
      const gVal = gSnap.val();
      if (gVal) {
        if (gVal.photo) {
          setPhotos((prev) => ({ ...prev, [gid]: gVal.photo }));
        }
        setGroups((prev) => {
          const next = { ...prev, [gid]: { id: gid, ...gVal } };
          writeLocalJson('orbia.cachedGroups', next);
          return next;
        });
        Object.keys(gVal.members || {}).forEach(watchUserUid);
      }
    });
  };

  // Watch incoming calls under chats/{cid}/calls (exact match with WebRtcCallManager.kt)
  const watchPeerCalls = (myUid, peerUid) => {
    if (!myUid || !peerUid || OrbiaConstants.isGroup(peerUid)) return;
    const key = `${myUid}_${peerUid}`;
    if (watchedCallPeersRef.current.has(key)) return;
    if (!window.firebase?.database) return;
    watchedCallPeersRef.current.add(key);
    const db = window.firebase.database();
    const cid = OrbiaConstants.chatId(myUid, peerUid);

    const handleCallSnap = (snap) => {
      const callId = snap.key;
      const val = snap.val();
      if (!callId || !val) return;
      const callerUid = val.callerUid || val.caller || val.from || peerUid;
      const calleeUid = val.calleeUid || (callerUid !== myUid ? myUid : '');
      const status = val.status || val.state || '';
      const createdAt = Number(val.createdAt || val.ts || 0);
      if (callerUid === myUid || calleeUid !== myUid || status !== 'ringing') return;
      const now = Date.now() + serverOffsetRef.current;
      if (createdAt > 0 && Math.abs(now - createdAt) > 90000) return;
      if (handledCallIdsRef.current.has(callId)) return;
      handledCallIdsRef.current.add(callId);

      watchUserUid(callerUid);
      const isVid = Boolean(val.isVideo || val.type === 'video');
      setCallSession((prev) => {
        if (prev.state !== 'IDLE' && prev.state !== 'ENDED') return prev;
        OrbiaSounds.startIncomingRingtone();
        return {
          state: 'INCOMING_RINGING',
          callId,
          cid,
          peerUid: callerUid,
          isVideo: isVid,
          isIncoming: true,
          isMicMuted: false,
          isSpeakerOn: isVid,
          isCameraEnabled: isVid,
          isMinimized: false,
          durationSec: 0,
          remoteOffer: val.offer || null
        };
      });
    };

    const callsRef = db.ref(`chats/${cid}/calls`).limitToLast(5);
    callsRef.on('child_added', handleCallSnap);
    callsRef.on('child_changed', handleCallSnap);
  };

  // Trigger Vercel /api/notify for closed-app FCM push notifications (matching StealthRepository.kt)
  const triggerPushNotification = async ({
    type = 'message',
    recipientUid = '',
    groupId = '',
    cid = '',
    callId = '',
    isVideo = false,
    text = '',
    messageKey = ''
  }) => {
    try {
      const fbUser = window.firebase?.auth?.()?.currentUser;
      if (!fbUser) return;
      const idToken = await fbUser.getIdToken(false);
      if (!idToken) return;
      const senderName =
        currentUser?.name || currentUser?.displayName || fbUser.displayName || 'Stealth';
      await fetch('/api/notify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`
        },
        body: JSON.stringify({
          type,
          recipientUid,
          groupId,
          cid,
          callId,
          isVideo,
          senderName,
          text,
          messageKey
        })
      });
    } catch {}
  };

  // Firebase Auth & Core Realtime Listeners
  useEffect(() => {
    if (!firebaseReady || !window.firebase?.auth) {
      setAuthInitializing(false);
      return;
    }
    const auth = window.firebase.auth();
    const db = window.firebase.database();

    // Statuses are kept raw and re-filtered against SERVER time. Filtering only once when the snapshot arrives
    // dropped statuses for good if the snapshot came before the server offset was known, and never removed
    // statuses that expired while the app stayed open.
    let rawStatuses = {};
    let statusTicker = null;
    let lastStatusSig = '';
    const rebuildStatuses = (force) => {
      const now = Date.now() + serverOffsetRef.current;
      const cutoff = now - OrbiaConstants.EXPIRY_24H_MS;
      const nextStatuses = {};
      for (const [ownerUid, userBucket] of Object.entries(rawStatuses)) {
        if (!userBucket || typeof userBucket !== 'object') continue;
        const arr = [];
        for (const [stId, stObj] of Object.entries(userBucket)) {
          if (!stObj || typeof stObj !== 'object') continue;
          const ts = Number(stObj.ts || stObj.timestamp || 0);
          if (ts < cutoff) continue;
          const mediaUrl = stObj.mediaDataUrl || stObj.photo || null;
          const bgHex = stObj.bgColor || stObj.bg || '#0A84FF';
          const viewersMap = stObj.viewers || stObj.views || {};
          arr.push({
            ...stObj,
            id: stObj.id || stId,
            uid: ownerUid,
            text: stObj.text || '',
            mediaDataUrl: mediaUrl,
            photo: mediaUrl,
            bgColor: bgHex,
            bg: bgHex,
            ts,
            viewers: viewersMap,
            views: viewersMap
          });
        }
        if (arr.length > 0) {
          arr.sort((a, b) => a.ts - b.ts);
          nextStatuses[ownerUid] = arr;
          watchUserUid(ownerUid);
        }
      }
      const sig = Object.entries(nextStatuses)
        .map(([uid, list]) => `${uid}:${list.map((x) => x.id).join(',')}`)
        .join('|');
      if (force || sig !== lastStatusSig) {
        lastStatusSig = sig;
        setStatuses(nextStatuses);
      }
    };

    const offsetRef = db.ref('.info/serverTimeOffset');
    offsetRef.on('value', (snap) => {
      serverOffsetRef.current = Number(snap.val() || 0);
      OrbiaClock.setOffset(serverOffsetRef.current);
      rebuildStatuses(true);
    });

    const unsubAuth = auth.onAuthStateChanged((fbUser) => {
      if (!fbUser) {
        setCurrentUser(null);
        writeLocalJson('orbia.cachedCurrentUser', null);
        setAuthInitializing(false);
        return;
      }
      const uid = fbUser.uid;
      const initialUser = {
        uid,
        email: fbUser.email || '',
        name: fbUser.displayName || (fbUser.email || 'User').split('@')[0],
        displayName: fbUser.displayName || (fbUser.email || 'User').split('@')[0]
      };
      setCurrentUser((prev) => {
        const merged = { ...(prev || {}), ...initialUser };
        writeLocalJson('orbia.cachedCurrentUser', merged);
        return merged;
      });
      setAuthInitializing(false);
      db.ref(`users/${uid}/name`).once('value').then((nSnap) => {
        if (!nSnap.val() && initialUser.name) {
          db.ref(`users/${uid}/name`).set(initialUser.name).catch(() => {});
        }
      }).catch(() => {});
      watchUserUid(uid);

      // Presence heartbeat (presence/{uid} + presencePub/{uid})
      const myPresRef = db.ref(`presence/${uid}`);
      const myPubPresRef = db.ref(`presencePub/${uid}`);
      const updateMyPres = (online) => {
        const payload = {
          online,
          lastSeen: window.firebase.database.ServerValue.TIMESTAMP
        };
        myPresRef.set(payload).catch(() => {});
        myPubPresRef.set(payload).catch(() => {});
      };
      updateMyPres(true);
      try {
        const offPayload = {
          online: false,
          lastSeen: window.firebase.database.ServerValue.TIMESTAMP
        };
        myPresRef.onDisconnect().set(offPayload);
        myPubPresRef.onDisconnect().set(offPayload);
      } catch {}

      const hbInterval = setInterval(
        () => updateMyPres(true),
        OrbiaConstants.PRESENCE_HEARTBEAT_MS
      );

      // Listen to user's own profile
      db.ref(`users/${uid}`).on('value', (snap) => {
        const val = snap.val() || {};
        setCurrentUser((prev) => {
          if (!prev) return null;
          const next = {
            ...prev,
            ...val,
            uid,
            name: val.name || val.displayName || prev.name || prev.displayName,
            displayName: val.name || val.displayName || prev.displayName
          };
          writeLocalJson('orbia.cachedCurrentUser', next);
          return next;
        });
      });

      // Settings: clearedChats, chatBgs, privacy (matching StealthRepository.kt L539-L590)
      db.ref(`settings/${uid}/clearedChats`).on('value', (snap) => {
        setClearedChats(snap.val() || {});
      });

      db.ref(`settings/${uid}/chatBgs`).on('value', (snap) => {
        const val = snap.val();
        if (val && typeof val === 'object') {
          setChatWallpapers((prev) => {
            const next = { ...prev, ...val };
            writeLocalJson('orbia.chatWallpapers', next);
            return next;
          });
        }
      });

      db.ref(`settings/${uid}/privacy`).on('value', (snap) => {
        const val = snap.val();
        if (val && typeof val === 'object') {
          setPrivacySettingsState((prev) => {
            const next = { ...prev, ...val };
            writeLocalJson('orbia.privacySettings', next);
            return next;
          });
        }
      });

      // Contacts
      db.ref(`contacts/${uid}`).on('value', (snap) => {
        const map = snap.val() || {};
        setContacts(map);
        writeLocalJson('orbia.cachedContacts', map);
        Object.keys(map).forEach((peerId) => {
          watchUserUid(peerId);
          watchPeerCalls(uid, peerId);
        });
      });

      // Friend Requests: requests/{uid} (Kotlin + database.rules.json)
      db.ref(`requests/${uid}`).on('value', (snap) => {
        const raw = snap.val() || {};
        const pendingMap = {};
        for (const [fromUid, rVal] of Object.entries(raw)) {
          if (!rVal) continue;
          const status = typeof rVal === 'object' ? rVal.status || 'pending' : 'pending';
          if (status === 'pending') {
            pendingMap[fromUid] = rVal;
            watchUserUid(fromUid);
          }
        }
        setIncomingRequests(pendingMap);
      });

      // Blocks: blocks/{uid} (Kotlin + database.rules.json)
      db.ref(`blocks/${uid}`).on('value', (snap) => {
        setBlocked(snap.val() || {});
      });

      // UserChats: normalize both Kotlin (last, ts, from, unread, pinned) and React (lastMsg, lastTime, lastSender)
      db.ref(`userChats/${uid}`).on('value', (snap) => {
        const raw = snap.val() || {};
        const normalized = {};
        for (const [peerId, entry] of Object.entries(raw)) {
          if (!entry || typeof entry !== 'object') continue;
          const lastText = entry.last ?? entry.lastMsg ?? '';
          const tsVal = Number(entry.ts || entry.lastTime || 0);
          const fromVal = entry.from || entry.lastSender || '';
          normalized[peerId] = {
            ...entry,
            peerId,
            last: lastText,
            lastMsg: lastText,
            ts: tsVal,
            lastTime: tsVal,
            from: fromVal,
            lastSender: fromVal,
            unread: Number(entry.unread || 0),
            pinned: Boolean(entry.pinned),
            muted: Boolean(entry.muted)
          };
          if (OrbiaConstants.isGroup(peerId)) {
            watchGroupId(peerId);
          } else {
            watchUserUid(peerId);
            watchPeerCalls(uid, peerId);
          }
        }
        setUserChats(normalized);
        writeLocalJson('orbia.cachedUserChats', normalized);
      });

      // 24h Statuses: normalize each owner bucket as a sorted Array so both StatusStoryViewerModal and MessagesListScreen work
      db.ref('statuses').on('value', (snap) => {
        rawStatuses = snap.val() || {};
        rebuildStatuses(true);
        if (!statusTicker) statusTicker = setInterval(() => rebuildStatuses(false), 60000);
      });

      // Admins & Disabled accounts (disabled/{uid} per database.rules.json)
      db.ref('admins').on('value', (snap) => {
        setAdminUids(snap.val() || {});
      });

      db.ref('disabled').on('value', (snap) => {
        setDisabledUids(snap.val() || {});
      });

      // App Update banner/modal: normalize force / forceUpdate and apkUrl / downloadUrl
      db.ref('appUpdate').on('value', (snap) => {
        const val = snap.val();
        if (!val) {
          setAppUpdate(null);
          return;
        }
        setAppUpdate({
          ...val,
          versionName: val.versionName || '',
          apkUrl: val.apkUrl || val.downloadUrl || '',
          downloadUrl: val.downloadUrl || val.apkUrl || '',
          force: Boolean(val.force || val.forceUpdate),
          forceUpdate: Boolean(val.forceUpdate || val.force)
        });
      });

      return () => clearInterval(hbInterval);
    });

    return () => {
      unsubAuth && unsubAuth();
      if (statusTicker) clearInterval(statusTicker);
    };
  }, [firebaseReady]);

  // Active Conversation Realtime Listeners (messages, pinnedMsg, active, typing)
  useEffect(() => {
    activeChatUnsubsRef.current.forEach((fn) => {
      try {
        fn();
      } catch {}
    });
    activeChatUnsubsRef.current = [];

    if (!currentUser?.uid || !activePeerId || !window.firebase?.database) {
      setActiveChatMessages([]);
      setActivePinnedMessage(null);
      return;
    }

    const myUid = currentUser.uid;
    const isGrp = OrbiaConstants.isGroup(activePeerId);
    const cid = OrbiaConstants.chatId(myUid, activePeerId);
    const db = window.firebase.database();

    watchUserUid(activePeerId);

    // Reset unread count in userChats
    db.ref(`userChats/${myUid}/${activePeerId}/unread`).set(0).catch(() => {});
    db.ref(`userChats/${myUid}/${activePeerId}/manualUnread`).remove().catch(() => {});

    // Mark active in chat with onDisconnect cleanup (chats/{cid}/active/{myUid})
    const myActiveRef = db.ref(`chats/${cid}/active/${myUid}`);
    try {
      myActiveRef.onDisconnect().remove();
    } catch {}
    myActiveRef.set(window.firebase.database.ServerValue.TIMESTAMP).catch(() => {});

    // Watch pinned message (chats/{cid}/pinnedMsg)
    const pinRef = db.ref(`chats/${cid}/pinnedMsg`);
    const onPin = (snap) => {
      const val = snap.val();
      const clrAt = Number(clearedChats?.[activePeerId] || 0);
      if (val && val.text && (!clrAt || !val.ts || Number(val.ts) > clrAt)) {
        setActivePinnedMessage(val);
      } else {
        setActivePinnedMessage(null);
      }
    };
    pinRef.on('value', onPin);

    // Watch peer active & peer unread for Read Receipts in 1:1 chats
    let peerActRef = null;
    let peerUnreadRef = null;
    let onPeerAct = null;
    let onPeerUnread = null;

    if (!isGrp) {
      peerActRef = db.ref(`chats/${cid}/active/${activePeerId}`);
      onPeerAct = (snap) => {
        if (snap.exists() && snap.val()) {
          const now = Date.now() + serverOffsetRef.current;
          setReadReceipts((prev) => ({
            ...prev,
            [cid]: { ...(prev[cid] || {}), [activePeerId]: now }
          }));
        }
      };
      peerActRef.on('value', onPeerAct);

      peerUnreadRef = db.ref(`userChats/${activePeerId}/${myUid}/unread`);
      onPeerUnread = (snap) => {
        const unreadVal = Number(snap.val() || 0);
        if (unreadVal === 0) {
          const now = Date.now() + serverOffsetRef.current;
          setReadReceipts((prev) => ({
            ...prev,
            [cid]: { ...(prev[cid] || {}), [activePeerId]: now }
          }));
        }
      };
      peerUnreadRef.on('value', onPeerUnread);
    }

    // Watch messages (chats/{cid}/messages)
    const msgsRef = db.ref(`chats/${cid}/messages`).limitToLast(120);
    let lastMsgsSnap = null;
    const onMsgs = (snap, fromTimer = false) => {
      lastMsgsSnap = snap;
      const raw = snap.val() || {};
      const clrAt = Number(clearedChats?.[activePeerId] || 0);
      const nowSrv = Date.now() + serverOffsetRef.current;
      const autoDelete = Boolean(privacyRef.current?.autoDelete24h);
      const list = [];

      for (const [key, m] of Object.entries(raw)) {
        if (!m || typeof m !== 'object') continue;
        if (m.del === true) continue;
        const ts = Number(m.timestamp || m.ts || 0);
        if (clrAt > 0 && ts > 0 && ts <= clrAt + 1200) continue;
        // "Auto-Delete Messages (24h)": remove anything older than 24h by SERVER time (same rule as the Android app)
        if (autoDelete && ts > 0 && nowSrv - ts > OrbiaConstants.EXPIRY_24H_MS) {
          db.ref(`chats/${cid}/messages/${key}`).remove().catch(() => {});
          db.ref(`chatAudio/${cid}/${key}`).remove().catch(() => {});
          continue;
        }

        const senderUid = m.uid || m.sender || '';
        const editsList = Array.isArray(m.edits)
          ? m.edits
          : m.edits && typeof m.edits === 'object'
          ? Object.values(m.edits)
          : m.editHistory && typeof m.editHistory === 'object'
          ? Object.values(m.editHistory)
          : [];
        editsList.sort((a, b) => Number(a?.ts || 0) - Number(b?.ts || 0));

        list.push({
          ...m,
          key,
          uid: senderUid,
          sender: senderUid,
          timestamp: ts,
          edits: editsList,
          replyText:
            m.replyText ||
            m.replyToObj?.text ||
            (typeof m.replyTo === 'object' ? m.replyTo?.text : null) ||
            null,
          replyUid:
            m.replyUid ||
            m.replyToObj?.uid ||
            (typeof m.replyTo === 'object' ? m.replyTo?.uid : null) ||
            null
        });
      }

      list.sort((a, b) => a.timestamp - b.timestamp);
      setActiveChatMessages(list);

      if (!fromTimer) {
        db.ref(`userChats/${myUid}/${activePeerId}/unread`).set(0).catch(() => {});
      }
    };
    msgsRef.on('value', onMsgs);
    // Re-check every 5 minutes so a chat that stays open also expires messages on time
    const autoDeleteTimer = setInterval(() => {
      if (lastMsgsSnap && privacyRef.current?.autoDelete24h) onMsgs(lastMsgsSnap, true);
    }, 5 * 60 * 1000);

    const typingRef = db.ref(`chats/${cid}/typing`);
    const onTyping = (snap) => {
      const val = snap.val() || {};
      setTypingMap((prev) => ({ ...prev, [cid]: val }));
    };
    typingRef.on('value', onTyping);

    activeChatUnsubsRef.current.push(() => {
      myActiveRef.remove().catch(() => {});
      pinRef.off('value', onPin);
      clearInterval(autoDeleteTimer);
      msgsRef.off('value', onMsgs);
      typingRef.off('value', onTyping);
      if (peerActRef && onPeerAct) peerActRef.off('value', onPeerAct);
      if (peerUnreadRef && onPeerUnread) peerUnreadRef.off('value', onPeerUnread);
    });
  }, [currentUser?.uid, activePeerId, clearedChats]);

  // WebRTC Call Manager (exact signaling parity with WebRtcCallManager.kt under chats/{cid}/calls/{callId})
  const callManager = useMemo(() => {
    const fetchTurnIceServers = async () => {
      try {
        const fbUser = window.firebase?.auth?.()?.currentUser;
        if (!fbUser) return DEFAULT_STUN_ICE_SERVERS;
        const idToken = await fbUser.getIdToken(false);
        const r = await fetch('/api/notify?action=turn', {
          headers: { Authorization: `Bearer ${idToken}` }
        });
        if (r.ok) {
          const data = await r.json();
          if (Array.isArray(data?.iceServers) && data.iceServers.length > 0) {
            return data.iceServers;
          }
        }
      } catch {}
      return DEFAULT_STUN_ICE_SERVERS;
    };

    const cleanupCall = () => {
      OrbiaSounds.stopIncomingRingtone();
      clearInterval(callDurationTimerRef.current);
      if (callSignalUnsubRef.current) {
        try {
          callSignalUnsubRef.current();
        } catch {}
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
        if (!currentUser?.uid || !peerUid || OrbiaConstants.isGroup(peerUid)) return;
        const myUid = currentUser.uid;
        const cid = OrbiaConstants.chatId(myUid, peerUid);
        const db = window.firebase?.database?.();
        if (!db) return;

        watchUserUid(peerUid);
        try {
          if (navigator.mediaDevices?.getUserMedia) {
            localStreamRef.current = await navigator.mediaDevices.getUserMedia({
              audio: true,
              video: Boolean(isVideo)
            });
          }
        } catch {}

        const callRef = db.ref(`chats/${cid}/calls`).push();
        const callId = callRef.key || `call_${Date.now()}`;
        handledCallIdsRef.current.add(callId);

        setCallSession({
          state: 'OUTGOING_CALLING',
          callId,
          cid,
          peerUid,
          isVideo: Boolean(isVideo),
          isIncoming: false,
          isMicMuted: false,
          isSpeakerOn: Boolean(isVideo),
          isCameraEnabled: Boolean(isVideo),
          isMinimized: false,
          durationSec: 0,
          remoteOffer: null
        });

        try {
          const iceServers = await fetchTurnIceServers();
          const pc = new RTCPeerConnection({ iceServers });
          pcRef.current = pc;

          if (localStreamRef.current) {
            localStreamRef.current
              .getTracks()
              .forEach((t) => pc.addTrack(t, localStreamRef.current));
          }

          pc.ontrack = (ev) => {
            if (ev.streams && ev.streams[0]) {
              remoteStreamRef.current = ev.streams[0];
            }
          };

          const callerCandRef = callRef.child('callerCandidates');
          pc.onicecandidate = (ev) => {
            if (ev.candidate) {
              callerCandRef.push({
                candidate: ev.candidate.candidate,
                sdpMid: ev.candidate.sdpMid || '0',
                sdpMLineIndex: ev.candidate.sdpMLineIndex || 0
              });
            }
          };

          const offer = await pc.createOffer({
            offerToReceiveAudio: true,
            offerToReceiveVideo: Boolean(isVideo)
          });
          await pc.setLocalDescription(offer);

          const svTs = window.firebase.database.ServerValue.TIMESTAMP;
          await callRef.set({
            callerUid: myUid,
            caller: myUid,
            callerName: currentUser.name || currentUser.displayName || 'Stealth',
            calleeUid: peerUid,
            isVideo: Boolean(isVideo),
            type: isVideo ? 'video' : 'audio',
            status: 'ringing',
            state: 'ringing',
            createdAt: svTs,
            ts: svTs,
            offer: { type: offer.type, sdp: offer.sdp }
          });

          const encodedCallMsg = `${OrbiaConstants.CALL_PREFIX}${JSON.stringify({
            type: isVideo ? 'video' : 'audio',
            caller: myUid,
            state: 'ringing',
            dur: 0
          })}`;
          const preview =
            (isVideo ? 'Incoming video call|' : 'Incoming voice call|') + callId;

          await db.ref().update({
            [`chats/${cid}/messages/${callId}`]: {
              uid: myUid,
              sender: myUid,
              timestamp: svTs,
              text: encodedCallMsg
            },
            [`userChats/${myUid}/${peerUid}/last`]: preview,
            [`userChats/${myUid}/${peerUid}/lastMsg`]: preview,
            [`userChats/${myUid}/${peerUid}/ts`]: svTs,
            [`userChats/${myUid}/${peerUid}/lastTime`]: svTs,
            [`userChats/${myUid}/${peerUid}/from`]: myUid,
            [`userChats/${myUid}/${peerUid}/lastSender`]: myUid,
            [`userChats/${myUid}/${peerUid}/unread`]: 0,
            [`userChats/${peerUid}/${myUid}/last`]: preview,
            [`userChats/${peerUid}/${myUid}/lastMsg`]: preview,
            [`userChats/${peerUid}/${myUid}/ts`]: svTs,
            [`userChats/${peerUid}/${myUid}/lastTime`]: svTs,
            [`userChats/${peerUid}/${myUid}/from`]: myUid,
            [`userChats/${peerUid}/${myUid}/lastSender`]: myUid,
            [`userChats/${peerUid}/${myUid}/unread`]:
              window.firebase.database.ServerValue.increment(1)
          });

          triggerPushNotification({
            type: 'call',
            recipientUid: peerUid,
            cid,
            callId,
            isVideo: Boolean(isVideo),
            text: isVideo ? 'Incoming Stealth Video Call' : 'Incoming Stealth Audio Call'
          });

          let appliedAnswer = false;
          const onCallNode = async (snap) => {
            const val = snap.val();
            if (!val) return;
            const st = val.status || val.state || '';
            if (st === 'declined' || st === 'rejected' || st === 'ended' || st === 'hangup' || st === 'busy') {
              cleanupCall();
              setCallSession((prev) => ({ ...prev, state: 'IDLE', durationSec: 0 }));
              return;
            }
            if (!appliedAnswer && val.answer?.sdp && pcRef.current) {
              appliedAnswer = true;
              try {
                await pcRef.current.setRemoteDescription(
                  new RTCSessionDescription({
                    type: val.answer.type || 'answer',
                    sdp: val.answer.sdp
                  })
                );
                setCallSession((prev) => ({ ...prev, state: 'CONNECTED' }));
                startDurationTimer();
              } catch {
                appliedAnswer = false;
              }
            }
          };

          const calleeCandRef = callRef.child('calleeCandidates');
          const onCalleeCand = (snap) => {
            const c = snap.val();
            if (c?.candidate && pcRef.current) {
              pcRef.current
                .addIceCandidate(
                  new RTCIceCandidate({
                    candidate: c.candidate,
                    sdpMid: c.sdpMid || '0',
                    sdpMLineIndex: Number(c.sdpMLineIndex || 0)
                  })
                )
                .catch(() => {});
            }
          };

          callRef.on('value', onCallNode);
          calleeCandRef.on('child_added', onCalleeCand);
          callSignalUnsubRef.current = () => {
            callRef.off('value', onCallNode);
            calleeCandRef.off('child_added', onCalleeCand);
          };
        } catch {}
      },
      async acceptIncomingCall() {
        OrbiaSounds.stopIncomingRingtone();
        const { callId, cid: sessCid, peerUid, isVideo } = callSession;
        if (!currentUser?.uid || !peerUid) return;
        const myUid = currentUser.uid;
        const cid = sessCid || OrbiaConstants.chatId(myUid, peerUid);
        const db = window.firebase?.database?.();
        if (!db || !callId) return;

        try {
          if (navigator.mediaDevices?.getUserMedia) {
            localStreamRef.current = await navigator.mediaDevices.getUserMedia({
              audio: true,
              video: Boolean(isVideo)
            });
          }
        } catch {}

        try {
          const callRef = db.ref(`chats/${cid}/calls/${callId}`);
          const snap = await callRef.once('value');
          const callVal = snap.val() || {};
          const offerObj = callVal.offer || callSession.remoteOffer;
          if (!offerObj?.sdp) return;

          const iceServers = await fetchTurnIceServers();
          const pc = new RTCPeerConnection({ iceServers });
          pcRef.current = pc;

          if (localStreamRef.current) {
            localStreamRef.current
              .getTracks()
              .forEach((t) => pc.addTrack(t, localStreamRef.current));
          }

          pc.ontrack = (ev) => {
            if (ev.streams && ev.streams[0]) {
              remoteStreamRef.current = ev.streams[0];
            }
          };

          const calleeCandRef = callRef.child('calleeCandidates');
          pc.onicecandidate = (ev) => {
            if (ev.candidate) {
              calleeCandRef.push({
                candidate: ev.candidate.candidate,
                sdpMid: ev.candidate.sdpMid || '0',
                sdpMLineIndex: ev.candidate.sdpMLineIndex || 0
              });
            }
          };

          await pc.setRemoteDescription(
            new RTCSessionDescription({
              type: offerObj.type || 'offer',
              sdp: offerObj.sdp
            })
          );

          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);

          await callRef.update({
            status: 'connected',
            state: 'connected',
            answer: { type: answer.type, sdp: answer.sdp }
          });

          const callerCandRef = callRef.child('callerCandidates');
          const onCallerCand = (cSnap) => {
            const c = cSnap.val();
            if (c?.candidate && pcRef.current) {
              pcRef.current
                .addIceCandidate(
                  new RTCIceCandidate({
                    candidate: c.candidate,
                    sdpMid: c.sdpMid || '0',
                    sdpMLineIndex: Number(c.sdpMLineIndex || 0)
                  })
                )
                .catch(() => {});
            }
          };

          const onCallStatus = (sSnap) => {
            const st = sSnap.val()?.status || sSnap.val()?.state || '';
            if (st === 'ended' || st === 'hangup' || st === 'declined') {
              cleanupCall();
              setCallSession((prev) => ({ ...prev, state: 'IDLE', durationSec: 0 }));
            }
          };

          callerCandRef.on('child_added', onCallerCand);
          callRef.on('value', onCallStatus);
          callSignalUnsubRef.current = () => {
            callerCandRef.off('child_added', onCallerCand);
            callRef.off('value', onCallStatus);
          };
        } catch {}

        setCallSession((prev) => ({ ...prev, state: 'CONNECTED' }));
        startDurationTimer();
      },
      declineIncomingCall() {
        const { callId, cid: sessCid, peerUid, isVideo } = callSession;
        cleanupCall();
        if (window.firebase?.database && currentUser?.uid && peerUid) {
          const myUid = currentUser.uid;
          const cid = sessCid || OrbiaConstants.chatId(myUid, peerUid);
          const db = window.firebase.database();
          if (callId) {
            db.ref(`chats/${cid}/calls/${callId}`)
              .update({
                status: 'declined',
                state: 'declined',
                endedAt: window.firebase.database.ServerValue.TIMESTAMP
              })
              .catch(() => {});
          }
          repository.sendCallSummaryEvent(peerUid, isVideo ? 'video' : 'audio', 'declined', 0, callId);
        }
        setCallSession((prev) => ({ ...prev, state: 'IDLE', durationSec: 0 }));
      },
      endActiveCall() {
        const { callId, cid: sessCid, peerUid, isVideo, durationSec, state: st } = callSession;
        cleanupCall();
        if (window.firebase?.database && currentUser?.uid && peerUid && st !== 'IDLE') {
          const myUid = currentUser.uid;
          const cid = sessCid || OrbiaConstants.chatId(myUid, peerUid);
          const db = window.firebase.database();
          const finalState = durationSec > 0 ? 'ended' : 'declined';
          if (callId) {
            db.ref(`chats/${cid}/calls/${callId}`)
              .update({
                status: finalState,
                state: finalState,
                dur: durationSec || 0,
                endedAt: window.firebase.database.ServerValue.TIMESTAMP
              })
              .catch(() => {});
          }
          repository.sendCallSummaryEvent(
            peerUid,
            isVideo ? 'video' : 'audio',
            finalState,
            durationSec || 0,
            callId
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
  }, [currentUser, callSession]);

  // Unified Repository instance matching StealthRepository.kt and all React screens
  const repository = useMemo(() => {
    const getDb = () => window.firebase?.database?.();
    const getAuth = () => window.firebase?.auth?.();

    const resolveUsernameToEmail = async (rawInput) => {
      const cleanUn = (rawInput || '').trim().replace(/^@/, '').toLowerCase();
      if (!cleanUn) return '';
      const db = getDb();
      if (!db) return '';

      try {
        const em1 = (await db.ref(`usernames/__em_${cleanUn}`).once('value')).val();
        if (typeof em1 === 'string' && em1.includes('@')) return em1.trim();
      } catch {}

      try {
        const em2 = (await db.ref(`usernameEmails/${cleanUn}`).once('value')).val();
        if (typeof em2 === 'string' && em2.includes('@')) return em2.trim();
      } catch {}

      try {
        const targetUid = (await db.ref(`usernames/${cleanUn}`).once('value')).val();
        if (targetUid) {
          const uEm = (await db.ref(`users/${targetUid}/email`).once('value')).val();
          if (typeof uEm === 'string' && uEm.includes('@')) return uEm.trim();
          const metaEm = (await db.ref(`userMeta/${targetUid}/email`).once('value')).val();
          if (typeof metaEm === 'string' && metaEm.includes('@')) return metaEm.trim();
        }
      } catch {}

      try {
        const qSnap = await db
          .ref('users')
          .orderByChild('username')
          .equalTo(cleanUn)
          .limitToFirst(1)
          .once('value');
        const val = qSnap.val();
        if (val) {
          const first = Object.values(val)[0];
          if (first?.email && first.email.includes('@')) return first.email.trim();
        }
      } catch {}

      return '';
    };

    return {
      nowServerMs() {
        return Date.now() + serverOffsetRef.current;
      },
      watchUser(uid) {
        watchUserUid(uid);
      },
      displayNameOf(id) {
        if (!id) return 'Member';
        if (OrbiaConstants.isGroup(id)) {
          return groups[id]?.name || userChats[id]?.name || 'Group Chat';
        }
        if (id === currentUser?.uid) {
          return currentUser?.name || currentUser?.displayName || 'You';
        }
        const u = users[id];
        if (u?.name) return u.name;
        if (u?.displayName) return u.displayName;
        if (u?.username) return `@${u.username}`;
        return userChats[id]?.senderName || userChats[id]?.name || 'Member';
      },
      isVisibilityAllowed(visibility, peerUid) {
        if (!peerUid || peerUid === currentUser?.uid) return true;
        if (visibility === 'only_me') return false;
        if (visibility === 'contacts') return Boolean(contacts[peerUid]);
        return true;
      },
      canSeePeerLastSeen(peerUid) {
        if (!peerUid || OrbiaConstants.isGroup(peerUid)) return false;
        const priv = peerPrivacy[peerUid]?.lastSeenVisibility || 'everyone';
        return this.isVisibilityAllowed(priv, peerUid);
      },
      canSeePeerPhoto(peerUid) {
        if (!peerUid || OrbiaConstants.isGroup(peerUid)) return true;
        const priv = peerPrivacy[peerUid]?.photoVisibility || 'everyone';
        return this.isVisibilityAllowed(priv, peerUid);
      },
      canSeePeerEmail(peerUid) {
        if (!peerUid || OrbiaConstants.isGroup(peerUid)) return false;
        const priv = peerPrivacy[peerUid]?.emailVisibility || 'everyone';
        return this.isVisibilityAllowed(priv, peerUid);
      },
      visiblePhotoOf(uidOrGid) {
        if (!uidOrGid) return null;
        if (!OrbiaConstants.isGroup(uidOrGid) && !this.canSeePeerPhoto(uidOrGid)) return null;
        return photos[uidOrGid] || (OrbiaConstants.isGroup(uidOrGid) ? groups[uidOrGid]?.photo : null) || null;
      },
      isStatusVisibleToMe(ownerUid) {
        if (!ownerUid) return false;
        if (ownerUid === currentUser?.uid) return true;
        if (adminUids[ownerUid]) return true;
        return Boolean(contacts[ownerUid]);
      },
      async removeFriend(peerUid) {
        if (!currentUser?.uid || !peerUid) return;
        const db = getDb();
        if (!db) return;
        await db.ref().update({
          [`contacts/${currentUser.uid}/${peerUid}`]: null,
          [`contacts/${peerUid}/${currentUser.uid}`]: null
        });
        showToast('Removed from contacts');
      },
      isUserOnline(uid) {
        if (!uid || OrbiaConstants.isGroup(uid)) return false;
        if (uid === currentUser?.uid) return true;
        const p = presence[uid];
        if (!p || !p.online) return false;
        const lastSeen = Number(p.lastSeen || 0);
        return Math.abs(this.nowServerMs() - lastSeen) <= OrbiaConstants.PRESENCE_FRESH_MS;
      },
      isPeerTypingInChat(cid, peerId) {
        const map = typingMap[cid] || {};
        const now = this.nowServerMs();
        if (OrbiaConstants.isGroup(peerId)) {
          return Object.entries(map).some(
            ([u, ts]) =>
              u !== currentUser?.uid && Math.abs(now - Number(ts || 0)) < OrbiaConstants.TYPING_FRESH_MS
          );
        }
        return Math.abs(now - Number(map[peerId] || 0)) < OrbiaConstants.TYPING_FRESH_MS;
      },

      // Auth methods
      async signIn(loginInput, password) {
        try {
          const auth = getAuth();
          const db = getDb();
          if (!auth || !db) return { ok: false, error: 'Firebase initializing' };
          let email = (loginInput || '').trim();
          if (!email.includes('@') || email.startsWith('@')) {
            const resolved = await resolveUsernameToEmail(email);
            if (!resolved) {
              return { ok: false, error: 'No account found with that @username.' };
            }
            email = resolved;
          }
          const cred = await auth.signInWithEmailAndPassword(email, password);
          const uid = cred.user?.uid;
          if (uid) {
            const disSnap = await db.ref(`disabled/${uid}`).once('value');
            if (disSnap.val() === true) {
              await auth.signOut();
              return {
                ok: false,
                error: 'Your account has been disabled by the administrator.'
              };
            }
          }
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
          const cleanName = (name || '').trim();
          const cleanUname = (username || '').trim().replace(/^@/, '').toLowerCase();
          const cleanEmail = (email || '').trim().toLowerCase();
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
          const cred = await auth.createUserWithEmailAndPassword(cleanEmail, password);
          const uid = cred.user.uid;
          try {
            await cred.user.updateProfile({ displayName: cleanName });
          } catch {}
          const svTs = window.firebase.database.ServerValue.TIMESTAMP;
          const profile = {
            uid,
            name: cleanName,
            displayName: cleanName,
            username: cleanUname,
            email: cleanEmail,
            usernameChangedAt: svTs,
            createdAt: svTs
          };
          await db.ref(`users/${uid}`).set(profile);
          await db.ref(`usernames/${cleanUname}`).set(uid).catch(() => {});
          await db.ref(`usernames/__em_${cleanUname}`).set(cleanEmail).catch(() => {});
          await db.ref(`usernameEmails/${cleanUname}`).set(cleanEmail).catch(() => {});
          return { ok: true };
        } catch (err) {
          return { ok: false, error: err?.message || "Couldn't create account" };
        }
      },
      async sendPasswordReset(input) {
        try {
          const auth = getAuth();
          let email = (input || '').trim();
          if (!email) return { ok: false, error: 'Enter your username or email first' };
          if (!email.includes('@') || email.startsWith('@')) {
            email = await resolveUsernameToEmail(email);
          }
          if (!email || !email.includes('@')) {
            return { ok: false, error: 'Enter your registered email or @username first' };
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
            const offData = {
              online: false,
              lastSeen: window.firebase.database.ServerValue.TIMESTAMP
            };
            await db.ref(`presence/${currentUser.uid}`).set(offData).catch(() => {});
            await db.ref(`presencePub/${currentUser.uid}`).set(offData).catch(() => {});
            await db.ref(`nfcTap/${currentUser.uid}`).remove().catch(() => {});
          }
          writeLocalJson('orbia.cachedCurrentUser', null);
          await getAuth()?.signOut();
          setCurrentUser(null);
          setNavRoute('MessagesList');
          setActivePeerId(null);
        } catch {}
      },

      // Search & Friend Requests (compatible with both ExpandedMessagesSearchOverlay and NewMessageSheet)
      async searchExactUsername(raw) {
        const clean = (raw || '').trim().replace(/^@/, '').toLowerCase();
        if (!clean || clean.length < 2) {
          return { uid: null, users: [], groups: [] };
        }
        const myUid = currentUser?.uid || '';
        const foundUsersMap = {};
        const foundGroupsMap = {};

        for (const u of Object.values(users || {})) {
          if (
            u?.uid &&
            u.uid !== myUid &&
            !blocked[u.uid] &&
            (u.username || '').toLowerCase() === clean
          ) {
            foundUsersMap[u.uid] = u;
          }
        }

        const db = getDb();
        if (db) {
          try {
            const snap = await db.ref(`usernames/${clean}`).once('value');
            const uid = snap.val();
            if (typeof uid === 'string' && uid && uid !== myUid && !blocked[uid]) {
              watchUserUid(uid);
              const uSnap = await db.ref(`users/${uid}`).once('value');
              const uVal = uSnap.val() || {};
              foundUsersMap[uid] = {
                uid,
                name: uVal.name || uVal.displayName || clean,
                username: uVal.username || clean,
                verified: Boolean(uVal.verified || uVal.badge)
              };
            }
          } catch {}

          if (Object.keys(foundUsersMap).length === 0) {
            try {
              const qSnap = await db
                .ref('users')
                .orderByChild('username')
                .equalTo(clean)
                .limitToFirst(3)
                .once('value');
              const val = qSnap.val() || {};
              for (const [uid, uVal] of Object.entries(val)) {
                if (uid !== myUid && !blocked[uid]) {
                  watchUserUid(uid);
                  foundUsersMap[uid] = {
                    uid,
                    name: uVal?.name || uVal?.displayName || clean,
                    username: uVal?.username || clean,
                    verified: Boolean(uVal?.verified || uVal?.badge)
                  };
                }
              }
            } catch {}
          }

          try {
            const g1 = (await db.ref(`groups/un_${clean}`).once('value')).val();
            const g2 = (await db.ref(`groupUsernames/${clean}`).once('value')).val();
            const gid = g1 || g2;
            if (typeof gid === 'string' && OrbiaConstants.isGroup(gid)) {
              watchGroupId(gid);
              const gSnap = await db.ref(`groups/${gid}`).once('value');
              if (gSnap.exists()) {
                foundGroupsMap[gid] = { id: gid, ...gSnap.val() };
              }
            }
          } catch {}
        }

        const userList = Object.values(foundUsersMap);
        const groupList = Object.values(foundGroupsMap);
        const firstUid = userList[0]?.uid || groupList[0]?.id || null;
        return {
          uid: firstUid,
          users: userList,
          groups: groupList
        };
      },
      async sendFollowRequest(targetUid) {
        if (!currentUser?.uid || !targetUid || targetUid === currentUser.uid) return;
        const db = getDb();
        if (!db) return;
        const svTs = window.firebase.database.ServerValue.TIMESTAMP;
        await db.ref(`requests/${targetUid}/${currentUser.uid}`).set({
          ts: svTs,
          status: 'pending'
        });
        setSentRequests((prev) => attachSetCompat({ ...prev, [targetUid]: Date.now() }));
        showToast('Friend request sent');
      },
      async acceptFollowRequest(fromUid) {
        if (!currentUser?.uid || !fromUid) return;
        const db = getDb();
        if (!db) return;
        const myUid = currentUser.uid;
        const svTs = window.firebase.database.ServerValue.TIMESTAMP;
        await db.ref().update({
          [`contacts/${myUid}/${fromUid}`]: svTs,
          [`contacts/${fromUid}/${myUid}`]: svTs,
          [`requests/${myUid}/${fromUid}`]: null,
          [`requests/${fromUid}/${myUid}`]: null
        });
        showToast('Added to contacts');
      },
      async declineFollowRequest(fromUid) {
        if (!currentUser?.uid || !fromUid) return;
        const db = getDb();
        if (!db) return;
        await db.ref(`requests/${currentUser.uid}/${fromUid}`).remove();
      },

      // Messaging & Conversations (writes both Kotlin and React fields)
      async sendMessage(peerId, text, options = {}) {
        if (!currentUser?.uid || !peerId) return;
        const db = getDb();
        if (!db) return;
        const myUid = currentUser.uid;
        const myName = currentUser.name || currentUser.displayName || 'Stealth';
        const isGrp = OrbiaConstants.isGroup(peerId);
        if (!isGrp && !contacts[peerId]) {
          showToast('Add this person as a contact to send messages');
          return;
        }
        const cid = OrbiaConstants.chatId(myUid, peerId);
        const svTs = window.firebase.database.ServerValue.TIMESTAMP;

        if (!isGrp) {
          db.ref(`chats/${cid}/typing/${myUid}`).remove().catch(() => {});
        }

        const msgRef = db.ref(`chats/${cid}/messages`).push();
        const key = msgRef.key || `m_${Date.now()}`;
        const optimisticTs = this.nowServerMs();
        const optPreview =
          options.photoDataUrl && !text
            ? '📷 Photo'
            : OrbiaPreviewFormatter.cleanPreviewText(text || '');

        if (activePeerId === peerId) {
          const optMsg = {
            key,
            uid: myUid,
            sender: myUid,
            text: text || '',
            timestamp: optimisticTs,
            ...(options.photoDataUrl ? { th: options.photoDataUrl } : {}),
            ...(options.replyToMessage
              ? {
                  replyTo: options.replyToMessage.key,
                  replyText: OrbiaPreviewFormatter.cleanPreviewText(
                    options.replyToMessage.text || 'Photo'
                  ).slice(0, 200),
                  replyUid: options.replyToMessage.uid || options.replyToMessage.sender || myUid
                }
              : {})
          };
          setActiveChatMessages((prev) =>
            prev.some((m) => m.key === key) ? prev : [...prev, optMsg]
          );
        }
        setUserChats((prev) => ({
          ...prev,
          [peerId]: {
            ...(prev[peerId] || {}),
            peerId,
            last: optPreview,
            lastMsg: optPreview,
            ts: optimisticTs,
            lastTime: optimisticTs,
            from: myUid,
            lastSender: myUid,
            unread: 0
          }
        }));
        const replyObj = options.replyToMessage;
        const payload = {
          uid: myUid,
          sender: myUid,
          text: text || '',
          timestamp: svTs,
          ...(options.photoDataUrl ? { th: options.photoDataUrl } : {}),
          ...(replyObj
            ? {
                replyTo: replyObj.key,
                replyText: OrbiaPreviewFormatter.cleanPreviewText(
                  replyObj.text || 'Photo'
                ).slice(0, 200),
                replyUid: replyObj.uid || replyObj.sender || myUid,
                replySender: this.displayNameOf(replyObj.uid || replyObj.sender || myUid)
              }
            : {})
        };

        const preview =
          options.photoDataUrl && !text
            ? '📷 Photo'
            : OrbiaPreviewFormatter.cleanPreviewText(text || '');

        const updates = {
          [`chats/${cid}/messages/${key}`]: payload,
          [`userChats/${myUid}/${peerId}/last`]: preview,
          [`userChats/${myUid}/${peerId}/lastMsg`]: preview,
          [`userChats/${myUid}/${peerId}/ts`]: svTs,
          [`userChats/${myUid}/${peerId}/lastTime`]: svTs,
          [`userChats/${myUid}/${peerId}/from`]: myUid,
          [`userChats/${myUid}/${peerId}/lastSender`]: myUid,
          [`userChats/${myUid}/${peerId}/unread`]: 0
        };

        if (isGrp) {
          const members = Object.keys(groups[peerId]?.members || { [myUid]: 'admin' });
          for (const mUid of members) {
            if (mUid !== myUid) {
              updates[`userChats/${mUid}/${peerId}/last`] = preview;
              updates[`userChats/${mUid}/${peerId}/lastMsg`] = preview;
              updates[`userChats/${mUid}/${peerId}/ts`] = svTs;
              updates[`userChats/${mUid}/${peerId}/lastTime`] = svTs;
              updates[`userChats/${mUid}/${peerId}/from`] = myUid;
              updates[`userChats/${mUid}/${peerId}/lastSender`] = myUid;
              updates[`userChats/${mUid}/${peerId}/senderName`] = myName;
              updates[`userChats/${mUid}/${peerId}/unread`] =
                window.firebase.database.ServerValue.increment(1);
            }
          }
        } else {
          updates[`userChats/${peerId}/${myUid}/last`] = preview;
          updates[`userChats/${peerId}/${myUid}/lastMsg`] = preview;
          updates[`userChats/${peerId}/${myUid}/ts`] = svTs;
          updates[`userChats/${peerId}/${myUid}/lastTime`] = svTs;
          updates[`userChats/${peerId}/${myUid}/from`] = myUid;
          updates[`userChats/${peerId}/${myUid}/lastSender`] = myUid;
          updates[`userChats/${peerId}/${myUid}/senderName`] = myName;
          updates[`userChats/${peerId}/${myUid}/unread`] =
            window.firebase.database.ServerValue.increment(1);
        }

        await db.ref().update(updates);

        triggerPushNotification({
          type: 'message',
          recipientUid: isGrp ? '' : peerId,
          groupId: isGrp ? peerId : '',
          cid,
          text: preview,
          messageKey: key
        });
      },
      async sendVoiceNoteMessage(peerId, durationSec, barsCsv, base64Audio, replyToMessage = null) {
        if (!currentUser?.uid || !peerId) return;
        const db = getDb();
        if (!db) return;
        const myUid = currentUser.uid;
        const myName = currentUser.name || currentUser.displayName || 'Stealth';
        const isGrp = OrbiaConstants.isGroup(peerId);
        const cid = OrbiaConstants.chatId(myUid, peerId);
        const svTs = window.firebase.database.ServerValue.TIMESTAMP;
        const text = `${OrbiaConstants.AUDIO_MSG_PREFIX}${durationSec}|${barsCsv}`;

        const msgRef = db.ref(`chats/${cid}/messages`).push();
        const msgKey = msgRef.key || `m_${Date.now()}`;
        if (base64Audio) {
          await db.ref(`chatAudio/${cid}/${msgKey}`).set(base64Audio);
        }

        const preview = 'Voice message';
        const updates = {
          [`chats/${cid}/messages/${msgKey}`]: {
            uid: myUid,
            sender: myUid,
            text,
            timestamp: svTs,
            ...(replyToMessage
              ? {
                  replyTo: replyToMessage.key,
                  replyText: OrbiaPreviewFormatter.cleanPreviewText(replyToMessage.text || ''),
                  replyUid: replyToMessage.uid || replyToMessage.sender || myUid,
                  replySender: this.displayNameOf(
                    replyToMessage.uid || replyToMessage.sender || myUid
                  )
                }
              : {})
          },
          [`userChats/${myUid}/${peerId}/last`]: preview,
          [`userChats/${myUid}/${peerId}/lastMsg`]: preview,
          [`userChats/${myUid}/${peerId}/ts`]: svTs,
          [`userChats/${myUid}/${peerId}/lastTime`]: svTs,
          [`userChats/${myUid}/${peerId}/from`]: myUid,
          [`userChats/${myUid}/${peerId}/lastSender`]: myUid,
          [`userChats/${myUid}/${peerId}/unread`]: 0
        };

        if (isGrp) {
          const members = Object.keys(groups[peerId]?.members || { [myUid]: 'admin' });
          for (const mUid of members) {
            if (mUid !== myUid) {
              updates[`userChats/${mUid}/${peerId}/last`] = preview;
              updates[`userChats/${mUid}/${peerId}/lastMsg`] = preview;
              updates[`userChats/${mUid}/${peerId}/ts`] = svTs;
              updates[`userChats/${mUid}/${peerId}/lastTime`] = svTs;
              updates[`userChats/${mUid}/${peerId}/from`] = myUid;
              updates[`userChats/${mUid}/${peerId}/lastSender`] = myUid;
              updates[`userChats/${mUid}/${peerId}/senderName`] = myName;
              updates[`userChats/${mUid}/${peerId}/unread`] =
                window.firebase.database.ServerValue.increment(1);
            }
          }
        } else {
          updates[`userChats/${peerId}/${myUid}/last`] = preview;
          updates[`userChats/${peerId}/${myUid}/lastMsg`] = preview;
          updates[`userChats/${peerId}/${myUid}/ts`] = svTs;
          updates[`userChats/${peerId}/${myUid}/lastTime`] = svTs;
          updates[`userChats/${peerId}/${myUid}/from`] = myUid;
          updates[`userChats/${peerId}/${myUid}/lastSender`] = myUid;
          updates[`userChats/${peerId}/${myUid}/senderName`] = myName;
          updates[`userChats/${peerId}/${myUid}/unread`] =
            window.firebase.database.ServerValue.increment(1);
        }

        await db.ref().update(updates);

        triggerPushNotification({
          type: 'message',
          recipientUid: isGrp ? '' : peerId,
          groupId: isGrp ? peerId : '',
          cid,
          text: preview,
          messageKey: msgKey
        });
      },
      async fetchVoiceNoteBase64(cidOrPeerId, msgKey) {
        try {
          const db = getDb();
          if (!db || !currentUser?.uid) return null;
          const cid = cidOrPeerId.includes('_')
            ? cidOrPeerId
            : OrbiaConstants.chatId(currentUser.uid, cidOrPeerId);
          const snap = await db.ref(`chatAudio/${cid}/${msgKey}`).once('value');
          const val = snap.val();
          if (typeof val === 'string') return val;
          return val?.b64 || val?.data || null;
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
      async sendCallSummaryEvent(peerId, type, stateStr, durSec, existingCallId = null) {
        if (!currentUser?.uid || !peerId) return;
        const db = getDb();
        if (!db) return;
        const myUid = currentUser.uid;
        const cid = OrbiaConstants.chatId(myUid, peerId);
        const encoded = `${OrbiaConstants.CALL_PREFIX}${JSON.stringify({
          type,
          caller: myUid,
          state: stateStr,
          dur: durSec
        })}`;
        const summaryPreview =
          (type === 'video' ? '📹 Stealth Video' : '📞 Stealth Audio Call') +
          (stateStr === 'declined' || stateStr === 'missed' ? ' · Missed' : '');
        const svTs = window.firebase.database.ServerValue.TIMESTAMP;

        if (existingCallId) {
          await db.ref().update({
            [`chats/${cid}/messages/${existingCallId}/text`]: encoded,
            [`userChats/${myUid}/${peerId}/last`]: summaryPreview,
            [`userChats/${myUid}/${peerId}/lastMsg`]: summaryPreview,
            [`userChats/${peerId}/${myUid}/last`]: summaryPreview,
            [`userChats/${peerId}/${myUid}/lastMsg`]: summaryPreview
          });
        } else {
          await this.sendMessage(peerId, encoded);
        }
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
            .child('edits')
            .push({ text: OrbiaPreviewFormatter.stripEffectTag(previousRawText), ts: now });
        }
        await msgRef.update({ text: newText, edited: now });
      },
      async unsendMessage(peerId, msgKey) {
        if (!currentUser?.uid) return;
        const db = getDb();
        const cid = OrbiaConstants.chatId(currentUser.uid, peerId);
        await db?.ref().update({
          [`chats/${cid}/messages/${msgKey}`]: null,
          [`chatAudio/${cid}/${msgKey}`]: null
        });
      },
      async deleteMessageForMe(peerId, msgKey) {
        if (!currentUser?.uid) return;
        const db = getDb();
        const cid = OrbiaConstants.chatId(currentUser.uid, peerId);
        await db?.ref().update({
          [`chats/${cid}/messages/${msgKey}`]: null,
          [`chatAudio/${cid}/${msgKey}`]: null
        });
      },
      async togglePinMessage(peerId, msgKey, pinned) {
        if (!currentUser?.uid) return;
        const db = getDb();
        const cid = OrbiaConstants.chatId(currentUser.uid, peerId);
        await db?.ref(`chats/${cid}/messages/${msgKey}/pinned`).set(Boolean(pinned));
        if (!pinned) {
          await db?.ref(`chats/${cid}/pinnedMsg`).remove();
        } else {
          const msgObj = activeChatMessages.find((m) => m.key === msgKey);
          await db?.ref(`chats/${cid}/pinnedMsg`).set({
            key: msgKey,
            text: msgObj?.text || '📷 Photo',
            uid: msgObj?.uid || msgObj?.sender || currentUser.uid,
            ts: window.firebase.database.ServerValue.TIMESTAMP
          });
        }
      },
      setTypingStatus(peerId, isTyping) {
        if (!currentUser?.uid || !peerId || OrbiaConstants.isGroup(peerId)) return;
        const db = getDb();
        const cid = OrbiaConstants.chatId(currentUser.uid, peerId);
        const ref = db?.ref(`chats/${cid}/typing/${currentUser.uid}`);
        if (isTyping) {
          ref?.set(window.firebase.database.ServerValue.TIMESTAMP).catch(() => {});
        } else {
          ref?.remove().catch(() => {});
        }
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
          const isCurrentlyPinned = prev.includes(peerId) || Boolean(userChats[peerId]?.pinned);
          if (isCurrentlyPinned) {
            const next = prev.filter((id) => id !== peerId);
            writeLocalJson('orbia.pinnedPeers', next);
            if (currentUser?.uid) {
              getDb()
                ?.ref(`userChats/${currentUser.uid}/${peerId}/pinned`)
                .set(false)
                .catch(() => {});
            }
            return next;
          }
          if (prev.length >= 9) {
            limitReached = true;
            return prev;
          }
          const next = [...prev, peerId];
          writeLocalJson('orbia.pinnedPeers', next);
          if (currentUser?.uid) {
            getDb()
              ?.ref(`userChats/${currentUser.uid}/${peerId}/pinned`)
              .set(true)
              .catch(() => {});
          }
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
          ?.ref(`userChats/${currentUser.uid}/${peerId}`)
          .update({
            unread: unread ? 1 : 0,
            manualUnread: Boolean(unread)
          });
      },
      async markAllConversationsRead() {
        if (!currentUser?.uid) return;
        const db = getDb();
        const now = this.nowServerMs();
        const updates = {};
        for (const pId of Object.keys(userChats || {})) {
          updates[`userChats/${currentUser.uid}/${pId}/unread`] = 0;
          updates[`userChats/${currentUser.uid}/${pId}/readTs`] = now;
          updates[`userChats/${currentUser.uid}/${pId}/manualUnread`] = null;
        }
        if (Object.keys(updates).length > 0) {
          await db?.ref().update(updates);
        }
      },
      async clearChatHistory(peerId) {
        if (!currentUser?.uid) return;
        const db = getDb();
        const myUid = currentUser.uid;
        const now = this.nowServerMs();
        setClearedChats((prev) => ({ ...prev, [peerId]: now }));
        await db
          ?.ref(`settings/${myUid}/clearedChats/${peerId}`)
          .set(window.firebase.database.ServerValue.TIMESTAMP);
        await db
          ?.ref(`userChats/${myUid}/${peerId}`)
          .update({ last: '', lastMsg: '', unread: 0 });
        showToast('Chat history cleared');
      },
      async deleteConversation(peerId) {
        if (!currentUser?.uid) return;
        const db = getDb();
        const myUid = currentUser.uid;
        await db?.ref(`userChats/${myUid}/${peerId}`).remove().catch(() => {});
        await db
          ?.ref(`settings/${myUid}/clearedChats/${peerId}`)
          .set(window.firebase.database.ServerValue.TIMESTAMP)
          .catch(() => {});
        if (OrbiaConstants.isGroup(peerId)) {
          const g = groups[peerId];
          const isGrpAdmin = g && (g.owner === myUid || g.members?.[myUid] === 'admin');
          if (isGrpAdmin && g) {
            for (const mUid of Object.keys(g.members || {})) {
              await db?.ref(`userChats/${mUid}/${peerId}`).remove().catch(() => {});
            }
            if (g.username) {
              await db?.ref(`groups/un_${g.username}`).remove().catch(() => {});
              await db?.ref(`groupUsernames/${g.username}`).remove().catch(() => {});
            }
            await db?.ref(`groups/${peerId}`).remove().catch(() => {});
            await db?.ref(`chats/${peerId}`).remove().catch(() => {});
          } else {
            await db?.ref(`groups/${peerId}/members/${myUid}`).remove().catch(() => {});
          }
        }
      },
      async toggleBlockUser(peerId) {
        if (!currentUser?.uid || !peerId) return;
        const db = getDb();
        const isCurrentlyBlocked = Boolean(blocked[peerId]);
        const ref = db?.ref(`blocks/${currentUser.uid}/${peerId}`);
        if (isCurrentlyBlocked) {
          await ref?.remove();
          showToast('Contact unblocked');
        } else {
          await ref?.set(window.firebase.database.ServerValue.TIMESTAMP);
          showToast('Contact blocked');
        }
      },

      // Groups (supports both object argument from NewMessageSheet and positional arguments)
      async createGroup(arg1, arg2 = '', arg3 = [], arg4 = null) {
        if (!currentUser?.uid) return { ok: false, error: 'Not signed in' };
        const db = getDb();
        if (!db) return { ok: false, error: 'Database unavailable' };

        const isObj = arg1 && typeof arg1 === 'object' && !Array.isArray(arg1);
        const rawName = isObj ? arg1.name : arg1;
        const rawUsername = isObj ? arg1.rawUsername || arg1.username || '' : arg2;
        const bio = isObj ? arg1.bio || '' : '';
        const photoDataUrl = isObj ? arg1.photoDataUrl || null : arg4;
        const memberUids = isObj
          ? Array.from(arg1.memberUids || [])
          : Array.isArray(arg3)
          ? arg3
          : [];

        const cleanName = (rawName || '').trim();
        const grpUn = (rawUsername || '').trim().replace(/^@/, '').toLowerCase();
        if (cleanName.length < 2) {
          return { ok: false, error: 'Enter a group name (at least 2 characters).' };
        }
        if (grpUn && !OrbiaConstants.USERNAME_REGEX.test(grpUn)) {
          return {
            ok: false,
            error: 'Group @username must be 3–20 letters, numbers, dot or underscore.'
          };
        }
        if (grpUn) {
          const uTaken = (await db.ref(`usernames/${grpUn}`).once('value')).val();
          const gTaken = (await db.ref(`groups/un_${grpUn}`).once('value')).val();
          const guTaken = (await db.ref(`groupUsernames/${grpUn}`).once('value')).val();
          if (uTaken || gTaken || guTaken) {
            return { ok: false, error: 'That @username is already taken.' };
          }
        }

        const pushKey = db.ref('groups').push().key || String(Date.now());
        const gid = `g_${pushKey}`;
        const membersMap = { [currentUser.uid]: 'admin' };
        memberUids.forEach((u) => {
          if (u) membersMap[u] = 'member';
        });

        const svTs = window.firebase.database.ServerValue.TIMESTAMP;
        const gObj = {
          id: gid,
          name: cleanName,
          bio: bio.trim(),
          owner: currentUser.uid,
          createdAt: svTs,
          members: membersMap,
          ...(grpUn ? { username: grpUn } : {}),
          ...(photoDataUrl ? { photo: photoDataUrl } : {})
        };

        const updates = {
          [`groups/${gid}`]: gObj
        };
        if (grpUn) {
          updates[`groups/un_${grpUn}`] = gid;
          updates[`groupUsernames/${grpUn}`] = gid;
        }
        for (const u of Object.keys(membersMap)) {
          updates[`userChats/${u}/${gid}`] = {
            name: cleanName,
            last: '',
            lastMsg: '',
            ts: svTs,
            lastTime: svTs,
            from: currentUser.uid,
            lastSender: currentUser.uid,
            unread: 0
          };
        }

        await db.ref().update(updates);
        watchGroupId(gid);
        return { ok: true, gid, groupId: gid };
      },
      async updateGroupDetails(groupId, name, username, photoDataUrl) {
        const db = getDb();
        if (!db) return { ok: false, error: 'Database unavailable' };
        const g = groups[groupId] || {};
        const updates = {};
        if (name && name.trim().length >= 2) {
          updates[`groups/${groupId}/name`] = name.trim().slice(0, 50);
        }
        if (photoDataUrl) {
          updates[`groups/${groupId}/photo`] = photoDataUrl;
        }
        if (username !== undefined) {
          const nextUn = (username || '').trim().replace(/^@/, '').toLowerCase();
          if (nextUn && !OrbiaConstants.USERNAME_REGEX.test(nextUn)) {
            return {
              ok: false,
              error: 'Group @username must be 3–20 letters, numbers, dot or underscore.'
            };
          }
          if (nextUn && nextUn !== g.username) {
            const uTaken = (await db.ref(`usernames/${nextUn}`).once('value')).val();
            const gTaken = (await db.ref(`groups/un_${nextUn}`).once('value')).val();
            if (uTaken || (gTaken && gTaken !== groupId)) {
              return { ok: false, error: 'That @username is already taken.' };
            }
            updates[`groups/${groupId}/username`] = nextUn;
            updates[`groups/un_${nextUn}`] = groupId;
            updates[`groupUsernames/${nextUn}`] = groupId;
            if (g.username) {
              updates[`groups/un_${g.username}`] = null;
              updates[`groupUsernames/${g.username}`] = null;
            }
          }
        }
        if (Object.keys(updates).length > 0) {
          await db.ref().update(updates);
        }
        showToast('Group updated');
        return { ok: true };
      },
      async addFriendToGroup(groupId, targetUid) {
        if (!currentUser?.uid) return;
        const db = getDb();
        const svTs = window.firebase.database.ServerValue.TIMESTAMP;
        await db?.ref(`groups/${groupId}/members/${targetUid}`).set('member');
        await db?.ref(`userChats/${targetUid}/${groupId}`).update({
          name: groups[groupId]?.name || 'Group',
          last: '',
          lastMsg: '',
          ts: svTs,
          lastTime: svTs,
          from: currentUser.uid,
          lastSender: currentUser.uid,
          unread: 1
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

      // Status Stories (matching StealthRepository.kt L2117-L2151)
      async postStatusStory(text, photoDataUrl = null, bgColor = '#0A84FF') {
        if (!currentUser?.uid) return;
        const db = getDb();
        const myUid = currentUser.uid;
        const myName = currentUser.name || currentUser.displayName || 'Stealth';
        const ref = db?.ref(`statuses/${myUid}`).push();
        const stId = ref?.key || `st_${Date.now()}`;
        const svTs = window.firebase.database.ServerValue.TIMESTAMP;
        await ref?.set({
          id: stId,
          uid: myUid,
          userName: myName,
          text: (text || '').trim().slice(0, 300),
          mediaDataUrl: photoDataUrl || null,
          photo: photoDataUrl || null,
          bgColor: bgColor || '#0A84FF',
          bg: bgColor || '#0A84FF',
          ts: svTs
        });
        await db
          ?.ref(`statusMeta/${myUid}`)
          .update({
            lastStatusTs: svTs,
            count: window.firebase.database.ServerValue.increment(1)
          })
          .catch(() => {});
        showToast('Status posted');
      },
      async markStatusStoryViewed(ownerUid, storyId) {
        if (!currentUser?.uid || !ownerUid || !storyId || ownerUid === currentUser.uid) return;
        await getDb()
          ?.ref(`statuses/${ownerUid}/${storyId}/viewers/${currentUser.uid}`)
          .set(window.firebase.database.ServerValue.TIMESTAMP)
          .catch(() => {});
      },
      async deleteStatusStory(storyId) {
        if (!currentUser?.uid || !storyId) return;
        await getDb()?.ref(`statuses/${currentUser.uid}/${storyId}`).remove();
      },

      // NFC / NameDrop Radar (nfcTap/{uid} matching database.rules.json & StealthRepository.kt)
      startNfcRadarPresence() {
        if (!currentUser?.uid || !getDb()) return;
        const db = getDb();
        const myUid = currentUser.uid;
        const myNfcRef = db.ref(`nfcTap/${myUid}`);
        try {
          myNfcRef.onDisconnect().remove();
        } catch {}

        const writePulse = () => {
          myNfcRef
            .set({
              uid: myUid,
              name: this.displayNameOf(myUid),
              username: currentUser.username || '',
              ts: window.firebase.database.ServerValue.TIMESTAMP
            })
            .catch(() => {});
        };
        writePulse();
        clearInterval(nfcTimerRef.current);
        nfcTimerRef.current = setInterval(writePulse, OrbiaConstants.NFC_HEARTBEAT_MS);

        db.ref('nfcTap').on('value', (snap) => {
          const map = snap.val() || {};
          const now = this.nowServerMs();
          const fresh = {};
          for (const [pUid, entry] of Object.entries(map)) {
            if (!entry || pUid === myUid || blocked[pUid]) continue;
            if (Math.abs(now - Number(entry.ts || 0)) < OrbiaConstants.NFC_PEER_FRESH_MS) {
              fresh[pUid] = { uid: pUid, ...entry };
              watchUserUid(pUid);
            }
          }
          setNfcRadarPeers(fresh);
        });
      },
      stopNfcRadarPresence() {
        clearInterval(nfcTimerRef.current);
        if (currentUser?.uid) {
          getDb()?.ref(`nfcTap/${currentUser.uid}`).remove().catch(() => {});
        }
      },
      async sendNfcConnectRequest(targetUid) {
        if (!currentUser?.uid || !targetUid) return;
        const db = getDb();
        const myUid = currentUser.uid;
        await db
          ?.ref(`nfcTap/${myUid}`)
          .set({
            uid: myUid,
            name: this.displayNameOf(myUid),
            username: currentUser.username || '',
            targetUid,
            ts: window.firebase.database.ServerValue.TIMESTAMP
          })
          .catch(() => {});
        await this.sendFollowRequest(targetUid);
      },

      // Profile & Settings
      async updateMyProfileName(newName) {
        if (!currentUser?.uid || !newName.trim()) return;
        const clean = newName.trim().slice(0, 40);
        await getDb()?.ref(`users/${currentUser.uid}/name`).set(clean);
        showToast('Name updated');
      },
      async updateMyProfilePhoto(dataUrl) {
        if (!currentUser?.uid) return;
        const db = getDb();
        if (dataUrl) {
          await db?.ref(`photos/${currentUser.uid}`).set(dataUrl);
          await db
            ?.ref(`users/${currentUser.uid}/pv`)
            .set(window.firebase.database.ServerValue.TIMESTAMP);
          showToast('Profile photo updated');
        } else {
          await db?.ref(`photos/${currentUser.uid}`).remove();
          await db?.ref(`users/${currentUser.uid}/pv`).remove();
          showToast('Profile photo removed');
        }
      },
      async updateUsernameWithCooldown(arg1, arg2, arg3 = false) {
        if (!currentUser?.uid) return { ok: false, error: 'Not signed in' };
        const hasTargetUid = typeof arg2 === 'string';
        const targetUid = hasTargetUid ? arg1 || currentUser.uid : currentUser.uid;
        const rawNewUsername = hasTargetUid ? arg2 : arg1;
        const bypassCooldown = Boolean(arg3);

        const clean = (rawNewUsername || '').trim().replace(/^@/, '').toLowerCase();
        if (!OrbiaConstants.USERNAME_REGEX.test(clean)) {
          return { ok: false, error: 'Use 3–20 letters, numbers, dot or underscore.' };
        }
        const profile = users[targetUid] || currentUser;
        const oldUname = profile?.username;
        if (clean === oldUname) return { ok: true };

        const changedAt = Number(profile?.usernameChangedAt || profile?.lastUsernameChange || 0);
        if (!bypassCooldown && changedAt > 0) {
          const elapsed = this.nowServerMs() - changedAt;
          if (elapsed < OrbiaConstants.USERNAME_COOLDOWN_MS) {
            const daysLeft =
              Math.floor((OrbiaConstants.USERNAME_COOLDOWN_MS - elapsed) / 86400000) + 1;
            return {
              ok: false,
              error: `Username can only be changed once every 14 days (${daysLeft} days remaining).`
            };
          }
        }

        const db = getDb();
        const taken = await db?.ref(`usernames/${clean}`).once('value');
        if (taken?.exists() && taken.val() !== targetUid) {
          return { ok: false, error: 'That username is already taken.' };
        }

        const svTs = window.firebase.database.ServerValue.TIMESTAMP;
        await db?.ref(`users/${targetUid}`).update({
          username: clean,
          usernameChangedAt: svTs,
          lastUsernameChange: svTs
        });
        await db?.ref(`usernames/${clean}`).set(targetUid).catch(() => {});
        if (profile?.email) {
          await db?.ref(`usernames/__em_${clean}`).set(profile.email).catch(() => {});
          await db?.ref(`usernameEmails/${clean}`).set(profile.email).catch(() => {});
        }
        if (oldUname && oldUname !== clean) {
          await db?.ref(`usernames/${oldUname}`).remove().catch(() => {});
          await db?.ref(`usernames/__em_${oldUname}`).remove().catch(() => {});
          await db?.ref(`usernameEmails/${oldUname}`).remove().catch(() => {});
        }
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
            getDb()
              ?.ref()
              .update({
                [`settings/${currentUser.uid}/privacy`]: {
                  lastSeenVisibility: next.lastSeenVisibility || 'everyone',
                  photoVisibility: next.photoVisibility || 'everyone',
                  emailVisibility: next.emailVisibility || 'everyone',
                  autoDelete24h: Boolean(next.autoDelete24h)
                },
                [`users/${currentUser.uid}/privacy`]: {
                  lastSeenVisibility: next.lastSeenVisibility || 'everyone',
                  photoVisibility: next.photoVisibility || 'everyone',
                  emailVisibility: next.emailVisibility || 'everyone',
                  autoDelete24h: Boolean(next.autoDelete24h)
                }
              })
              .catch(() => {});
          }
          return next;
        });
      },
      setChatWallpaper(peerIdOrDefault, wallpaperId) {
        const target = peerIdOrDefault || 'default';
        setChatWallpapers((prev) => {
          const next = { ...prev, [target]: wallpaperId, default: wallpaperId };
          writeLocalJson('orbia.chatWallpapers', next);
          return next;
        });
        if (currentUser?.uid) {
          const db = getDb();
          db?.ref(`settings/${currentUser.uid}/chatBgs/${target}`).set(wallpaperId).catch(() => {});
          db?.ref(`settings/${currentUser.uid}/chatBgs/default`).set(wallpaperId).catch(() => {});
        }
        showToast('Wallpaper updated');
      },

      // Reports & Admin Panel (matching StealthRepository.kt L2156-L2314)
      async submitReport(targetType, targetId, peerUid, reason, notes) {
        if (!currentUser?.uid) return;
        const db = getDb();
        const myUid = currentUser.uid;
        const repId = `rep_${Date.now()}_${myUid.slice(0, 4)}`;
        const targetName = this.displayNameOf(peerUid || targetId);
        const payload = {
          id: repId,
          reporterUid: myUid,
          reporterName: currentUser.name || currentUser.displayName || 'User',
          reporterUn: currentUser.username || '',
          targetType,
          targetId,
          peerUid: peerUid || targetId,
          targetName,
          reason,
          notes: (notes || '').trim().slice(0, 300),
          ts: this.nowServerMs()
        };
        await db?.ref(`statusMeta/admin_reports/${repId}`).set(payload).catch(() => {});
        await db?.ref(`reports/${repId}`).set(payload).catch(() => {});
        showToast('Report submitted');
      },
      watchAllUsersForAdmin() {
        const db = getDb();
        if (!db) return;
        db.ref('users').on('value', (snap) => {
          const map = snap.val() || {};
          const enriched = {};
          for (const [u, obj] of Object.entries(map)) {
            if (obj && typeof obj === 'object') enriched[u] = { uid: u, ...obj };
          }
          setUsers((prev) => ({ ...prev, ...enriched }));
        });
      },
      loadAdminReportsInbox() {
        const db = getDb();
        if (!db) return;
        const handleReports = (snap) => {
          const map = snap.val() || {};
          const list = Object.entries(map)
            .map(([id, r]) => ({ id, ...r }))
            .sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0));
          setAdminReports(list);
        };
        db.ref('statusMeta/admin_reports').limitToLast(50).on('value', handleReports);
      },
      async dismissAdminReport(reportId) {
        const db = getDb();
        await db?.ref(`statusMeta/admin_reports/${reportId}`).remove().catch(() => {});
        await db?.ref(`reports/${reportId}`).remove().catch(() => {});
      },
      async setUserVerifiedBadge(targetUid, verified) {
        const db = getDb();
        await db?.ref(`users/${targetUid}/verified`).set(verified ? true : null);
        await db?.ref(`users/${targetUid}/badge`).set(verified ? true : null);
      },
      async setUserAdminRole(targetUid, isAdminRole) {
        if (isAdminRole) await getDb()?.ref(`admins/${targetUid}`).set(true);
        else await getDb()?.ref(`admins/${targetUid}`).remove();
      },
      async setUserDisabled(targetUid, disabled) {
        if (disabled) await getDb()?.ref(`disabled/${targetUid}`).set(true);
        else await getDb()?.ref(`disabled/${targetUid}`).remove();
      },
      async publishAppUpdate(arg1, arg2, arg3, arg4, arg5) {
        const hasVersionCode = typeof arg5 !== 'undefined';
        const versionCode = hasVersionCode ? Number(arg1 || 1) : 1;
        const versionName = hasVersionCode ? arg2 : arg1;
        const apkUrl = hasVersionCode ? arg3 : arg2;
        const notes = hasVersionCode ? arg4 : arg3;
        const force = Boolean(hasVersionCode ? arg5 : arg4);

        await getDb()?.ref('appUpdate').set({
          versionCode,
          versionName: (versionName || '').trim(),
          apkUrl: (apkUrl || '').trim(),
          downloadUrl: (apkUrl || '').trim(),
          notes: (notes || '').trim().slice(0, 500),
          force,
          forceUpdate: force,
          ts: window.firebase.database.ServerValue.TIMESTAMP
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
    activeChatMessages,
    peerPrivacy,
    adminUids,
    activePeerId,
    typingMap
  ]);

  const isAdmin = useMemo(() => {
    if (!currentUser?.uid) return false;
    const uname = (currentUser.username || '').toLowerCase();
    const email = (currentUser.email || '').toLowerCase();
    return (
      Boolean(adminUids[currentUser.uid]) ||
      Boolean(currentUser.isAdmin) ||
      email === 'admin@cognito.app' ||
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
      activePinnedMessage,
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
      peerPrivacy,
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
      activePinnedMessage,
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
      peerPrivacy,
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
      <div
        key={navRoute}
        className={`orbia-screen-layer${navIsPop ? ' orbia-screen-layer--pop' : ''}`}
      >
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
          onPickProfilePhoto={(cb) =>
            triggerPickImageDataUrl((url) => {
              if (typeof cb === 'function') cb(url);
              else repository.updateMyProfilePhoto(url);
            })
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

      {photoViewerState && (() => {
        const rawUrl = photoViewerState.photoDataUrl || '';
        const isSquareProfile = rawUrl.startsWith('square:');
        const cleanUrl = isSquareProfile ? rawUrl.slice(7) : rawUrl;
        return (
          <PhotoViewerOverlay
            photoDataUrl={cleanUrl}
            title={isSquareProfile ? 'Profile Photo' : photoViewerState.title}
            isSquareProfile={isSquareProfile}
            onDismiss={() => setPhotoViewerState(null)}
          />
        );
      })()}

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
      {appUpdate && (appUpdate.forceUpdate || appUpdate.force) && (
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
