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
   1. PERSISTENT LOCAL STORAGE & HYBRID SET/MAP HELPERS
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

/**
 * Creates a Set that also mirrors its entries as boolean properties on the instance,
 * so both `collection.has(uid)` and `collection[uid]` work seamlessly across all screens.
 */
function createHybridSet(iterable = []) {
  const s = new Set(iterable);
  for (const item of s) {
    if (item) s[item] = true;
  }
  return s;
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. MAIN APP HOST (Exact 1:1 port of MainActivity.kt + StealthRepository.kt + WebRtcCallManager.kt)
   ═══════════════════════════════════════════════════════════════════════════ */

export default function App() {
  const [firebaseReady, setFirebaseReady] = useState(false);

  // Core reactive state matching StealthRepository.kt StateFlows
  const [currentUser, setCurrentUser] = useState(null);
  const [authInitializing, setAuthInitializing] = useState(true);
  const [users, setUsers] = useState({});
  const [photos, setPhotos] = useState({});
  const [presence, setPresence] = useState({});
  const [contacts, setContacts] = useState({});
  const [incomingRequests, setIncomingRequests] = useState({});
  const [sentRequests, setSentRequests] = useState(() => createHybridSet());
  const [blocked, setBlocked] = useState({});
  const [userChats, setUserChats] = useState({});
  const [groups, setGroups] = useState({});
  const [statuses, setStatuses] = useState({});
  const [activeChatMessages, setActiveChatMessages] = useState([]);
  const [activePinnedMessage, setActivePinnedMessage] = useState(null);
  const [readReceipts, setReadReceipts] = useState({});
  const [typingMap, setTypingMap] = useState({});
  const [nfcRadarPeers, setNfcRadarPeers] = useState({});
  const [adminUids, setAdminUids] = useState(() => createHybridSet());
  const [disabledUids, setDisabledUids] = useState(() => createHybridSet());
  const [adminReports, setAdminReports] = useState([]);
  const [appUpdate, setAppUpdate] = useState(null);
  const [clearedChats, setClearedChats] = useState({});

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
      lastSeen: 'everyone',
      profilePhoto: 'everyone',
      status: 'everyone',
      autoDelete24h: false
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
  const watchedCallPeersRef = useRef(new Set());
  const handledCallIdsRef = useRef(new Set());
  const activeChatUnsubsRef = useRef([]);
  const nfcTimerRef = useRef(null);
  const nfcListenerUnsubRef = useRef(null);
  const adminUsersWatchingRef = useRef(false);
  const adminReportsWatchingRef = useRef(false);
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

  // Normalize user object from Firebase RTDB users/{uid}
  const normalizeUserSnap = (uid, val, existing = {}) => {
    if (!val || typeof val !== 'object') return null;
    const name =
      val.name ||
      val.displayName ||
      existing.name ||
      existing.displayName ||
      '';
    const username = (val.username || val.un || existing.username || '')
      .trim()
      .replace(/^@/, '')
      .toLowerCase();
    const email = val.email || existing.email || '';
    const verified = Boolean(val.verified || val.badge);
    const badge = Boolean(val.badge || val.verified);
    const pv = Number(val.pv || existing.pv || 0);
    const usernameChangedAt = Number(
      val.usernameChangedAt || val.lastUsernameChange || existing.usernameChangedAt || 0
    );
    const createdAt = Number(val.createdAt || existing.createdAt || 0);
    return {
      ...existing,
      ...val,
      uid,
      name,
      displayName: name,
      username,
      email,
      verified,
      badge,
      pv,
      usernameChangedAt,
      createdAt
    };
  };

  // Watch individual user profile, email metadata, photo, and presence (StealthRepository.kt L858-L984)
  const watchUserUid = (uid) => {
    if (!uid || OrbiaConstants.isGroup(uid) || watchedUserUidsRef.current.has(uid)) return;
    if (!window.firebase?.database) return;
    watchedUserUidsRef.current.add(uid);
    const db = window.firebase.database();

    db.ref(`users/${uid}`).on('value', (snap) => {
      const val = snap.val();
      if (val && typeof val === 'object') {
        setUsers((prev) => {
          const normalized = normalizeUserSnap(uid, val, prev[uid]);
          return normalized ? { ...prev, [uid]: normalized } : prev;
        });
      }
    });



    db.ref(`photos/${uid}`).on('value', (snap) => {
      const val = snap.val();
      const photoUrl =
        typeof val === 'string' ? val : val?.dataUrl || val?.photo || null;
      setPhotos((prev) => {
        if (photoUrl) {
          return prev[uid] === photoUrl ? prev : { ...prev, [uid]: photoUrl };
        }
        if (!(uid in prev)) return prev;
        const next = { ...prev };
        delete next[uid];
        return next;
      });
    });

    db.ref(`presence/${uid}`).on('value', (snap) => {
      const val = snap.val();
      if (val && typeof val === 'object') {
        const online = Boolean(val.online || val.state === 'online');
        const lastSeen = Number(val.lastSeen || val.ts || 0);
        setPresence((prev) => ({
          ...prev,
          [uid]: { ...val, online, lastSeen }
        }));
      }
    });
  };

  // Watch incoming call signaling under chats/{cid}/calls (StealthRepository.kt L1034-L1109)
  const watchContactCalls = (myUid, peerUid) => {
    if (!myUid || !peerUid || OrbiaConstants.isGroup(peerUid) || peerUid === myUid) return;
    if (!window.firebase?.database) return;
    const pairKey = `${myUid}_${peerUid}`;
    if (watchedCallPeersRef.current.has(pairKey)) return;
    watchedCallPeersRef.current.add(pairKey);

    const db = window.firebase.database();
    const cid = OrbiaConstants.chatId(myUid, peerUid);
    const callsRef = db.ref(`chats/${cid}/calls`).limitToLast(5);

    const handleCallSnap = (snap) => {
      const data = snap.val();
      const callId = snap.key;
      if (!data || !callId) return;
      const callerUid = data.callerUid || data.caller || data.from || peerUid;
      const calleeUid = data.calleeUid || (callerUid !== myUid ? myUid : '');
      const status = data.status || data.state || '';
      const createdAt = Number(data.createdAt || data.ts || 0);
      if (callerUid === myUid || calleeUid !== myUid || status !== 'ringing') return;
      const age = Math.abs(Date.now() + serverOffsetRef.current - createdAt);
      if (createdAt > 0 && age > 90000) return;
      if (handledCallIdsRef.current.has(callId)) return;
      handledCallIdsRef.current.add(callId);

      watchUserUid(callerUid);
      const isVideo = Boolean(data.isVideo || data.type === 'video' || data.mode === 'video');
      setCallSession((prev) => {
        if (prev.state !== 'IDLE' && prev.state !== 'ENDED') return prev;
        OrbiaSounds.startIncomingRingtone();
        return {
          state: 'INCOMING_RINGING',
          callId,
          cid,
          peerUid: callerUid,
          isVideo,
          isIncoming: true,
          isMicMuted: false,
          isSpeakerOn: isVideo,
          isCameraEnabled: isVideo,
          isMinimized: false,
          durationSec: 0,
          remoteOffer: data.offer || null
        };
      });
    };

    callsRef.on('child_added', handleCallSnap);
    callsRef.on('child_changed', handleCallSnap);
  };

  // Firebase Auth & Core Realtime Listeners (StealthRepository.kt L474-L855)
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

    let cleanupUserListeners = null;

    const unsubAuth = auth.onAuthStateChanged((fbUser) => {
      if (cleanupUserListeners) {
        cleanupUserListeners();
        cleanupUserListeners = null;
      }

      if (!fbUser) {
        setCurrentUser(null);
        setAuthInitializing(false);
        return;
      }

      const uid = fbUser.uid;
      const fallbackEmail = fbUser.email || '';
      const fallbackName =
        fbUser.displayName || (fallbackEmail || 'Stealth User').split('@')[0];

      setCurrentUser((prev) => ({
        ...(prev?.uid === uid ? prev : {}),
        uid,
        email: fallbackEmail || prev?.email || '',
        name: prev?.name || fallbackName,
        displayName: prev?.displayName || fallbackName,
        username: prev?.username || ''
      }));
      setAuthInitializing(false);
      watchUserUid(uid);

      // Save email metadata without overwriting existing profile name
      if (fallbackEmail) {
        db.ref(`userMeta/${uid}/email`).set(fallbackEmail).catch(() => {});
      }

      // Presence heartbeat (StealthRepository.kt L540-L579)
      const myPresRef = db.ref(`presence/${uid}`);
      const updateMyPres = (online) => {
        myPresRef
          .set({
            online,
            state: online ? 'online' : 'offline',
            lastSeen: window.firebase.database.ServerValue.TIMESTAMP,
            ts: window.firebase.database.ServerValue.TIMESTAMP
          })
          .catch(() => {});
      };
      updateMyPres(true);
      try {
        myPresRef.onDisconnect().set({
          online: false,
          state: 'offline',
          lastSeen: window.firebase.database.ServerValue.TIMESTAMP,
          ts: window.firebase.database.ServerValue.TIMESTAMP
        });
      } catch {}

      const hbInterval = setInterval(
        () => updateMyPres(true),
        OrbiaConstants.PRESENCE_HEARTBEAT_MS
      );

      // 1. Own User Profile (`users/{uid}`)
      const myUserRef = db.ref(`users/${uid}`);
      const onMyUser = (snap) => {
        const val = snap.val();
        if (!val || typeof val !== 'object') {
          // Initialize minimal user node only if completely absent
          myUserRef
            .update({
              name: fallbackName,
              email: fallbackEmail,
              createdAt: window.firebase.database.ServerValue.TIMESTAMP
            })
            .catch(() => {});
          return;
        }
        const normalized = normalizeUserSnap(uid, val, {
          name: fallbackName,
          email: fallbackEmail
        });
        if (normalized) {
          setUsers((prev) => ({ ...prev, [uid]: normalized }));
          setCurrentUser((prev) =>
            prev
              ? {
                  ...prev,
                  ...normalized,
                  email: normalized.email || prev.email || fallbackEmail
                }
              : normalized
          );
          if (normalized.username) {
            db.ref(`usernames/${normalized.username}`).set(uid).catch(() => {});
            if (normalized.email) {
              db.ref(`usernames/__em_${normalized.username}`)
                .set(normalized.email)
                .catch(() => {});
              db.ref(`usernameEmails/${normalized.username}`)
                .set(normalized.email)
                .catch(() => {});
            }
          }
        }
      };
      myUserRef.on('value', onMyUser);

      // 2. Own Profile Photo (`photos/{uid}`)
      const myPhotoRef = db.ref(`photos/${uid}`);
      const onMyPhoto = (snap) => {
        const val = snap.val();
        const photoUrl =
          typeof val === 'string' ? val : val?.dataUrl || val?.photo || null;
        setPhotos((prev) => {
          if (photoUrl) return { ...prev, [uid]: photoUrl };
          const next = { ...prev };
          delete next[uid];
          return next;
        });
        setCurrentUser((prev) =>
          prev ? { ...prev, photoDataUrl: photoUrl } : prev
        );
      };
      myPhotoRef.on('value', onMyPhoto);

      // 3. Contacts (`contacts/{uid}`)
      const contactsRef = db.ref(`contacts/${uid}`);
      const onContacts = (snap) => {
        const raw = snap.val() || {};
        const map = {};
        Object.keys(raw).forEach((k) => {
          if (raw[k]) {
            map[k] = true;
            watchUserUid(k);
            watchContactCalls(uid, k);
          }
        });
        setContacts(map);
      };
      contactsRef.on('value', onContacts);

      // 4. Incoming Requests: `requests/{uid}` (StealthRepository.kt L686)
      const requestsRef = db.ref(`requests/${uid}`);
      const onRequestsA = (snap) => {
        const raw = snap.val() || {};
        const next = {};
        Object.entries(raw).forEach(([fromUid, v]) => {
          if (!v) return;
          if (typeof v === 'object' && v.status && v.status !== 'pending') return;
          next[fromUid] = typeof v === 'object' ? Number(v.ts || Date.now()) : Number(v || Date.now());
          watchUserUid(fromUid);
        });
        setIncomingRequests(next);
      };
      requestsRef.on('value', onRequestsA);

      // 5. Outgoing Sent Requests (`settings/{uid}/sentRequests`)
      const followSentRef = db.ref(`settings/${uid}/sentRequests`);
      const onFollowSent = (snap) => {
        const raw = snap.val() || {};
        setSentRequests(createHybridSet(Object.keys(raw).filter((k) => Boolean(raw[k]))));
      };
      followSentRef.on('value', onFollowSent);

      // 6. Blocked Users: `blocks/{uid}` (StealthRepository.kt L709)
      const blocksRef = db.ref(`blocks/${uid}`);
      const onBlocksA = (snap) => {
        const raw = snap.val() || {};
        setBlocked(raw);
        Object.keys(raw).forEach(watchUserUid);
      };
      blocksRef.on('value', onBlocksA);

      // 7. User Settings (`settings/{uid}/privacy`, `settings/{uid}/chatBgs`, `settings/{uid}/clearedChats`)
      const privacyRef = db.ref(`settings/${uid}/privacy`);
      const onPrivacy = (snap) => {
        const val = snap.val();
        if (val && typeof val === 'object') {
          setPrivacySettingsState((prev) => {
            const next = {
              ...prev,
              ...val,
              lastSeenVisibility: val.lastSeenVisibility || val.lastSeen || prev.lastSeenVisibility || 'everyone',
              photoVisibility: val.photoVisibility || val.profilePhoto || prev.photoVisibility || 'everyone',
              lastSeen: val.lastSeenVisibility || val.lastSeen || prev.lastSeen || 'everyone',
              profilePhoto: val.photoVisibility || val.profilePhoto || prev.profilePhoto || 'everyone',
              autoDelete24h: Boolean(val.autoDelete24h)
            };
            writeLocalJson('orbia.privacySettings', next);
            return next;
          });
        }
      };
      privacyRef.on('value', onPrivacy);

      const chatBgsRef = db.ref(`settings/${uid}/chatBgs`);
      const onChatBgs = (snap) => {
        const val = snap.val();
        if (val && typeof val === 'object') {
          setChatWallpapers((prev) => {
            const next = { ...prev, ...val };
            writeLocalJson('orbia.chatWallpapers', next);
            return next;
          });
        }
      };
      chatBgsRef.on('value', onChatBgs);

      const clearedRef = db.ref(`settings/${uid}/clearedChats`);
      const onCleared = (snap) => {
        setClearedChats(snap.val() || {});
      };
      clearedRef.on('value', onCleared);

      // 8. User Chats (`userChats/{uid}`) — normalize both Kotlin (`last`, `ts`, `from`, `unread`, `pinned`) & Web fields
      const userChatsRef = db.ref(`userChats/${uid}`);
      const onUserChats = (snap) => {
        const raw = snap.val() || {};
        const normalizedMap = {};
        const pinnedFromDb = [];
        Object.entries(raw).forEach(([peerId, item]) => {
          if (!item || typeof item !== 'object') return;
          const lastMsg = item.last ?? item.lastMsg ?? '';
          const lastTime = Number(item.ts || item.lastTime || 0);
          const lastSender = item.from || item.lastSender || '';
          const unreadCount = Number(item.unread || 0);
          const isPinned = Boolean(item.pinned);
          if (isPinned) pinnedFromDb.push(peerId);
          normalizedMap[peerId] = {
            ...item,
            peerId,
            last: lastMsg,
            lastMsg,
            ts: lastTime,
            lastTime,
            from: lastSender,
            lastSender,
            unread: unreadCount,
            manualUnread: Boolean(item.manualUnread || unreadCount > 0),
            pinned: isPinned,
            muted: Boolean(item.muted)
          };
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
            watchContactCalls(uid, peerId);
          }
        });
        setUserChats(normalizedMap);
        if (pinnedFromDb.length > 0) {
          setPinnedPeers((prev) => {
            const merged = Array.from(new Set([...prev, ...pinnedFromDb])).slice(0, 9);
            writeLocalJson('orbia.pinnedPeers', merged);
            return merged;
          });
        }
      };
      userChatsRef.on('value', onUserChats);

      // 9. Status Stories (`statuses`) — normalize both Kotlin (`mediaDataUrl`, `bgColor`, `viewers`) & Web fields
      const statusesRef = db.ref('statuses');
      const onStatuses = (snap) => {
        const raw = snap.val() || {};
        const normalized = {};
        Object.entries(raw).forEach(([ownerUid, bucket]) => {
          if (!bucket || typeof bucket !== 'object') return;
          watchUserUid(ownerUid);
          const list = Object.entries(bucket)
            .map(([storyId, s]) => {
              if (!s || typeof s !== 'object') return null;
              const media = s.mediaDataUrl || s.photo || null;
              const bg = s.bgColor || s.bg || '#0A84FF';
              const viewers = s.viewers || s.views || {};
              return {
                ...s,
                id: s.id || storyId,
                ownerUid: s.ownerUid || s.uid || ownerUid,
                uid: s.uid || s.ownerUid || ownerUid,
                text: s.text || '',
                mediaDataUrl: media,
                photo: media,
                bgColor: bg,
                bg,
                ts: Number(s.ts || s.timestamp || 0),
                viewers,
                views: viewers
              };
            })
            .filter(Boolean)
            .sort((a, b) => a.ts - b.ts);
          if (list.length > 0) {
            normalized[ownerUid] = list;
          }
        });
        setStatuses(normalized);
      };
      statusesRef.on('value', onStatuses);

      // 10. Admins (`admins` and `admins/{uid}`) — store as Hybrid Set so `.has(uid)` and `[uid]` both work!
      let allAdminsMap = {};
      let myAdminFlag = false;
      const syncAdmins = () => {
        const activeIds = Object.keys(allAdminsMap).filter((k) => Boolean(allAdminsMap[k]));
        if (myAdminFlag && !activeIds.includes(uid)) activeIds.push(uid);
        setAdminUids(createHybridSet(activeIds));
      };
      const adminsRef = db.ref('admins');
      const onAdmins = (snap) => {
        allAdminsMap = snap.val() || {};
        syncAdmins();
      };
      const myAdminRef = db.ref(`admins/${uid}`);
      const onMyAdmin = (snap) => {
        const v = snap.val();
        myAdminFlag = v === true || v === 1 || v === 'true';
        syncAdmins();
      };
      adminsRef.on('value', onAdmins);
      myAdminRef.on('value', onMyAdmin);

      // 11. Disabled Accounts (`disabled` from StealthRepository.kt L506/L728)
      const disabledRef = db.ref('disabled');
      const onDisabledA = (snap) => {
        const raw = snap.val() || {};
        const activeIds = Object.keys(raw).filter((k) => Boolean(raw[k]));
        setDisabledUids(createHybridSet(activeIds));
      };
      disabledRef.on('value', onDisabledA);

      // 12. App Update (`appUpdate` — normalize `apkUrl`/`downloadUrl` and `force`/`forceUpdate`)
      const appUpdateRef = db.ref('appUpdate');
      const onAppUpdate = (snap) => {
        const val = snap.val();
        if (!val || typeof val !== 'object' || !val.versionName) {
          setAppUpdate(null);
          return;
        }
        setAppUpdate({
          ...val,
          versionCode: Number(val.versionCode || 1),
          versionName: val.versionName || '',
          apkUrl: val.apkUrl || val.downloadUrl || '',
          downloadUrl: val.downloadUrl || val.apkUrl || '',
          notes: val.notes || '',
          force: Boolean(val.force || val.forceUpdate),
          forceUpdate: Boolean(val.forceUpdate || val.force)
        });
      };
      appUpdateRef.on('value', onAppUpdate);

      cleanupUserListeners = () => {
        clearInterval(hbInterval);
        myUserRef.off('value', onMyUser);
        myPhotoRef.off('value', onMyPhoto);
        contactsRef.off('value', onContacts);
        requestsRef.off('value', onRequestsA);
        followSentRef.off('value', onFollowSent);
        blocksRef.off('value', onBlocksA);
        privacyRef.off('value', onPrivacy);
        chatBgsRef.off('value', onChatBgs);
        clearedRef.off('value', onCleared);
        userChatsRef.off('value', onUserChats);
        statusesRef.off('value', onStatuses);
        adminsRef.off('value', onAdmins);
        myAdminRef.off('value', onMyAdmin);
        disabledRef.off('value', onDisabledA);
        appUpdateRef.off('value', onAppUpdate);
      };
    });

    return () => {
      if (cleanupUserListeners) cleanupUserListeners();
      unsubAuth && unsubAuth();
    };
  }, [firebaseReady]);

  // Active Conversation Realtime Listeners (messages, pinnedMsg, typing, readReceipts)
  useEffect(() => {
    activeChatUnsubsRef.current.forEach((fn) => fn());
    activeChatUnsubsRef.current = [];

    if (!currentUser?.uid || !activePeerId || !window.firebase?.database) {
      setActiveChatMessages([]);
      setActivePinnedMessage(null);
      return;
    }

    const myUid = currentUser.uid;
    const cid = OrbiaConstants.chatId(myUid, activePeerId);
    const db = window.firebase.database();
    const clearedAt = Number(clearedChats?.[activePeerId] || 0);

    const msgsRef = db.ref(`chats/${cid}/messages`).limitToLast(250);
    const onMsgs = (snap) => {
      const raw = snap.val() || {};
      const list = Object.entries(raw)
        .map(([key, m]) => {
          if (!m || typeof m !== 'object') return null;
          const ts = Number(m.timestamp || m.ts || 0);
          if (clearedAt > 0 && ts <= clearedAt) return null;
          const senderUid = m.uid || m.sender || '';
          const delMap = m.del || m.deletedBy || {};
          if (delMap && delMap[myUid]) return null;
          return {
            ...m,
            key,
            uid: senderUid,
            sender: senderUid,
            timestamp: ts,
            ts,
            replyUid: m.replyUid || m.replySender || '',
            replySender: m.replySender || m.replyUid || '',
            editHistory: m.edits || m.editHistory || null,
            deletedBy: delMap
          };
        })
        .filter(Boolean)
        .sort((a, b) => a.timestamp - b.timestamp);
      setActiveChatMessages(list);

      // Mark read receipt & clear unread counter
      if (localStorage.getItem('orbia.readReceipts') !== 'false') {
        const now = Date.now() + serverOffsetRef.current;
        db.ref(`chats/${cid}/read/${myUid}`).set(now).catch(() => {});
        db.ref(`userChats/${myUid}/${activePeerId}/readTs`).set(now).catch(() => {});
        db.ref(`userChats/${myUid}/${activePeerId}/unread`).set(0).catch(() => {});
        db.ref(`userChats/${myUid}/${activePeerId}/manualUnread`).remove().catch(() => {});
      }
    };
    msgsRef.on('value', onMsgs);

    const pinRef = db.ref(`chats/${cid}/pinnedMsg`);
    const onPin = (snap) => {
      const val = snap.val();
      setActivePinnedMessage(val && val.key ? val : null);
    };
    pinRef.on('value', onPin);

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
      pinRef.off('value', onPin);
      readRef.off('value', onRead);
      typingRef.off('value', onTyping);
    });
  }, [currentUser?.uid, activePeerId, clearedChats]);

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
        } catch {}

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
            const cid = OrbiaConstants.chatId(currentUser.uid, peerUid);
            const callNodeRef = db.ref(`chats/${cid}/calls/${callId}`);
            await callNodeRef.set({
              callId,
              callerUid: currentUser.uid,
              calleeUid: peerUid,
              from: currentUser.uid,
              isVideo: Boolean(isVideo),
              type: isVideo ? 'video' : 'audio',
              status: 'ringing',
              offer: { type: offer.type, sdp: offer.sdp },
              createdAt: window.firebase.database.ServerValue.TIMESTAMP,
              ts: window.firebase.database.ServerValue.TIMESTAMP
            });

            const ansRef = callNodeRef.child('answer');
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
            const cid = callSession.cid || OrbiaConstants.chatId(currentUser.uid, callSession.peerUid);
            await window.firebase
              .database()
              .ref(`chats/${cid}/calls/${callSession.callId}`)
              .update({
                status: 'connected',
                answer: { type: answer.type, sdp: answer.sdp }
              });
          }
        } catch {}

        setCallSession((prev) => ({ ...prev, state: 'CONNECTED' }));
        startDurationTimer();
      },
      declineIncomingCall() {
        const { peerUid, isVideo, callId } = callSession;
        cleanupCall();
        if (window.firebase?.database && currentUser?.uid && peerUid && callId) {
          const cid = OrbiaConstants.chatId(currentUser.uid, peerUid);
          window.firebase
            .database()
            .ref(`chats/${cid}/calls/${callId}/status`)
            .set('declined')
            .catch(() => {});
        }
        if (peerUid) {
          repository.sendCallSummaryEvent(peerUid, isVideo ? 'video' : 'audio', 'declined', 0);
        }
        setCallSession((prev) => ({ ...prev, state: 'IDLE' }));
      },
      endActiveCall() {
        const { peerUid, isVideo, durationSec, state: st, callId } = callSession;
        cleanupCall();
        if (window.firebase?.database && currentUser?.uid && peerUid && callId) {
          const cid = OrbiaConstants.chatId(currentUser.uid, peerUid);
          window.firebase
            .database()
            .ref(`chats/${cid}/calls/${callId}/status`)
            .set('ended')
            .catch(() => {});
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

  // Compute Admin status (StealthRepository.kt L520-L535)
  const isAdmin = useMemo(() => {
    if (!currentUser?.uid) return false;
    const uname = (currentUser.username || '').toLowerCase();
    const email = (currentUser.email || '').toLowerCase();
    return (
      Boolean(adminUids.has ? adminUids.has(currentUser.uid) : adminUids[currentUser.uid]) ||
      Boolean(currentUser.isAdmin) ||
      email === 'admin@cognito.app' ||
      uname === 'admin' ||
      uname === 'hrithik' ||
      uname === 'orbia'
    );
  }, [currentUser, adminUids]);

  // Unified StealthRepository instance matching every method in StealthRepository.kt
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
          return (
            currentUser?.name ||
            users[id]?.name ||
            currentUser?.displayName ||
            'Me'
          );
        }
        const u = users[id];
        return (
          u?.name ||
          u?.displayName ||
          (u?.username ? `@${u.username}` : '') ||
          userChats[id]?.senderName ||
          userChats[id]?.name ||
          'Stealth User'
        );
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
            ([u, ts]) =>
              u !== currentUser?.uid && now - Number(ts || 0) < OrbiaConstants.TYPING_FRESH_MS
          );
        }
        return now - Number(map[peerId] || 0) < OrbiaConstants.TYPING_FRESH_MS;
      },

      // Auth methods (StealthRepository.kt L247-L448)
      async resolveUsernameToEmail(rawInput) {
        const trimmed = (rawInput || '').trim();
        if (trimmed.includes('@') && !trimmed.startsWith('@')) return trimmed;
        const cleanU = trimmed.replace(/^@/, '').toLowerCase();
        const db = getDb();
        if (!db || !cleanU) return null;

        try {
          const directSnap = await db.ref(`usernames/__em_${cleanU}`).once('value');
          if (typeof directSnap.val() === 'string' && directSnap.val().includes('@')) {
            return directSnap.val();
          }
        } catch {}

        try {
          const emSnap = await db.ref(`usernameEmails/${cleanU}`).once('value');
          if (typeof emSnap.val() === 'string' && emSnap.val().includes('@')) {
            return emSnap.val();
          }
        } catch {}

        try {
          const uidSnap = await db.ref(`usernames/${cleanU}`).once('value');
          const targetUid = uidSnap.val();
          if (typeof targetUid === 'string' && targetUid) {
            const metaSnap = await db.ref(`userMeta/${targetUid}/email`).once('value');
            if (typeof metaSnap.val() === 'string' && metaSnap.val().includes('@')) {
              return metaSnap.val();
            }
            const userEmailSnap = await db.ref(`users/${targetUid}/email`).once('value');
            if (typeof userEmailSnap.val() === 'string' && userEmailSnap.val().includes('@')) {
              return userEmailSnap.val();
            }
          }
        } catch {}

        return null;
      },

      async signIn(loginInput, password) {
        try {
          const auth = getAuth();
          const db = getDb();
          if (!auth || !db) return { ok: false, error: 'Firebase initializing' };
          let email = (loginInput || '').trim();
          if (!email.includes('@') || email.startsWith('@')) {
            const resolved = await this.resolveUsernameToEmail(email);
            if (!resolved) {
              return { ok: false, error: 'No account found with that @username' };
            }
            email = resolved;
          }
          const cred = await auth.signInWithEmailAndPassword(email, password);
          const uid = cred.user?.uid;
          if (uid) {
            const disSnap = await db.ref(`disabled/${uid}`).once('value');
            if (disSnap.val() === true) {
              await auth.signOut();
              return { ok: false, error: 'This account has been disabled by an administrator.' };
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
          const cleanUname = (username || '').trim().replace(/^@/, '').toLowerCase();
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
          const cleanEmail = (email || '').trim();
          const cred = await auth.createUserWithEmailAndPassword(cleanEmail, password);
          const uid = cred.user.uid;
          try {
            await cred.user.updateProfile({ displayName: name.trim() });
          } catch {}
          const now = window.firebase.database.ServerValue.TIMESTAMP;
          const profile = {
            uid,
            name: name.trim(),
            displayName: name.trim(),
            username: cleanUname,
            email: cleanEmail,
            verified: false,
            badge: false,
            pv: 0,
            usernameChangedAt: now,
            createdAt: now
          };
          await db.ref(`users/${uid}`).set(profile);
          await db.ref(`userMeta/${uid}/email`).set(cleanEmail);
          await db.ref(`usernames/${cleanUname}`).set(uid);
          await db.ref(`usernames/__em_${cleanUname}`).set(cleanEmail);
          await db.ref(`usernameEmails/${cleanUname}`).set(cleanEmail);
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
            const resolved = await this.resolveUsernameToEmail(email);
            if (!resolved) {
              return { ok: false, error: 'Could not find email for that username' };
            }
            email = resolved;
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
              state: 'offline',
              lastSeen: window.firebase.database.ServerValue.TIMESTAMP,
              ts: window.firebase.database.ServerValue.TIMESTAMP
            });
          }
          await getAuth()?.signOut();
          setCurrentUser(null);
          setNavRoute('MessagesList');
          setActivePeerId(null);
        } catch {}
      },

      // Search & Friend Requests (StealthRepository.kt L1745-L1825)
      async searchExactUsername(raw) {
        const clean = (raw || '').trim().replace(/^@/, '').toLowerCase();
        if (!clean) return { uid: null, users: [] };
        try {
          const db = getDb();
          if (!db) return { uid: null, users: [] };
          const snap = await db.ref(`usernames/${clean}`).once('value');
          const targetUid = snap.val();
          if (typeof targetUid === 'string' && targetUid) {
            watchUserUid(targetUid);
            const uSnap = await db.ref(`users/${targetUid}`).once('value');
            const uVal = uSnap.val() || {};
            const normalized = normalizeUserSnap(targetUid, uVal, { username: clean }) || {
              uid: targetUid,
              name: clean,
              username: clean
            };
            setUsers((prev) => ({ ...prev, [targetUid]: normalized }));
            return { uid: targetUid, users: [normalized] };
          }
          const qSnap = await db
            .ref('users')
            .orderByChild('username')
            .equalTo(clean)
            .limitToFirst(5)
            .once('value');
          const val = qSnap.val();
          if (val && typeof val === 'object') {
            const list = Object.entries(val).map(([uId, uObj]) => {
              watchUserUid(uId);
              return (
                normalizeUserSnap(uId, uObj, { username: clean }) || {
                  uid: uId,
                  name: uObj?.name || clean,
                  username: clean
                }
              );
            });
            if (list.length > 0) {
              return { uid: list[0].uid, users: list };
            }
          }
        } catch {}
        return { uid: null, users: [] };
      },

      async sendFollowRequest(targetUid) {
        if (!currentUser?.uid || !targetUid || targetUid === currentUser.uid) return;
        const db = getDb();
        if (!db) return;
        const myUid = currentUser.uid;
        const now = this.nowServerMs();
        await db.ref(`requests/${targetUid}/${myUid}`).set({
          ts: window.firebase.database.ServerValue.TIMESTAMP,
          status: 'pending'
        });
        await db.ref(`settings/${myUid}/sentRequests/${targetUid}`).set(now).catch(() => {});
        setSentRequests((prev) => createHybridSet([...prev, targetUid]));
        showToast('Contact request sent');
      },

      async acceptFollowRequest(fromUid) {
        if (!currentUser?.uid || !fromUid) return;
        const db = getDb();
        if (!db) return;
        const myUid = currentUser.uid;
        const now = window.firebase.database.ServerValue.TIMESTAMP;
        await db.ref(`contacts/${myUid}/${fromUid}`).set(now);
        await db.ref(`contacts/${fromUid}/${myUid}`).set(now);
        await db.ref(`requests/${myUid}/${fromUid}`).remove();
        await db.ref(`requests/${fromUid}/${myUid}`).remove().catch(() => {});
        showToast('Added to contacts');
      },

      async declineFollowRequest(fromUid) {
        if (!currentUser?.uid || !fromUid) return;
        const db = getDb();
        if (!db) return;
        const myUid = currentUser.uid;
        await db.ref(`requests/${myUid}/${fromUid}`).remove();
      },

      // Messaging & Conversations (StealthRepository.kt L1338-L1620)
      async sendMessage(peerId, text, options = {}) {
        if (!currentUser?.uid || !peerId) return;
        const db = getDb();
        const myUid = currentUser.uid;
        const cid = OrbiaConstants.chatId(myUid, peerId);
        const now = this.nowServerMs();
        const replyUid =
          options.replyToMessage?.uid || options.replyToMessage?.sender || '';
        const payload = {
          uid: myUid,
          sender: myUid,
          text: text || '',
          timestamp: now,
          ts: now,
          ...(options.photoDataUrl ? { th: options.photoDataUrl } : {}),
          ...(options.replyToMessage
            ? {
                replyTo: options.replyToMessage.key,
                replyText: OrbiaPreviewFormatter.cleanPreviewText(
                  options.replyToMessage.text || 'Photo'
                ),
                replyUid,
                replySender: this.displayNameOf(replyUid)
              }
            : {})
        };

        if (db) {
          const msgRef = db.ref(`chats/${cid}/messages`).push();
          await msgRef.set(payload);
          const preview = options.photoDataUrl && !text ? '📷 Photo' : text;
          const mySenderName = this.displayNameOf(myUid);
          const myChatMeta = {
            last: preview,
            lastMsg: preview,
            ts: now,
            lastTime: now,
            from: myUid,
            lastSender: myUid,
            senderName: mySenderName,
            unread: 0
          };
          if (OrbiaConstants.isGroup(peerId)) {
            const members = Object.keys(groups[peerId]?.members || { [myUid]: 'admin' });
            await Promise.all(
              members.map(async (mUid) => {
                if (mUid === myUid) {
                  await db
                    .ref(`userChats/${mUid}/${peerId}`)
                    .update({ ...myChatMeta, name: groups[peerId]?.name || 'Group' });
                } else {
                  const uSnap = await db
                    .ref(`userChats/${mUid}/${peerId}/unread`)
                    .once('value');
                  const nextUnread = Number(uSnap.val() || 0) + 1;
                  await db.ref(`userChats/${mUid}/${peerId}`).update({
                    ...myChatMeta,
                    name: groups[peerId]?.name || 'Group',
                    unread: nextUnread
                  });
                }
              })
            );
          } else {
            await db.ref(`userChats/${myUid}/${peerId}`).update(myChatMeta);
            const peerUnreadSnap = await db
              .ref(`userChats/${peerId}/${myUid}/unread`)
              .once('value');
            const nextPeerUnread = Number(peerUnreadSnap.val() || 0) + 1;
            await db.ref(`userChats/${peerId}/${myUid}`).update({
              ...myChatMeta,
              unread: nextPeerUnread
            });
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
              uid: myUid,
              sender: myUid,
              ts: now
            });
          }
          const replyUid = replyToMessage?.uid || replyToMessage?.sender || '';
          await msgRef.set({
            uid: myUid,
            sender: myUid,
            text,
            timestamp: now,
            ts: now,
            ...(replyToMessage
              ? {
                  replyTo: replyToMessage.key,
                  replyText: OrbiaPreviewFormatter.cleanPreviewText(replyToMessage.text || ''),
                  replyUid,
                  replySender: this.displayNameOf(replyUid)
                }
              : {})
          });
          const chatMeta = {
            last: text,
            lastMsg: text,
            ts: now,
            lastTime: now,
            from: myUid,
            lastSender: myUid,
            senderName: this.displayNameOf(myUid)
          };
          await db.ref(`userChats/${myUid}/${peerId}`).update({ ...chatMeta, unread: 0 });
          if (!OrbiaConstants.isGroup(peerId)) {
            const peerUnreadSnap = await db
              .ref(`userChats/${peerId}/${myUid}/unread`)
              .once('value');
            await db.ref(`userChats/${peerId}/${myUid}`).update({
              ...chatMeta,
              unread: Number(peerUnreadSnap.val() || 0) + 1
            });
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
          const cleanPrev = OrbiaPreviewFormatter.stripEffectTag(previousRawText);
          await msgRef.child('edits').push({ text: cleanPrev, ts: now });
          await msgRef.child('editHistory').push({ text: cleanPrev, ts: now });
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
        await db?.ref(`chats/${cid}/messages/${msgKey}/del/${currentUser.uid}`).set(true);
        await db?.ref(`chats/${cid}/messages/${msgKey}/deletedBy/${currentUser.uid}`).set(true);
      },

      async togglePinMessage(peerId, msgKey, pinned) {
        if (!currentUser?.uid) return;
        const db = getDb();
        const cid = OrbiaConstants.chatId(currentUser.uid, peerId);
        await db?.ref(`chats/${cid}/messages/${msgKey}/pinned`).set(Boolean(pinned));
        if (pinned) {
          const targetMsg = activeChatMessages.find((m) => m.key === msgKey);
          await db?.ref(`chats/${cid}/pinnedMsg`).set({
            key: msgKey,
            text: OrbiaPreviewFormatter.cleanPreviewText(targetMsg?.text || 'Pinned Message'),
            uid: targetMsg?.uid || currentUser.uid,
            ts: this.nowServerMs()
          });
        } else {
          await db?.ref(`chats/${cid}/pinnedMsg`).remove();
        }
      },

      setTypingStatus(peerId, isTyping) {
        if (!currentUser?.uid || !peerId) return;
        const db = getDb();
        const cid = OrbiaConstants.chatId(currentUser.uid, peerId);
        db?.ref(`chats/${cid}/typing/${currentUser.uid}`)
          .set(isTyping ? this.nowServerMs() : null)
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
        const db = getDb();
        setPinnedPeers((prev) => {
          if (prev.includes(peerId)) {
            const next = prev.filter((id) => id !== peerId);
            writeLocalJson('orbia.pinnedPeers', next);
            if (currentUser?.uid) {
              db?.ref(`userChats/${currentUser.uid}/${peerId}/pinned`).set(false).catch(() => {});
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
            db?.ref(`userChats/${currentUser.uid}/${peerId}/pinned`).set(true).catch(() => {});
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
        const db = getDb();
        await db
          ?.ref(`userChats/${currentUser.uid}/${peerId}/manualUnread`)
          .set(Boolean(unread));
        await db
          ?.ref(`userChats/${currentUser.uid}/${peerId}/unread`)
          .set(unread ? 1 : 0);
      },

      async markAllConversationsRead() {
        if (!currentUser?.uid) return;
        const db = getDb();
        const now = this.nowServerMs();
        for (const pId of Object.keys(userChats || {})) {
          await db?.ref(`userChats/${currentUser.uid}/${pId}/readTs`).set(now);
          await db?.ref(`userChats/${currentUser.uid}/${pId}/unread`).set(0);
          await db?.ref(`userChats/${currentUser.uid}/${pId}/manualUnread`).remove();
        }
      },

      async clearChatHistory(peerId) {
        if (!currentUser?.uid) return;
        const db = getDb();
        const now = this.nowServerMs();
        await db?.ref(`settings/${currentUser.uid}/clearedChats/${peerId}`).set(now);
        await db?.ref(`userChats/${currentUser.uid}/${peerId}`).update({
          last: '',
          lastMsg: '',
          unread: 0
        });
        showToast('Chat history cleared');
      },

      async deleteConversation(peerId) {
        if (!currentUser?.uid) return;
        const db = getDb();
        const now = this.nowServerMs();
        await db?.ref(`settings/${currentUser.uid}/clearedChats/${peerId}`).set(now);
        await db?.ref(`userChats/${currentUser.uid}/${peerId}`).remove();
      },

      async toggleBlockUser(peerId) {
        if (!currentUser?.uid || !peerId) return;
        const db = getDb();
        const myUid = currentUser.uid;
        const isCurrentlyBlocked = Boolean(blocked[peerId]);
        if (isCurrentlyBlocked) {
          await db?.ref(`blocks/${myUid}/${peerId}`).remove();
          showToast('Contact unblocked');
        } else {
          await db?.ref(`blocks/${myUid}/${peerId}`).set(this.nowServerMs());
          showToast('Contact blocked');
        }
      },

      // Groups (StealthRepository.kt L1830-L1995 — supports both object & positional params)
      async createGroup(nameOrOpts, usernameArg, memberUidsArg = [], photoDataUrlArg = null) {
        if (!currentUser?.uid) return { ok: false, error: 'Not signed in' };
        const db = getDb();
        const isObj = nameOrOpts && typeof nameOrOpts === 'object';
        const rawName = isObj ? nameOrOpts.name : nameOrOpts;
        const rawUname = isObj
          ? nameOrOpts.rawUsername || nameOrOpts.username || ''
          : usernameArg || '';
        const memberUids = isObj ? nameOrOpts.memberUids || [] : memberUidsArg || [];
        const photoDataUrl = isObj ? nameOrOpts.photoDataUrl || null : photoDataUrlArg || null;
        const bio = isObj ? nameOrOpts.bio || '' : '';

        const cleanName = (rawName || '').trim() || 'New Group';
        const cleanUname = rawUname.trim().replace(/^@/, '').toLowerCase();
        if (cleanUname && !OrbiaConstants.USERNAME_REGEX.test(cleanUname)) {
          return {
            ok: false,
            error: 'Group handle must be 3–20 lowercase letters, numbers, _ or .'
          };
        }

        const gid = `g_${Date.now()}`;
        const membersMap = { [currentUser.uid]: 'admin' };
        memberUids.forEach((u) => {
          if (u && u !== currentUser.uid) membersMap[u] = 'member';
        });
        const now = this.nowServerMs();
        const gObj = {
          id: gid,
          name: cleanName,
          username: cleanUname,
          bio,
          owner: currentUser.uid,
          createdBy: currentUser.uid,
          photo: photoDataUrl || null,
          members: membersMap,
          createdAt: now
        };
        await db?.ref(`groups/${gid}`).set(gObj);
        if (photoDataUrl) {
          await db?.ref(`photos/${gid}`).set(photoDataUrl);
        }
        await Promise.all(
          Object.keys(membersMap).map((u) =>
            db?.ref(`userChats/${u}/${gid}`).set({
              name: gObj.name,
              last: 'Group created',
              lastMsg: 'Group created',
              ts: now,
              lastTime: now,
              from: currentUser.uid,
              lastSender: currentUser.uid,
              unread: 0
            })
          )
        );
        return { ok: true, gid, groupId: gid };
      },

      async updateGroupDetails(groupId, name, username, photoDataUrl) {
        const db = getDb();
        const updates = {
          name: (name || '').trim(),
          username: (username || '').trim().replace(/^@/, '').toLowerCase()
        };
        if (photoDataUrl) {
          updates.photo = photoDataUrl;
          await db?.ref(`photos/${groupId}`).set(photoDataUrl);
        }
        await db?.ref(`groups/${groupId}`).update(updates);
        showToast('Group updated');
        return { ok: true };
      },

      async addFriendToGroup(groupId, targetUid) {
        const db = getDb();
        const now = this.nowServerMs();
        await db?.ref(`groups/${groupId}/members/${targetUid}`).set('member');
        await db?.ref(`userChats/${targetUid}/${groupId}`).update({
          name: groups[groupId]?.name || 'Group',
          last: 'Added to group',
          lastMsg: 'Added to group',
          ts: now,
          lastTime: now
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

      // Status Stories (StealthRepository.kt L2010-L2095)
      async postStatusStory(text, photoDataUrl = null, bgColor = '#0A84FF') {
        if (!currentUser?.uid) return;
        const db = getDb();
        const myUid = currentUser.uid;
        const ref = db?.ref(`statuses/${myUid}`).push();
        const now = this.nowServerMs();
        await ref?.set({
          id: ref.key,
          ownerUid: myUid,
          uid: myUid,
          text: text || '',
          mediaDataUrl: photoDataUrl || null,
          photo: photoDataUrl || null,
          bgColor,
          bg: bgColor,
          ts: now
        });
        showToast('Status posted');
      },

      async markStatusStoryViewed(ownerUid, storyId) {
        if (!currentUser?.uid || !ownerUid || !storyId) return;
        const db = getDb();
        const now = this.nowServerMs();
        await db?.ref(`statuses/${ownerUid}/${storyId}/viewers/${currentUser.uid}`).set(now);
      },

      async deleteStatusStory(storyId) {
        if (!currentUser?.uid || !storyId) return;
        await getDb()?.ref(`statuses/${currentUser.uid}/${storyId}`).remove();
      },

      // NFC / NameDrop Radar (StealthRepository.kt L771-L793 & L2308-L2353 — uses `nfcTap`)
      startNfcRadarPresence() {
        if (!currentUser?.uid || !getDb()) return;
        const db = getDb();
        const myUid = currentUser.uid;
        const myTapRef = db.ref(`nfcTap/${myUid}`);

        const writePulse = () => {
          myTapRef
            .update({
              uid: myUid,
              name: this.displayNameOf(myUid),
              username: currentUser.username || users[myUid]?.username || '',
              ts: window.firebase.database.ServerValue.TIMESTAMP
            })
            .catch(() => {});
        };
        writePulse();
        try {
          myTapRef.onDisconnect().remove();
        } catch {}

        clearInterval(nfcTimerRef.current);
        nfcTimerRef.current = setInterval(writePulse, OrbiaConstants.NFC_HEARTBEAT_MS);

        if (nfcListenerUnsubRef.current) {
          nfcListenerUnsubRef.current();
          nfcListenerUnsubRef.current = null;
        }

        const nfcTapRef = db.ref('nfcTap');
        const onNfcTap = (snap) => {
          const raw = snap.val() || {};
          const now = this.nowServerMs();
          const fresh = {};
          Object.entries(raw).forEach(([pUid, entry]) => {
            if (!entry || typeof entry !== 'object' || pUid === myUid) return;
            const ts = Number(entry.ts || 0);
            if (ts <= 0 || Math.abs(now - ts) <= 30000) {
              fresh[pUid] = { ...entry, uid: entry.uid || pUid };
              watchUserUid(pUid);
            }
          });
          setNfcRadarPeers(fresh);
        };
        nfcTapRef.on('value', onNfcTap);
        nfcListenerUnsubRef.current = () => nfcTapRef.off('value', onNfcTap);
      },

      stopNfcRadarPresence() {
        clearInterval(nfcTimerRef.current);
        if (nfcListenerUnsubRef.current) {
          nfcListenerUnsubRef.current();
          nfcListenerUnsubRef.current = null;
        }
        if (currentUser?.uid) {
          getDb()?.ref(`nfcTap/${currentUser.uid}`).remove().catch(() => {});
        }
      },

      async sendNfcConnectRequest(targetUid) {
        if (!currentUser?.uid || !targetUid) return;
        const db = getDb();
        await db?.ref(`nfcTap/${currentUser.uid}`).update({
          uid: currentUser.uid,
          name: this.displayNameOf(currentUser.uid),
          username: currentUser.username || users[currentUser.uid]?.username || '',
          targetUid,
          ts: window.firebase.database.ServerValue.TIMESTAMP
        });
        await this.sendFollowRequest(targetUid);
      },

      // Profile & Settings (StealthRepository.kt L1630-L1740)
      async updateMyProfileName(newName) {
        const clean = (newName || '').trim();
        if (!currentUser?.uid || !clean) return;
        const uid = currentUser.uid;
        await getDb()?.ref(`users/${uid}/name`).set(clean);
        setCurrentUser((prev) =>
          prev ? { ...prev, name: clean, displayName: clean } : prev
        );
        setUsers((prev) => ({
          ...prev,
          [uid]: { ...(prev[uid] || { uid }), name: clean, displayName: clean }
        }));
        showToast('Name updated');
      },

      async updateMyProfilePhoto(dataUrl) {
        if (!currentUser?.uid) return;
        const uid = currentUser.uid;
        const db = getDb();
        if (!dataUrl) {
          await db?.ref(`photos/${uid}`).remove();
          await db?.ref(`users/${uid}/pv`).set(0);
          setPhotos((prev) => {
            const next = { ...prev };
            delete next[uid];
            return next;
          });
          setCurrentUser((prev) => (prev ? { ...prev, photoDataUrl: null } : prev));
          showToast('Profile photo removed');
          return;
        }
        const now = this.nowServerMs();
        await db?.ref(`photos/${uid}`).set(dataUrl);
        await db?.ref(`users/${uid}/pv`).set(now);
        setPhotos((prev) => ({ ...prev, [uid]: dataUrl }));
        setCurrentUser((prev) => (prev ? { ...prev, photoDataUrl: dataUrl, pv: now } : prev));
        showToast('Profile photo updated');
      },

      async updateUsernameWithCooldown(targetUidOrNewUsername, maybeNewUsername, bypassCooldownAsAdmin = false) {
        if (!currentUser?.uid) return { ok: false, error: 'Not signed in' };
        const isThreeArg = typeof maybeNewUsername === 'string';
        const targetUid = isThreeArg ? targetUidOrNewUsername || currentUser.uid : currentUser.uid;
        const rawNewUsername = isThreeArg ? maybeNewUsername : targetUidOrNewUsername;
        const clean = (rawNewUsername || '').trim().replace(/^@/, '').toLowerCase();

        if (!OrbiaConstants.USERNAME_REGEX.test(clean)) {
          return {
            ok: false,
            error: 'Username must be 3–20 lowercase letters, numbers, _ or .'
          };
        }

        const db = getDb();
        if (!db) return { ok: false, error: 'Database unavailable' };

        const targetUserObj =
          users[targetUid] || (targetUid === currentUser.uid ? currentUser : {}) || {};
        const currentUname = (targetUserObj.username || '').toLowerCase();
        if (clean === currentUname) {
          return { ok: true, username: clean };
        }

        const bypass = Boolean(bypassCooldownAsAdmin || isAdmin);
        const lastChanged = Number(targetUserObj.usernameChangedAt || 0);
        if (!bypass && lastChanged > 0) {
          const elapsed = this.nowServerMs() - lastChanged;
          if (elapsed < OrbiaConstants.USERNAME_COOLDOWN_MS) {
            const remDays =
              Math.floor((OrbiaConstants.USERNAME_COOLDOWN_MS - elapsed) / 86400000) + 1;
            return {
              ok: false,
              error: `You can change your username again in ${remDays} day${remDays === 1 ? '' : 's'}.`
            };
          }
        }

        const takenSnap = await db.ref(`usernames/${clean}`).once('value');
        const existingOwner = takenSnap.val();
        if (existingOwner && existingOwner !== targetUid) {
          return { ok: false, error: 'That @username is already taken' };
        }

        if (currentUname && currentUname !== clean) {
          await db.ref(`usernames/${currentUname}`).remove();
          await db.ref(`usernames/__em_${currentUname}`).remove();
          await db.ref(`usernameEmails/${currentUname}`).remove();
        }

        const now = this.nowServerMs();
        await db.ref(`usernames/${clean}`).set(targetUid);
        const targetEmail = targetUserObj.email || '';
        if (targetEmail) {
          await db.ref(`usernames/__em_${clean}`).set(targetEmail);
          await db.ref(`usernameEmails/${clean}`).set(targetEmail);
        }
        await db.ref(`users/${targetUid}`).update({
          username: clean,
          usernameChangedAt: now
        });

        setUsers((prev) => ({
          ...prev,
          [targetUid]: {
            ...(prev[targetUid] || { uid: targetUid }),
            username: clean,
            usernameChangedAt: now
          }
        }));
        if (targetUid === currentUser.uid) {
          setCurrentUser((prev) =>
            prev ? { ...prev, username: clean, usernameChangedAt: now } : prev
          );
        }
        showToast('Username updated');
        return { ok: true, username: clean };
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
          const merged = { ...prev, ...partial };
          const next = {
            ...merged,
            lastSeenVisibility:
              merged.lastSeenVisibility || merged.lastSeen || 'everyone',
            photoVisibility:
              merged.photoVisibility || merged.profilePhoto || 'everyone',
            lastSeen:
              merged.lastSeenVisibility || merged.lastSeen || 'everyone',
            profilePhoto:
              merged.photoVisibility || merged.profilePhoto || 'everyone',
            autoDelete24h: Boolean(merged.autoDelete24h)
          };
          writeLocalJson('orbia.privacySettings', next);
          if (currentUser?.uid) {
            getDb()
              ?.ref(`settings/${currentUser.uid}/privacy`)
              .set({
                lastSeenVisibility: next.lastSeenVisibility,
                photoVisibility: next.photoVisibility,
                autoDelete24h: next.autoDelete24h
              })
              .catch(() => {});
          }
          return next;
        });
      },
      setChatWallpaper(peerIdOrDefault, wallpaperId) {
        const key = peerIdOrDefault || 'default';
        setChatWallpapers((prev) => {
          const next = { ...prev, [key]: wallpaperId };
          writeLocalJson('orbia.chatWallpapers', next);
          return next;
        });
        if (currentUser?.uid) {
          getDb()
            ?.ref(`settings/${currentUser.uid}/chatBgs/${key}`)
            .set(wallpaperId)
            .catch(() => {});
        }
        showToast('Wallpaper updated');
      },

      // Reports & Admin Panel (StealthRepository.kt L2145-L2305)
      async submitReport(targetType, targetId, peerUid, reason, notes) {
        if (!currentUser?.uid) return;
        const db = getDb();
        if (!db) return;
        const myUid = currentUser.uid;
        const repRef = db.ref('statusMeta/admin_reports').push();
        const repId = repRef.key || `rep_${Date.now()}`;
        const now = this.nowServerMs();
        const payload = {
          id: repId,
          reporterUid: myUid,
          reporterName: this.displayNameOf(myUid),
          targetType: targetType || 'user',
          targetId: targetId || peerUid || '',
          peerUid: peerUid || targetId || '',
          targetName: this.displayNameOf(peerUid || targetId),
          reason: reason || 'Reported',
          notes: notes || '',
          details: notes || '',
          ts: now,
          status: 'open'
        };
        await db.ref(`statusMeta/admin_reports/${repId}`).set(payload);
        await db.ref(`statusMeta/${myUid}/reports/${repId}`).set(payload);
        await db.ref(`reports/${repId}`).set(payload);
        showToast('Report submitted');
      },

      watchAllUsersForAdmin() {
        const db = getDb();
        if (!db || adminUsersWatchingRef.current) return;
        adminUsersWatchingRef.current = true;

        db.ref('users').on('value', (snap) => {
          const raw = snap.val() || {};
          setUsers((prev) => {
            const next = { ...prev };
            Object.entries(raw).forEach(([uId, uVal]) => {
              const norm = normalizeUserSnap(uId, uVal, next[uId]);
              if (norm) next[uId] = norm;
              watchUserUid(uId);
            });
            return next;
          });
        });

        db.ref('userMeta').on('value', (snap) => {
          const raw = snap.val() || {};
          setUsers((prev) => {
            const next = { ...prev };
            Object.entries(raw).forEach(([uId, meta]) => {
              if (meta?.email) {
                next[uId] = { ...(next[uId] || { uid: uId }), email: meta.email };
              }
            });
            return next;
          });
        });
      },

      loadAdminReportsInbox() {
        const db = getDb();
        if (!db || adminReportsWatchingRef.current) return;
        adminReportsWatchingRef.current = true;

        let repMapA = {};
        let repMapB = {};
        const syncReports = () => {
          const merged = { ...repMapB, ...repMapA };
          const list = Object.entries(merged)
            .map(([id, r]) => {
              if (!r || typeof r !== 'object') return null;
              return {
                ...r,
                id: r.id || id,
                notes: r.notes || r.details || '',
                ts: Number(r.ts || 0)
              };
            })
            .filter(Boolean)
            .sort((a, b) => b.ts - a.ts);
          setAdminReports(list);
        };

        db.ref('statusMeta/admin_reports').on('value', (snap) => {
          repMapA = snap.val() || {};
          syncReports();
        });
        db.ref('reports').on('value', (snap) => {
          repMapB = snap.val() || {};
          syncReports();
        });
      },

      async dismissAdminReport(reportId) {
        if (!reportId) return;
        const db = getDb();
        await db?.ref(`statusMeta/admin_reports/${reportId}`).remove();
        await db?.ref(`reports/${reportId}`).remove();
      },

      async setUserVerifiedBadge(targetUid, verified) {
        if (!targetUid) return;
        const db = getDb();
        await db?.ref(`users/${targetUid}/verified`).set(Boolean(verified));
        await db?.ref(`users/${targetUid}/badge`).set(Boolean(verified));
      },

      async setUserAdminRole(targetUid, isAdminRole) {
        if (!targetUid) return;
        const db = getDb();
        if (isAdminRole) await db?.ref(`admins/${targetUid}`).set(true);
        else await db?.ref(`admins/${targetUid}`).remove();
      },

      async setUserDisabled(targetUid, disabled) {
        if (!targetUid) return;
        const db = getDb();
        if (disabled) {
          await db?.ref(`disabled/${targetUid}`).set(true);
        } else {
          await db?.ref(`disabled/${targetUid}`).remove();
        }
      },

      async publishAppUpdate(versionCodeOrName, versionNameOrUrl, apkUrlOrNotes, notesOrForce, maybeForce) {
        const db = getDb();
        const isFiveArg = typeof maybeForce !== 'undefined' || typeof versionCodeOrName === 'number';
        const versionCode = isFiveArg ? Number(versionCodeOrName || 1) : 2;
        const versionName = isFiveArg ? String(versionNameOrUrl || '') : String(versionCodeOrName || '');
        const apkUrl = isFiveArg ? String(apkUrlOrNotes || '') : String(versionNameOrUrl || '');
        const notes = isFiveArg ? String(notesOrForce || '') : String(apkUrlOrNotes || '');
        const force = Boolean(isFiveArg ? maybeForce : notesOrForce);

        await db?.ref('appUpdate').set({
          versionCode,
          versionName,
          apkUrl,
          downloadUrl: apkUrl,
          notes,
          force,
          forceUpdate: force,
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
    typingMap,
    activeChatMessages,
    isAdmin
  ]);

  // Automatically start watching all users and admin reports when user is an admin
  useEffect(() => {
    if (isAdmin && firebaseReady) {
      repository.watchAllUsersForAdmin();
      repository.loadAdminReportsInbox();
    }
  }, [isAdmin, firebaseReady, repository]);

  const isMyAccountDisabled = Boolean(
    currentUser?.uid &&
      (disabledUids.has ? disabledUids.has(currentUser.uid) : disabledUids[currentUser.uid])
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
      pinnedPeers,
      drafts,
      chatWallpapers
    ]
  );

  const triggerPickImageDataUrl = (cb) => {
    genericFileCallbackRef.current =
      typeof cb === 'function'
        ? cb
        : (url) => {
            if (url) repository.updateMyProfilePhoto(url);
          };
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
      {/* Shared Hidden Image Picker for Profile / Group / Status / Custom Wallpaper Photos */}
      <input
        ref={genericFileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file && genericFileCallbackRef.current) {
            const cb = genericFileCallbackRef.current;
            genericFileCallbackRef.current = null;
            const reader = new FileReader();
            reader.onload = () => {
              cb?.(String(reader.result || ''));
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
          onPickProfilePhoto={(cb) => triggerPickImageDataUrl(cb)}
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
