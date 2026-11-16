import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  OrbiaIcon,
  OrbiaHaptics,
  OrbiaSounds,
  OrbiaConstants,
  OrbiaPreviewFormatter,
  OrbiaVerifiedBadge,
  OrbiaAvatar,
  OrbiaGlassCircleButton,
  OrbiaInsetGroupedSection,
  OrbiaInsetGroupedRow,
  OrbiaSegmentedControl,
  OrbiaIosSwitch,
  OrbiaSheetModal,
  OrbiaActionSheet,
  IosMessageSelectionCheckbox,
  formatClockTimestamp,
  formatLastSeenText
} from './OrbiaUiKit.jsx';

/* ═══════════════════════════════════════════════════════════════════════════
   1. AUTH SCREEN (Exact 1:1 port of AuthScreen.kt — Round 3 Item B1)
   ═══════════════════════════════════════════════════════════════════════════ */

export function AuthScreen({ repository }) {
  const [selectedTab, setSelectedTab] = useState('Sign In');
  const isSignUpMode = selectedTab === 'Sign Up';

  const [loginInput, setLoginInput] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPasswordConfirm, setRegPasswordConfirm] = useState('');

  const [isBusy, setIsBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
  const [isStatusError, setIsStatusError] = useState(true);

  const submitSignIn = async (e) => {
    if (e) e.preventDefault();
    if (isBusy) return;
    if (!loginInput.trim() || !loginPassword) {
      OrbiaHaptics.warningDestructive();
      setIsStatusError(true);
      setStatusMessage('Enter a username and password');
      return;
    }
    OrbiaHaptics.lightTick();
    setIsBusy(true);
    setStatusMessage(null);
    const res = await repository.signIn(loginInput, loginPassword);
    setIsBusy(false);
    if (!res.ok) {
      OrbiaHaptics.warningDestructive();
      setIsStatusError(true);
      setStatusMessage(res.error || 'Sign in failed');
    }
  };

  const submitSignUp = async (e) => {
    if (e) e.preventDefault();
    if (isBusy) return;
    if (!regName.trim() || !regUsername.trim() || !regEmail.trim() || !regPassword) {
      OrbiaHaptics.warningDestructive();
      setIsStatusError(true);
      setStatusMessage('All fields are required');
      return;
    }
    if (regPassword.length < 8) {
      OrbiaHaptics.warningDestructive();
      setIsStatusError(true);
      setStatusMessage('Password must be at least 8 characters');
      return;
    }
    if (regPassword !== regPasswordConfirm) {
      OrbiaHaptics.warningDestructive();
      setIsStatusError(true);
      setStatusMessage('Passwords do not match');
      return;
    }
    OrbiaHaptics.lightTick();
    setIsBusy(true);
    setStatusMessage(null);
    const res = await repository.registerAccount(regName, regUsername, regEmail, regPassword);
    setIsBusy(false);
    if (!res.ok) {
      OrbiaHaptics.warningDestructive();
      setIsStatusError(true);
      setStatusMessage(res.error || "Couldn't create account");
    }
  };

  return (
    <div
      className="orbia-scroll"
      style={{
        width: '100%',
        height: '100%',
        backgroundColor: 'var(--grouped-bg)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px 0'
      }}
    >
      <div style={{ width: '100%', maxWidth: '460px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <img
          src="/ic_hat_goggles.png"
          alt="Stealth Logo"
          style={{
            width: '108px',
            height: '80px',
            objectFit: 'contain'
          }}
        />
        <div style={{ height: '14px' }} />
        <div
          className="orbia-large-title"
          style={{
            width: '100%',
            padding: '0 16px',
            textAlign: 'center',
            color: 'var(--text-primary)'
          }}
        >
          {isSignUpMode ? 'Sign Up' : 'Sign In'}
        </div>
        <div style={{ height: '20px' }} />
        <div style={{ width: '100%', padding: '0 16px' }}>
          <OrbiaSegmentedControl
            options={['Sign In', 'Sign Up']}
            selectedOption={selectedTab}
            onSelect={(next) => {
              setSelectedTab(next);
              setStatusMessage(null);
            }}
          />
        </div>

        <div style={{ height: '20px' }} />

        {!isSignUpMode ? (
          <form onSubmit={submitSignIn} style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <OrbiaInsetGroupedSection style={{ paddingBottom: '20px' }}>
              <IosInsetAuthRow
                value={loginInput}
                onChange={(v) => {
                  setLoginInput(v);
                  setStatusMessage(null);
                }}
                placeholder="Username or email"
                type="text"
              />
              <div className="orbia-hairline-divider" />
              <IosInsetAuthRow
                value={loginPassword}
                onChange={(v) => {
                  setLoginPassword(v);
                  setStatusMessage(null);
                }}
                placeholder="Password"
                type="password"
              />
            </OrbiaInsetGroupedSection>

            <div style={{ width: '100%', padding: '0 16px' }}>
              <button
                type="submit"
                disabled={isBusy}
                style={{
                  width: '100%',
                  height: '50px',
                  borderRadius: '25px',
                  backgroundColor: 'var(--accent)',
                  opacity: isBusy ? 0.55 : 1,
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
                className="orbia-headline"
              >
                Sign In
              </button>
            </div>

            {statusMessage ? (
              <div
                className="orbia-footnote"
                style={{
                  marginTop: '12px',
                  padding: '0 24px',
                  color: isStatusError ? 'var(--danger)' : 'var(--success)',
                  textAlign: 'center'
                }}
              >
                {statusMessage}
              </div>
            ) : null}

            <div style={{ height: '16px' }} />

            <button
              type="button"
              disabled={isBusy}
              className="orbia-subhead-medium"
              style={{
                color: 'var(--accent)',
                padding: '6px 12px',
                borderRadius: '999px'
              }}
              onClick={async () => {
                OrbiaHaptics.lightTick();
                const res = await repository.sendPasswordReset(loginInput);
                if (res.ok) {
                  setIsStatusError(false);
                  setStatusMessage(`Reset link sent to ${res.email}`);
                } else {
                  setIsStatusError(true);
                  setStatusMessage(res.error || 'Enter your username or email first');
                }
              }}
            >
              Forgot Password?
            </button>
          </form>
        ) : (
          <form onSubmit={submitSignUp} style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <OrbiaInsetGroupedSection style={{ paddingBottom: '20px' }}>
              <IosInsetAuthRow
                value={regName}
                onChange={(v) => {
                  setRegName(v);
                  setStatusMessage(null);
                }}
                placeholder="Name"
              />
              <div className="orbia-hairline-divider" />
              <IosInsetAuthRow
                value={regUsername}
                onChange={(v) => {
                  setRegUsername(v.replace(/^@/, '').toLowerCase());
                  setStatusMessage(null);
                }}
                placeholder="Username"
              />
              <div className="orbia-hairline-divider" />
              <IosInsetAuthRow
                value={regEmail}
                onChange={(v) => {
                  setRegEmail(v);
                  setStatusMessage(null);
                }}
                placeholder="Email"
                type="email"
              />
              <div className="orbia-hairline-divider" />
              <IosInsetAuthRow
                value={regPassword}
                onChange={(v) => {
                  setRegPassword(v);
                  setStatusMessage(null);
                }}
                placeholder="Password"
                type="password"
              />
              <div className="orbia-hairline-divider" />
              <IosInsetAuthRow
                value={regPasswordConfirm}
                onChange={(v) => {
                  setRegPasswordConfirm(v);
                  setStatusMessage(null);
                }}
                placeholder="Confirm Password"
                type="password"
              />
            </OrbiaInsetGroupedSection>

            <div style={{ width: '100%', padding: '0 16px' }}>
              <button
                type="submit"
                disabled={isBusy}
                style={{
                  width: '100%',
                  height: '50px',
                  borderRadius: '25px',
                  backgroundColor: 'var(--accent)',
                  opacity: isBusy ? 0.55 : 1,
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
                className="orbia-headline"
              >
                Sign Up
              </button>
            </div>

            {statusMessage ? (
              <div
                className="orbia-footnote"
                style={{
                  marginTop: '12px',
                  padding: '0 24px',
                  color: isStatusError ? 'var(--danger)' : 'var(--success)',
                  textAlign: 'center'
                }}
              >
                {statusMessage}
              </div>
            ) : null}
          </form>
        )}
      </div>
    </div>
  );
}

function IosInsetAuthRow({ value, onChange, placeholder, type = 'text' }) {
  return (
    <div style={{ width: '100%', minHeight: '48px', padding: '12px 16px', display: 'flex', alignItems: 'center' }}>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoCapitalize="off"
        autoComplete="off"
        spellCheck="false"
        className="orbia-body"
        style={{ width: '100%', color: 'var(--text-primary)' }}
      />
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. NEW MESSAGE / NEW GROUP SHEET (Exact 1:1 port of NewMessageSheet.kt)
   ═══════════════════════════════════════════════════════════════════════════ */

export function NewMessageSheet({
  repository,
  state,
  initialGroupMode = false,
  onPickGroupPhoto,
  onOpenConversation,
  onDismiss
}) {
  const [selectedUids, setSelectedUids] = useState([]);
  const [toQuery, setToQuery] = useState('');
  const [messageText, setMessageText] = useState('');
  const [groupName, setGroupName] = useState('');
  const [groupUsername, setGroupUsername] = useState('');
  const [groupPhotoDataUrl, setGroupPhotoDataUrl] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);
  const [isSending, setIsSending] = useState(false);
  const [exactMatches, setExactMatches] = useState([]);

  useEffect(() => {
    const clean = toQuery.trim().replace(/^@/, '');
    if (clean.length >= 3) {
      repository.searchExactUsername(clean).then((res) => {
        setExactMatches(Array.isArray(res?.users) ? res.users : []);
      });
    } else {
      setExactMatches([]);
    }
  }, [toQuery]);

  const isGroupFlow = initialGroupMode || selectedUids.length >= 2;

  const filteredContacts = useMemo(() => {
    const q = toQuery.trim().toLowerCase();
    const keys = Object.keys(state.contacts || {});
    return keys.filter((uid) => {
      if (!q) return true;
      const dn = repository.displayNameOf(uid).toLowerCase();
      const un = (state.users[uid]?.username || '').toLowerCase();
      return dn.includes(q) || un.includes(q);
    });
  }, [state.contacts, state.users, toQuery]);

  const combinedCandidates = useMemo(() => {
    const s = new Set([...filteredContacts, ...exactMatches.map((u) => u.uid)]);
    return Array.from(s);
  }, [filteredContacts, exactMatches]);

  const canSend = selectedUids.length > 0 && !isSending && (messageText.trim().length > 0 || isGroupFlow);

  const handleSend = async () => {
    if (!canSend) return;
    setIsSending(true);
    setErrorMessage(null);
    if (isGroupFlow) {
      const resolvedName =
        groupName.trim() ||
        selectedUids
          .map((id) => repository.displayNameOf(id).split(' ')[0])
          .join(', ')
          .slice(0, 36);
      const res = await repository.createGroup({
        name: resolvedName,
        rawUsername: groupUsername,
        bio: '',
        photoDataUrl: groupPhotoDataUrl,
        memberUids: selectedUids
      });
      if (res.ok) {
        const createdGid = res.gid || res.groupId;
        if (messageText.trim()) {
          OrbiaSounds.playSentSwoosh();
          await repository.sendMessage(createdGid, messageText);
        }
        setIsSending(false);
        onDismiss();
        onOpenConversation(createdGid);
      } else {
        setIsSending(false);
        setErrorMessage(res.error || 'Could not create group.');
      }
    } else {
      const peerId = selectedUids[0];
      if (messageText.trim()) {
        OrbiaSounds.playSentSwoosh();
        await repository.sendMessage(peerId, messageText);
      }
      setIsSending(false);
      onDismiss();
      onOpenConversation(peerId);
    }
  };

  return (
    <OrbiaSheetModal onDismiss={onDismiss} fullHeight={true}>
      {/* 1. Header Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 16px'
        }}
      >
        <button type="button" className="orbia-body" style={{ color: 'var(--accent)' }} onClick={onDismiss}>
          Cancel
        </button>
        <div className="orbia-headline" style={{ color: 'var(--text-primary)' }}>
          {isGroupFlow ? 'New Group' : 'New Message'}
        </div>
        <div style={{ width: '48px' }} />
      </div>

      <div className="orbia-full-divider" />

      {/* 2. To: Field with Blue Name Chips & Plus Button */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          background: 'var(--grouped-surface)',
          padding: '10px 16px',
          gap: '6px'
        }}
      >
        <span className="orbia-subhead" style={{ color: 'var(--text-secondary)' }}>
          To:{' '}
        </span>
        <div style={{ flex: 1, display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
          {selectedUids.map((uid) => (
            <button
              key={uid}
              type="button"
              onClick={() => setSelectedUids((prev) => prev.filter((id) => id !== uid))}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '4px 10px',
                borderRadius: '999px',
                background: 'var(--accent)',
                color: '#FFFFFF'
              }}
              className="orbia-footnote"
            >
              <span>{repository.displayNameOf(uid)}</span>
              <OrbiaIcon name="Xmark" size={12} color="#FFFFFF" />
            </button>
          ))}
          <input
            type="text"
            value={toQuery}
            onChange={(e) => setToQuery(e.target.value)}
            placeholder={selectedUids.length === 0 ? 'Name or @username' : ''}
            className="orbia-body"
            style={{ minWidth: '150px', flex: 1, padding: '4px 0', color: 'var(--text-primary)' }}
          />
        </div>
        <button
          type="button"
          onClick={() => OrbiaHaptics.lightTick()}
          style={{
            width: '28px',
            height: '28px',
            borderRadius: '50%',
            background: 'rgba(10, 132, 255, 0.15)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <OrbiaIcon name="Plus" size={16} color="var(--accent)" />
        </button>
      </div>

      <div className="orbia-full-divider" />

      {/* 3. Group Name & Photo Setup Banner when 2+ Recipients Selected */}
      {isGroupFlow && (
        <>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              background: 'var(--grouped-surface)',
              padding: '12px 16px',
              gap: '12px'
            }}
          >
            <OrbiaAvatar
              name={groupName || 'G'}
              photoDataUrl={groupPhotoDataUrl}
              size={52}
              onClick={() => onPickGroupPhoto && onPickGroupPhoto((url) => setGroupPhotoDataUrl(url))}
            />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <input
                type="text"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="Group Name (Required for 2+ people)"
                className="orbia-headline"
                style={{ color: 'var(--text-primary)', width: '100%' }}
              />
              <input
                type="text"
                value={groupUsername}
                onChange={(e) => setGroupUsername(e.target.value)}
                placeholder="@group_username (optional)"
                className="orbia-footnote"
                style={{ color: 'var(--text-primary)', width: '100%' }}
              />
            </div>
          </div>
          <div className="orbia-full-divider" />
        </>
      )}

      {errorMessage && (
        <div className="orbia-footnote" style={{ color: 'var(--danger)', padding: '6px 16px' }}>
          {errorMessage}
        </div>
      )}

      {/* 4. Live Filtered Suggestions List */}
      <div className="orbia-scroll" style={{ flex: 1 }}>
        <div className="orbia-caption-semibold" style={{ color: 'var(--text-secondary)', padding: '8px 16px' }}>
          SUGGESTED
        </div>
        {combinedCandidates.map((uid) => {
          const isSelected = selectedUids.includes(uid);
          const user = state.users[uid] || exactMatches.find((u) => u.uid === uid);
          const title = repository.displayNameOf(uid) !== 'Member' ? repository.displayNameOf(uid) : user?.name || 'Member';
          return (
            <OrbiaInsetGroupedRow
              key={uid}
              title={title}
              subtitle={`@${user?.username || 'member'}`}
              leading={
                <div style={{ display: 'flex', alignItems: 'center' }}>
                  <OrbiaAvatar name={title} photoDataUrl={state.photos[uid]} size={40} />
                  {(user?.verified || user?.badge) && (
                    <span style={{ marginLeft: '4px', display: 'flex' }}>
                      <OrbiaVerifiedBadge size={15} />
                    </span>
                  )}
                </div>
              }
              onClick={() => {
                if (isSelected) {
                  setSelectedUids((prev) => prev.filter((id) => id !== uid));
                } else {
                  setSelectedUids((prev) => [...prev, uid]);
                  setToQuery('');
                }
              }}
              trailing={isSelected ? <OrbiaVerifiedBadge size={20} /> : null}
            />
          );
        })}
      </div>

      {/* 5. Pinned Bottom iOS Composer */}
      <div className="orbia-glass-surface" style={{ width: '100%', borderRadius: '12px 12px 0 0', padding: '10px 12px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            minHeight: '38px',
            borderRadius: '999px',
            background: 'var(--bg)',
            border: '0.5px solid var(--separator)',
            padding: '6px 6px 6px 14px'
          }}
        >
          <input
            type="text"
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="Message"
            className="orbia-body"
            style={{ flex: 1, color: 'var(--text-primary)' }}
          />
          <button
            type="button"
            disabled={!canSend}
            onClick={handleSend}
            style={{
              width: '30px',
              height: '30px',
              borderRadius: '50%',
              background: canSend ? 'var(--accent)' : 'rgba(142, 142, 147, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginLeft: '8px'
            }}
          >
            <OrbiaIcon name="ArrowUpSend" size={16} color="#FFFFFF" />
          </button>
        </div>
      </div>
    </OrbiaSheetModal>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. NAMEDROP SCREEN (Exact 1:1 port of NameDropScreen.kt — Round 3 Item A4)
   ═══════════════════════════════════════════════════════════════════════════ */

export function NameDropScreen({
  repository,
  state,
  initialDiscoveredPeerUid = null,
  onOpenConversation,
  onDismiss
}) {
  const myUid = state.currentUser?.uid || '';
  const nearbyPeers = useMemo(() => {
    return Object.values(state.nfcRadarPeers || {})
      .filter((p) => p.uid && p.uid !== myUid)
      .slice(0, 6);
  }, [state.nfcRadarPeers, myUid]);

  const [selectedPeerUid, setSelectedPeerUid] = useState(initialDiscoveredPeerUid);
  const [isWavePlaying, setIsWavePlaying] = useState(false);

  const triggerWaveForPeer = (peerUid) => {
    if (!peerUid) return;
    repository.watchUser(peerUid);
    setIsWavePlaying(true);
    OrbiaHaptics.risingNameDropWave();
    setTimeout(() => {
      setSelectedPeerUid(peerUid);
      setIsWavePlaying(false);
    }, 560);
  };

  useEffect(() => {
    if (initialDiscoveredPeerUid) {
      triggerWaveForPeer(initialDiscoveredPeerUid);
    }
  }, [initialDiscoveredPeerUid]);

  useEffect(() => {
    const targetingMe = nearbyPeers.find((p) => p.targetUid === myUid);
    if (targetingMe && selectedPeerUid !== targetingMe.uid) {
      triggerWaveForPeer(targetingMe.uid);
    }
  }, [nearbyPeers, myUid]);

  useEffect(() => {
    repository.startNfcRadarPresence();
    return () => {
      repository.stopNfcRadarPresence();
    };
  }, []);

  const hasWebNfc = typeof window !== 'undefined' && ('NDEFReader' in window || !!window.CognitoAndroid);
  const myHandle = state.currentUser?.username ? `@${state.currentUser.username}` : state.currentUser?.name || '';

  const discoveredPeerProfile = selectedPeerUid ? state.users[selectedPeerUid] : null;
  const radarFallback = selectedPeerUid ? state.nfcRadarPeers[selectedPeerUid] : null;
  const peerName = discoveredPeerProfile?.name || radarFallback?.name || 'Orbia User';
  const peerUsername = discoveredPeerProfile?.username || radarFallback?.username || '';
  const isContact = selectedPeerUid && !!state.contacts[selectedPeerUid];
  const isRequested = Boolean(selectedPeerUid && (typeof state.sentRequests?.has === 'function' ? state.sentRequests.has(selectedPeerUid) : state.sentRequests?.[selectedPeerUid]));
  const hasIncomingReq = selectedPeerUid && !!state.incomingRequests[selectedPeerUid];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 950,
        background: 'linear-gradient(180deg, #070C18 0%, #03050A 50%, #000000 100%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        overflow: 'hidden'
      }}
    >
      {/* Wave Glow Overlay */}
      {isWavePlaying && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'radial-gradient(circle at 50% 45%, rgba(10,132,255,0.45), rgba(94,92,230,0.22), transparent 70%)',
            pointerEvents: 'none',
            zIndex: 1
          }}
        />
      )}

      {/* 1. Top Section (36dp glass close button in top-right + centered NFC icon & title) */}
      <div style={{ width: '100%', padding: '16px 16px 0 16px', position: 'relative', zIndex: 2 }}>
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <OrbiaGlassCircleButton
            icon="Xmark"
            contentDescription="Close"
            size={36}
            iconSize={16}
            tint="#FFFFFF"
            onClick={onDismiss}
          />
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            marginTop: '-16px'
          }}
        >
          <OrbiaIcon name="NfcWaves" size={28} color="#0A84FF" />
          <div style={{ height: '10px' }} />
          <div className="orbia-title" style={{ color: '#FFFFFF', textAlign: 'center' }}>
            Bring phones together
          </div>
          <div style={{ height: '6px' }} />
          <div
            className="orbia-subhead"
            style={{
              color: '#8E8E93',
              textAlign: 'center',
              padding: '0 32px',
              maxWidth: '380px'
            }}
          >
            Hold the top of your phone near another Orbia user
          </div>
        </div>
      </div>

      {/* 2. Middle Radar Section (280dp radar Box with 3 guide circles at 70/105/140dp + 2 animated pulse rings + 84dp Avatar) */}
      <div
        style={{
          flex: 1,
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
          zIndex: 2
        }}
      >
        <div style={{ position: 'relative', width: '280px', height: '280px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {/* 3 static guide circles: 70dp (140px), 105dp (210px), 140dp (280px) */}
          {[140, 210, 280].map((diam) => (
            <div
              key={diam}
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                width: `${diam}px`,
                height: `${diam}px`,
                transform: 'translate(-50%, -50%)',
                borderRadius: '50%',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                pointerEvents: 'none'
              }}
            />
          ))}

          {/* 2 animated pulse rings expanding from 46dp to 140dp over 2.4s */}
          {[0, 1.2].map((delaySec) => (
            <div
              key={delaySec}
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                width: '280px',
                height: '280px',
                borderRadius: '50%',
                border: '1.5px solid #0A84FF',
                animation: `orbiaRadarRingExpand 2.4s cubic-bezier(0.0, 0.0, 0.2, 1) ${delaySec}s infinite`,
                pointerEvents: 'none'
              }}
            />
          ))}

          {/* My 84dp avatar at exact center */}
          <div
            style={{
              width: '84px',
              height: '84px',
              borderRadius: '50%',
              border: '2px solid rgba(255, 255, 255, 0.30)',
              animation: 'orbiaBreathScale 1.2s ease-in-out infinite alternate',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 3
            }}
          >
            <OrbiaAvatar
              name={state.currentUser?.name || 'Me'}
              photoDataUrl={state.photos[myUid]}
              size={80}
              isOnline={false}
            />
          </div>

          {/* Nearby users placed along the 105dp middle guide circle */}
          {nearbyPeers.map((peerEntry, index) => {
            const pProf = state.users[peerEntry.uid];
            const pName = pProf?.name || peerEntry.name || 'User';
            const pUn = pProf?.username || peerEntry.username || '';
            const angleDeg = -90 + (360 / Math.max(1, nearbyPeers.length)) * index;
            const rad = (angleDeg * Math.PI) / 180;
            const offsetX = Math.round(Math.cos(rad) * 105);
            const offsetY = Math.round(Math.sin(rad) * 105);

            return (
              <div
                key={peerEntry.uid}
                onClick={() => {
                  OrbiaHaptics.mediumPin();
                  repository.sendNfcConnectRequest(peerEntry.uid);
                  triggerWaveForPeer(peerEntry.uid);
                }}
                style={{
                  position: 'absolute',
                  left: `calc(50% + ${offsetX}px)`,
                  top: `calc(50% + ${offsetY}px)`,
                  transform: 'translate(-50%, -50%)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  cursor: 'pointer',
                  zIndex: 4
                }}
              >
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '50%',
                    border: '1.5px solid #0A84FF',
                    overflow: 'hidden'
                  }}
                >
                  <OrbiaAvatar
                    name={pName}
                    photoDataUrl={state.photos[peerEntry.uid]}
                    size={41}
                    isOnline={true}
                  />
                </div>
                <span
                  style={{
                    marginTop: '3px',
                    fontSize: '11px',
                    fontWeight: 500,
                    color: '#FFFFFF',
                    maxWidth: '90px',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {pUn ? `@${pUn}` : pName}
                </span>
              </div>
            );
          })}

          {/* Fixed downward offset below outer ring so avatar center never shifts */}
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: 'calc(50% + 160px)',
              transform: 'translateX(-50%)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              width: '260px'
            }}
          >
            {myHandle && (
              <div className="orbia-subhead-medium" style={{ fontWeight: 600, color: '#FFFFFF' }}>
                {myHandle}
              </div>
            )}
            <div className="orbia-footnote" style={{ color: '#8E8E93', marginTop: '2px' }}>
              {nearbyPeers.length === 0 ? 'Searching...' : `${nearbyPeers.length} nearby — tap to connect`}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Bottom NFC Status Card */}
      {!hasWebNfc ? (
        <div style={{ width: '100%', padding: '0 16px 16px 16px', maxWidth: '520px', zIndex: 2 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              background: 'rgba(28, 28, 30, 0.92)',
              borderRadius: '16px',
              border: '0.5px solid rgba(255, 255, 255, 0.10)',
              padding: '14px'
            }}
          >
            <OrbiaIcon name="NfcWaves" size={20} color="#8E8E93" />
            <div style={{ marginLeft: '12px', flex: 1 }}>
              <div className="orbia-subhead-medium" style={{ fontWeight: 600, color: '#FFFFFF' }}>
                This device has no NFC
              </div>
              <div className="orbia-footnote" style={{ color: '#8E8E93', marginTop: '2px' }}>
                Nearby discovery still works while this screen is open
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div style={{ height: '24px' }} />
      )}

      {/* Discovered Contact Card sliding in from top */}
      {selectedPeerUid && (
        <div
          style={{
            position: 'absolute',
            top: '68px',
            left: '20px',
            right: '20px',
            maxWidth: '440px',
            margin: '0 auto',
            zIndex: 10
          }}
        >
          <div
            className="orbia-glass-surface"
            style={{
              borderRadius: '28px',
              padding: '22px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center'
            }}
          >
            <div style={{ width: '100%', display: 'flex', justifyContent: 'flex-end' }}>
              <OrbiaGlassCircleButton
                icon="Xmark"
                contentDescription="Close Card"
                size={30}
                iconSize={13}
                tint="var(--text-secondary)"
                onClick={() => setSelectedPeerUid(null)}
              />
            </div>

            <OrbiaAvatar
              name={peerName}
              photoDataUrl={state.photos[selectedPeerUid]}
              size={80}
              isOnline={repository.isUserOnline(selectedPeerUid)}
            />
            <div style={{ height: '12px' }} />

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span className="orbia-title" style={{ fontSize: '21px', color: '#FFFFFF' }}>
                {peerName}
              </span>
              {(discoveredPeerProfile?.verified || discoveredPeerProfile?.badge) && (
                <span style={{ marginLeft: '6px', display: 'flex' }}>
                  <OrbiaVerifiedBadge size={16} />
                </span>
              )}
            </div>

            {peerUsername && (
              <div className="orbia-subhead" style={{ color: '#8E8E93', marginTop: '2px' }}>
                @{peerUsername}
              </div>
            )}

            <div style={{ height: '18px' }} />

            <div style={{ display: 'flex', width: '100%', gap: '10px' }}>
              {!isContact && (
                <button
                  type="button"
                  disabled={isRequested}
                  onClick={async () => {
                    OrbiaHaptics.mediumPin();
                    if (hasIncomingReq) {
                      await repository.acceptFollowRequest(selectedPeerUid);
                    } else {
                      await repository.sendFollowRequest(selectedPeerUid);
                    }
                  }}
                  style={{
                    flex: 1,
                    height: '44px',
                    borderRadius: '999px',
                    background: 'rgba(255, 255, 255, 0.14)',
                    color: '#FFFFFF',
                    fontSize: '15px',
                    fontWeight: 600
                  }}
                >
                  {hasIncomingReq ? 'Accept Contact' : isRequested ? 'Requested' : 'Add Contact'}
                </button>
              )}

              <button
                type="button"
                onClick={async () => {
                  OrbiaHaptics.lightTick();
                  if (!isContact && !isRequested) {
                    if (hasIncomingReq) {
                      await repository.acceptFollowRequest(selectedPeerUid);
                    } else {
                      await repository.sendFollowRequest(selectedPeerUid);
                    }
                  }
                  onDismiss();
                  onOpenConversation(selectedPeerUid);
                }}
                style={{
                  flex: 1,
                  height: '44px',
                  borderRadius: '999px',
                  background: '#0A84FF',
                  color: '#FFFFFF',
                  fontSize: '15px',
                  fontWeight: 600
                }}
              >
                Message
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. STATUS STORY VIEWER & COMPOSER (Exact 1:1 port of StatusStoryModal.kt)
   ═══════════════════════════════════════════════════════════════════════════ */

const StoryPaletteHexColors = ['#0A84FF', '#30D158', '#BF5AF2', '#FF9F0A', '#FF453A', '#1C1C1E'];

export function StatusStoryViewerModal({
  ownerUid,
  repository,
  state,
  onOpenNewComposer,
  onDismiss
}) {
  const myUid = state.currentUser?.uid || '';
  const isMine = ownerUid === myUid;
  const rawBucket = state.statuses?.[ownerUid];
  const stories = useMemo(() => {
    const arr = Array.isArray(rawBucket) ? rawBucket : Object.values(rawBucket || {});
    return arr
      .filter(Boolean)
      .map((s) => ({
        ...s,
        mediaDataUrl: s.mediaDataUrl || s.photo || null,
        bgColor: s.bgColor || s.bg || '#0A84FF',
        viewers: s.viewers || s.views || {}
      }))
      .sort((a, b) => Number(a.ts || 0) - Number(b.ts || 0));
  }, [rawBucket]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [showViewersSheet, setShowViewersSheet] = useState(false);
  const [replySentToast, setReplySentToast] = useState(null);

  useEffect(() => {
    if (stories.length === 0) {
      onDismiss();
    }
  }, [stories.length]);

  if (stories.length === 0) return null;

  const safeIndex = Math.min(currentIndex, stories.length - 1);
  const activeStory = stories[safeIndex];

  useEffect(() => {
    setProgress(0);
    if (!isMine && activeStory?.id) {
      repository.markStatusStoryViewed(ownerUid, activeStory.id);
    }
  }, [activeStory?.id, isMine, ownerUid]);

  useEffect(() => {
    const holdPause = isPaused || showViewersSheet || replyText.length > 0;
    if (holdPause) return;
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev + 0.01 >= 1) {
          if (safeIndex < stories.length - 1) {
            setCurrentIndex(safeIndex + 1);
          } else {
            onDismiss();
          }
          return 1;
        }
        return prev + 0.01;
      });
    }, 50);
    return () => clearInterval(timer);
  }, [activeStory?.id, isPaused, showViewersSheet, replyText, safeIndex, stories.length]);

  const bgColor = activeStory?.bgColor || '#0A84FF';
  const authorName = isMine ? 'My Status' : repository.displayNameOf(ownerUid);
  const isVerified = !!(state.users[ownerUid]?.verified || state.users[ownerUid]?.badge);
  const viewerEntries = Object.entries(activeStory?.viewers || {}).sort((a, b) => b[1] - a[1]);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 960,
        background: `linear-gradient(180deg, ${bgColor} 0%, #000000 100%)`,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between'
      }}
      onMouseDown={() => setIsPaused(true)}
      onMouseUp={() => setIsPaused(false)}
      onTouchStart={() => setIsPaused(true)}
      onTouchEnd={() => setIsPaused(false)}
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - rect.left;
        if (x < rect.width * 0.32) {
          if (safeIndex > 0) setCurrentIndex(safeIndex - 1);
          else setProgress(0);
        } else {
          if (safeIndex < stories.length - 1) setCurrentIndex(safeIndex + 1);
          else onDismiss();
        }
      }}
    >
      {/* Story Photo & Caption */}
      {activeStory.mediaDataUrl && (
        <img
          src={activeStory.mediaDataUrl}
          alt="Story"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            pointerEvents: 'none'
          }}
        />
      )}

      {activeStory.text && (
        <div
          style={{
            position: 'absolute',
            left: '28px',
            right: '28px',
            top: activeStory.mediaDataUrl ? 'auto' : '50%',
            bottom: activeStory.mediaDataUrl ? '110px' : 'auto',
            transform: activeStory.mediaDataUrl ? 'none' : 'translateY(-50%)',
            background: activeStory.mediaDataUrl ? 'rgba(0,0,0,0.58)' : 'transparent',
            borderRadius: '16px',
            padding: activeStory.mediaDataUrl ? '10px 16px' : '0',
            textAlign: 'center',
            color: '#FFFFFF',
            fontSize: activeStory.mediaDataUrl ? '17px' : '26px',
            lineHeight: activeStory.mediaDataUrl ? '22px' : '32px',
            fontWeight: activeStory.mediaDataUrl ? 400 : 700,
            pointerEvents: 'none'
          }}
        >
          {activeStory.text}
        </div>
      )}

      {/* Top Segmented Progress Bars & Author Header */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          zIndex: 2,
          padding: '14px',
          background: 'linear-gradient(180deg, rgba(0,0,0,0.55) 0%, transparent 100%)'
        }}
      >
        <div style={{ display: 'flex', gap: '4px', width: '100%' }}>
          {stories.map((st, idx) => {
            const fill = idx < safeIndex ? 1 : idx === safeIndex ? progress : 0;
            return (
              <div
                key={st.id || idx}
                style={{
                  flex: 1,
                  height: '3px',
                  borderRadius: '999px',
                  background: 'rgba(255,255,255,0.32)',
                  overflow: 'hidden'
                }}
              >
                <div style={{ width: `${fill * 100}%`, height: '100%', background: '#FFFFFF' }} />
              </div>
            );
          })}
        </div>

        <div style={{ height: '12px' }} />

        <div style={{ display: 'flex', alignItems: 'center' }}>
          <OrbiaAvatar name={repository.displayNameOf(ownerUid)} photoDataUrl={state.photos[ownerUid]} size={38} />
          <div style={{ marginLeft: '10px', flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <span className="orbia-subhead-medium" style={{ color: '#FFFFFF' }}>
                {authorName}
              </span>
              {isVerified && (
                <span style={{ marginLeft: '4px', display: 'flex' }}>
                  <OrbiaVerifiedBadge size={14} />
                </span>
              )}
            </div>
            <div className="orbia-caption" style={{ color: 'rgba(255,255,255,0.75)' }}>
              {formatLastSeenText(activeStory.ts)}
            </div>
          </div>

          {isMine && (
            <>
              <OrbiaGlassCircleButton
                icon="Plus"
                contentDescription="Add Status"
                size={34}
                iconSize={16}
                tint="#FFFFFF"
                onClick={() => {
                  onDismiss();
                  onOpenNewComposer();
                }}
              />
              <div style={{ width: '8px' }} />
              <OrbiaGlassCircleButton
                icon="Trash"
                contentDescription="Delete Status"
                size={34}
                iconSize={16}
                tint="#FF453A"
                onClick={async () => {
                  OrbiaHaptics.warningDestructive();
                  await repository.deleteStatusStory(activeStory.id);
                  if (stories.length <= 1) onDismiss();
                }}
              />
              <div style={{ width: '8px' }} />
            </>
          )}

          <OrbiaGlassCircleButton
            icon="Xmark"
            contentDescription="Close Status"
            size={34}
            iconSize={15}
            tint="#FFFFFF"
            onClick={onDismiss}
          />
        </div>
      </div>

      {/* Bottom Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          zIndex: 2,
          padding: '18px 16px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center'
        }}
      >
        {replySentToast && (
          <div
            className="orbia-glass-surface orbia-caption-semibold"
            style={{
              borderRadius: '999px',
              padding: '6px 14px',
              color: '#FFFFFF',
              marginBottom: '10px'
            }}
          >
            {replySentToast}
          </div>
        )}

        {isMine ? (
          <button
            type="button"
            className="orbia-glass-surface orbia-subhead-medium"
            onClick={() => {
              OrbiaHaptics.lightTick();
              setShowViewersSheet(true);
            }}
            style={{
              borderRadius: '999px',
              padding: '9px 18px',
              color: '#FFFFFF'
            }}
          >
            👁 {viewerEntries.length} {viewerEntries.length === 1 ? 'View' : 'Views'}
          </button>
        ) : (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-evenly', width: '100%', marginBottom: '10px' }}>
              {['❤️', '🔥', '😂', '👏', '😍', '🎉'].map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className="orbia-glass-surface"
                  onClick={async () => {
                    OrbiaHaptics.reactionSuccess();
                    await repository.sendMessage(
                      ownerUid,
                      `${emoji} Replied to your status: "${(activeStory.text || 'Photo').slice(0, 40)}"`
                    );
                    setReplySentToast(`Sent ${emoji}`);
                    setTimeout(() => setReplySentToast(null), 1400);
                  }}
                  style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '19px'
                  }}
                >
                  {emoji}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', width: '100%', alignItems: 'center', gap: '8px' }}>
              <div
                className="orbia-glass-surface"
                style={{ flex: 1, borderRadius: '999px', padding: '10px 16px' }}
              >
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={`Reply to ${repository.displayNameOf(ownerUid)}…`}
                  className="orbia-body"
                  style={{ width: '100%', color: '#FFFFFF' }}
                />
              </div>
              {replyText.trim() && (
                <button
                  type="button"
                  onClick={async () => {
                    const clean = replyText.trim();
                    setReplyText('');
                    OrbiaHaptics.reactionSuccess();
                    await repository.sendMessage(ownerUid, `Replied to status: ${clean}`);
                    setReplySentToast('Reply sent');
                    setTimeout(() => setReplySentToast(null), 1400);
                  }}
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '50%',
                    background: 'var(--accent)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <OrbiaIcon name="ArrowUpSend" size={18} color="#FFFFFF" />
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {/* Viewers Bottom Sheet */}
      {showViewersSheet && (
        <OrbiaSheetModal onDismiss={() => setShowViewersSheet(false)}>
          <div style={{ padding: '14px 16px' }}>
            <div className="orbia-headline" style={{ textAlign: 'center', color: 'var(--text-primary)' }}>
              Viewed by {viewerEntries.length}
            </div>
            <div style={{ height: '14px' }} />
            <OrbiaInsetGroupedSection style={{ padding: 0 }}>
              {viewerEntries.length === 0 ? (
                <div className="orbia-footnote" style={{ padding: '16px', color: 'var(--text-secondary)' }}>
                  No views yet.
                </div>
              ) : (
                viewerEntries.map(([vUid, vTs], idx) => (
                  <React.Fragment key={vUid}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        minHeight: '52px',
                        padding: '8px 16px'
                      }}
                    >
                      <OrbiaAvatar
                        name={repository.displayNameOf(vUid)}
                        photoDataUrl={state.photos[vUid]}
                        size={38}
                      />
                      <span className="orbia-body" style={{ marginLeft: '12px', flex: 1 }}>
                        {repository.displayNameOf(vUid)}
                      </span>
                      <span className="orbia-caption" style={{ color: 'var(--text-secondary)' }}>
                        {formatLastSeenText(vTs)}
                      </span>
                    </div>
                    {idx < viewerEntries.length - 1 && <div className="orbia-hairline-divider with-leading" />}
                  </React.Fragment>
                ))
              )}
            </OrbiaInsetGroupedSection>
          </div>
        </OrbiaSheetModal>
      )}
    </div>
  );
}

export function StatusStoryComposerModal({ repository, onPickPhoto, onDismiss }) {
  const [statusText, setStatusText] = useState('');
  const [mediaDataUrl, setMediaDataUrl] = useState(null);
  const [paletteIndex, setPaletteIndex] = useState(0);

  const activeHex = StoryPaletteHexColors[paletteIndex % StoryPaletteHexColors.length];
  const canPost = statusText.trim().length > 0 || !!mediaDataUrl;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 960,
        background: `linear-gradient(180deg, ${activeHex} 0%, #000000 100%)`,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between'
      }}
    >
      {mediaDataUrl && (
        <img
          src={mediaDataUrl}
          alt="Preview"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            pointerEvents: 'none'
          }}
        />
      )}

      {/* Top Bar */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '16px'
        }}
      >
        <OrbiaGlassCircleButton icon="Xmark" contentDescription="Cancel" size={38} tint="#FFFFFF" onClick={onDismiss} />
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <OrbiaGlassCircleButton
            icon="Photo"
            contentDescription="Add Photo"
            size={38}
            tint="#FFFFFF"
            onClick={() => onPickPhoto && onPickPhoto((url) => setMediaDataUrl(url))}
          />
          <button
            type="button"
            onClick={() => {
              OrbiaHaptics.lightTick();
              setPaletteIndex((p) => (p + 1) % StoryPaletteHexColors.length);
            }}
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '50%',
              background: activeHex,
              border: '2px solid #FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '15px'
            }}
          >
            🎨
          </button>
        </div>
      </div>

      {/* Center Text Input */}
      <div style={{ position: 'relative', zIndex: 2, padding: '0 28px', width: '100%' }}>
        <textarea
          rows={3}
          value={statusText}
          onChange={(e) => setStatusText(e.target.value.slice(0, 300))}
          placeholder="Type a status update…"
          style={{
            width: '100%',
            textAlign: 'center',
            color: '#FFFFFF',
            fontSize: '26px',
            lineHeight: '32px',
            fontWeight: 700,
            resize: 'none'
          }}
        />
      </div>

      {/* Bottom Bar */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '18px 20px'
        }}
      >
        <span className="orbia-footnote" style={{ color: 'rgba(255,255,255,0.78)' }}>
          Disappears after 24 hours
        </span>
        <button
          type="button"
          disabled={!canPost}
          onClick={async () => {
            OrbiaHaptics.reactionSuccess();
            const txt = statusText.trim();
            const media = mediaDataUrl;
            onDismiss();
            await repository.postStatusStory(txt, media, activeHex);
          }}
          className="orbia-body-semibold"
          style={{
            borderRadius: '999px',
            padding: '10px 20px',
            background: canPost ? '#FFFFFF' : 'rgba(255,255,255,0.35)',
            color: '#000000'
          }}
        >
          Post Status
        </button>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   5. FULL-SCREEN PHOTO VIEWER (Exact 1:1 port of PhotoViewerOverlay.kt)
   ═══════════════════════════════════════════════════════════════════════════ */

export function PhotoViewerOverlay({ photoDataUrl, title = 'Photo', isSquareProfile = false, onDismiss }) {
  const [scale, setScale] = useState(1);
  const [showChrome, setShowChrome] = useState(true);
  const [savedBannerText, setSavedBannerText] = useState(null);

  const handleSave = () => {
    try {
      const a = document.createElement('a');
      a.href = photoDataUrl;
      a.download = `Orbia_${Date.now()}.jpg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      OrbiaHaptics.reactionSuccess();
      setSavedBannerText('Saved to Photos');
      setTimeout(() => setSavedBannerText(null), 2000);
    } catch {
      setSavedBannerText('Could not save photo');
      setTimeout(() => setSavedBannerText(null), 2000);
    }
  };

  const handleShare = async () => {
    OrbiaHaptics.lightTick();
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Orbia Photo', url: photoDataUrl });
        return;
      } catch {}
    }
    handleSave();
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 980,
        backgroundColor: '#000000',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between'
      }}
    >
      {/* Image Canvas */}
      <div
        onClick={() => setShowChrome((s) => !s)}
        onDoubleClick={() => {
          OrbiaHaptics.lightTick();
          setScale((s) => (s > 1.1 ? 1 : 2.5));
        }}
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden'
        }}
      >
        <img
          src={photoDataUrl}
          alt={title}
          style={
            isSquareProfile
              ? {
                  width: 'min(calc(100vw - 48px), 420px)',
                  height: 'min(calc(100vw - 48px), 420px)',
                  objectFit: 'cover',
                  borderRadius: '24px',
                  transform: `scale(${scale})`,
                  transition: 'transform 0.25s cubic-bezier(0.22, 1, 0.36, 1)'
                }
              : {
                  maxWidth: '100%',
                  maxHeight: '100%',
                  objectFit: 'contain',
                  transform: `scale(${scale})`,
                  transition: 'transform 0.25s cubic-bezier(0.22, 1, 0.36, 1)'
                }
          }
        />
      </div>

      {/* Top Glass Chrome */}
      {showChrome && (
        <div
          style={{
            position: 'relative',
            zIndex: 2,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '14px 16px',
            background: 'rgba(0,0,0,0.45)'
          }}
        >
          <button
            type="button"
            className="orbia-body-semibold"
            onClick={onDismiss}
            style={{ color: '#0A84FF', padding: '6px 8px' }}
          >
            Done
          </button>
          <span className="orbia-headline" style={{ color: '#FFFFFF' }}>
            {title}
          </span>
          <OrbiaGlassCircleButton icon="Xmark" contentDescription="Close" size={34} iconSize={15} tint="#FFFFFF" onClick={onDismiss} />
        </div>
      )}

      {savedBannerText && (
        <div
          className="orbia-glass-surface orbia-subhead-medium"
          style={{
            position: 'absolute',
            top: '74px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 3,
            borderRadius: '999px',
            padding: '8px 18px',
            color: '#FFFFFF'
          }}
        >
          {savedBannerText}
        </div>
      )}

      {/* Bottom Glass Bar */}
      {showChrome && (
        <div
          style={{
            position: 'relative',
            zIndex: 2,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '18px 24px',
            background: 'rgba(0,0,0,0.45)',
            marginTop: 'auto'
          }}
        >
          <button
            type="button"
            className="orbia-glass-surface"
            onClick={handleShare}
            style={{
              borderRadius: '999px',
              padding: '9px 16px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              color: '#FFFFFF'
            }}
          >
            <OrbiaIcon name="ShareUpArrow" size={18} color="#FFFFFF" />
            <span className="orbia-subhead-medium">Share</span>
          </button>

          <button
            type="button"
            className="orbia-glass-surface"
            onClick={handleSave}
            style={{
              borderRadius: '999px',
              padding: '9px 16px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              color: '#FFFFFF'
            }}
          >
            <OrbiaIcon name="DownloadArrow" size={18} color="#FFFFFF" />
            <span className="orbia-subhead-medium">Save to Photos</span>
          </button>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   6. MESSAGE ACTIONS OVERLAY, TAPBACKS, EDIT HISTORY, UNSEND PUFF (MessageActionsOverlay.kt)
   ═══════════════════════════════════════════════════════════════════════════ */

export const PrimaryIosTapbacks = [
  { displayLabel: '❤️', reactionValue: '❤️' },
  { displayLabel: '👍', reactionValue: '👍' },
  { displayLabel: '👎', reactionValue: '👎' },
  { displayLabel: '😂', reactionValue: '😂' },
  { displayLabel: '!!', reactionValue: '‼️' },
  { displayLabel: '?', reactionValue: '❓' }
];

const EmojiCategoryMap = {
  Smileys: [
    '😀', '😃', '😄', '😁', '🥹', '😅', '😂', '🤣', '😊', '😇',
    '🙂', '😉', '😌', '😍', '🥰', '😘', '😋', '😎', '🤩', '🥳',
    '😏', '😒', '😞', '😔', '😟', '😕', '🙁', '😣', '😖', '😫',
    '🥺', '😢', '😭', '😤', '😠', '😡', '🤬', '🤯', '😳', '🥵'
  ],
  'Hearts & Hands': [
    '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔',
    '❤️‍🔥', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '👍', '👎',
    '👏', '🙌', '🫶', '🤝', '🙏', '✌️', '🤞', '🤟', '🤘', '👌'
  ],
  Celebration: [
    '🔥', '✨', '🌟', '💫', '⚡', '💥', '💯', '💢', '💨', '💦',
    '🎉', '🎊', '🎈', '🎂', '🎁', '🏆', '🥇', '🥈', '🥉', '🏅'
  ],
  Symbols: [
    '‼️', '❓', '❕', '❔', '✅', '☑️', '❌', '❎', '➕', '➖',
    '🔔', '🔕', '🎵', '🎶', '🎤', '🎧', '📸', '📹', '💡', '🔒'
  ]
};

export function MessageActionsOverlay({
  message,
  displayCleanText,
  isMine,
  isPinned,
  myCurrentReaction,
  canEdit,
  canUndoSend,
  onSelectReaction,
  onReply,
  onCopy,
  onEdit,
  onUndoSend,
  onTogglePin,
  onSavePhoto,
  onReport,
  onSelectMore,
  onDismiss
}) {
  const [showExtendedEmojiPicker, setShowExtendedEmojiPicker] = useState(false);
  const categories = Object.keys(EmojiCategoryMap);
  const [activeCategory, setActiveCategory] = useState(categories[0]);
  const [searchQuery, setSearchQuery] = useState('');

  const emojisToDisplay = useMemo(() => {
    if (!searchQuery.trim()) return EmojiCategoryMap[activeCategory] || [];
    return Object.values(EmojiCategoryMap).flat();
  }, [activeCategory, searchQuery]);

  return (
    <div
      className="orbia-overlay-backdrop"
      onClick={onDismiss}
      style={{
        background: 'radial-gradient(circle, rgba(0,0,0,0.22) 0%, rgba(0,0,0,0.42) 100%)',
        justifyContent: 'center',
        alignItems: isMine ? 'flex-end' : 'flex-start',
        padding: '16px 20px'
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: isMine ? 'flex-end' : 'flex-start',
          gap: '10px',
          maxWidth: '100%'
        }}
      >
        {/* 1. Top Tapback Bar: ❤️ 👍 👎 😂 !! ? + `+` button */}
        <div
          className="orbia-glass-surface"
          style={{
            borderRadius: '999px',
            padding: '7px 10px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          {PrimaryIosTapbacks.map((option) => {
            const isSelected =
              myCurrentReaction === option.reactionValue ||
              (option.displayLabel === '!!' && myCurrentReaction === '!!') ||
              (option.displayLabel === '?' && myCurrentReaction === '?');
            return (
              <button
                key={option.displayLabel}
                type="button"
                onClick={() => {
                  OrbiaHaptics.reactionSuccess();
                  onSelectReaction(option.reactionValue);
                  onDismiss();
                }}
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '50%',
                  background: isSelected ? 'var(--accent)' : 'transparent',
                  transform: isSelected ? 'scale(1.14)' : 'scale(1.0)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: option.displayLabel === '!!' || option.displayLabel === '?' ? '18px' : '21px',
                  fontWeight: 800,
                  color: isSelected ? '#FFFFFF' : 'var(--text-primary)'
                }}
              >
                {option.displayLabel}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              OrbiaHaptics.lightTick();
              setShowExtendedEmojiPicker((s) => !s);
            }}
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '50%',
              background: showExtendedEmojiPicker ? 'var(--accent)' : 'var(--raised-surface)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <OrbiaIcon
              name={showExtendedEmojiPicker ? 'Xmark' : 'Plus'}
              size={16}
              color={showExtendedEmojiPicker ? '#FFFFFF' : 'var(--text-secondary)'}
            />
          </button>
        </div>

        {/* 1b. Expandable Any-Emoji Picker Card */}
        {showExtendedEmojiPicker && (
          <div
            className="orbia-glass-surface"
            style={{
              width: '304px',
              maxHeight: '260px',
              borderRadius: '20px',
              padding: '12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px'
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                background: 'var(--grouped-surface)',
                borderRadius: '999px',
                padding: '6px 10px',
                gap: '6px'
              }}
            >
              <OrbiaIcon name="Search" size={14} color="var(--text-secondary)" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Choose any emoji…"
                className="orbia-footnote"
                style={{ flex: 1, color: 'var(--text-primary)' }}
              />
            </div>

            <div className="orbia-row-scroll" style={{ gap: '6px' }}>
              {categories.map((cat) => {
                const active = cat === activeCategory;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className="orbia-caption-semibold"
                    style={{
                      borderRadius: '999px',
                      padding: '4px 10px',
                      background: active ? 'var(--accent)' : 'var(--grouped-surface)',
                      color: active ? '#FFFFFF' : 'var(--text-secondary)',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            <div
              className="orbia-scroll"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(7, 1fr)',
                gap: '6px',
                maxHeight: '140px'
              }}
            >
              {emojisToDisplay.map((emoji, i) => (
                <button
                  key={`${emoji}_${i}`}
                  type="button"
                  onClick={() => {
                    OrbiaHaptics.reactionSuccess();
                    onSelectReaction(emoji);
                    onDismiss();
                  }}
                  style={{
                    width: '34px',
                    height: '34px',
                    borderRadius: '50%',
                    background: myCurrentReaction === emoji ? 'var(--accent)' : 'transparent',
                    fontSize: '20px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 2. Lifted Message Bubble Preview */}
        <div
          className="orbia-chat-bubble"
          style={{
            transform: 'scale(1.03)',
            maxWidth: '285px',
            width: 'fit-content',
            minWidth: '38px',
            borderRadius: '20px',
            background: isMine
              ? 'linear-gradient(180deg, var(--my-bubble-top) 0%, var(--my-bubble-bottom) 100%)'
              : 'var(--received-bubble)',
            color: isMine ? 'var(--my-bubble-text)' : 'var(--received-bubble-text)',
            padding: '9px 14px',
            whiteSpace: 'pre-wrap',
            overflowWrap: 'break-word',
            wordBreak: 'normal',
            writingMode: 'horizontal-tb'
          }}
        >
          {message.th && (
            <img
              src={message.th.split('||')[0]}
              alt="Preview"
              style={{
                width: '140px',
                height: '140px',
                objectFit: 'cover',
                borderRadius: '16px',
                display: 'block',
                marginBottom: displayCleanText ? '6px' : 0
              }}
            />
          )}
          {displayCleanText ? (
            <div className="orbia-body">{displayCleanText}</div>
          ) : !message.th ? (
            <div className="orbia-body">Message</div>
          ) : null}
        </div>

        {/* 3. iOS 26 Context Action Menu Below */}
        <div
          className="orbia-glass-surface"
          style={{
            width: '250px',
            borderRadius: '22px',
            overflow: 'hidden'
          }}
        >
          <MessageContextActionRow
            label="Reply"
            icon="ReplyArrow"
            onClick={() => {
              OrbiaHaptics.lightTick();
              onReply();
              onDismiss();
            }}
          />

          {displayCleanText && (
            <>
              <div className="orbia-full-divider" />
              <MessageContextActionRow
                label="Copy"
                icon="CopyDoc"
                onClick={() => {
                  OrbiaHaptics.lightTick();
                  try {
                    navigator.clipboard.writeText(displayCleanText);
                  } catch {}
                  onCopy && onCopy();
                  onDismiss();
                }}
              />
            </>
          )}

          {canEdit && (
            <>
              <div className="orbia-full-divider" />
              <MessageContextActionRow
                label="Edit"
                icon="Compose"
                onClick={() => {
                  OrbiaHaptics.lightTick();
                  onEdit();
                  onDismiss();
                }}
              />
            </>
          )}

          {canUndoSend && (
            <>
              <div className="orbia-full-divider" />
              <MessageContextActionRow
                label="Undo Send"
                icon="UndoSendCurvedArrow"
                onClick={() => {
                  OrbiaHaptics.warningDestructive();
                  onUndoSend();
                  onDismiss();
                }}
              />
            </>
          )}

          <div className="orbia-full-divider" />
          <MessageContextActionRow
            label={isPinned ? 'Unpin' : 'Pin'}
            icon="Pin"
            onClick={() => {
              OrbiaHaptics.mediumPin();
              onTogglePin();
              onDismiss();
            }}
          />

          {onSavePhoto && (
            <>
              <div className="orbia-full-divider" />
              <MessageContextActionRow
                label="Save Photo"
                icon="Photo"
                onClick={() => {
                  OrbiaHaptics.lightTick();
                  onSavePhoto();
                  onDismiss();
                }}
              />
            </>
          )}

          {onReport && (
            <>
              <div className="orbia-full-divider" />
              <MessageContextActionRow
                label="Report"
                icon="Flag"
                isDestructive={true}
                onClick={() => {
                  OrbiaHaptics.warningDestructive();
                  onReport();
                  onDismiss();
                }}
              />
            </>
          )}

          <div className="orbia-full-divider" />
          <MessageContextActionRow
            label="More…"
            icon="Ellipsis"
            onClick={() => {
              OrbiaHaptics.lightTick();
              onSelectMore();
              onDismiss();
            }}
          />
        </div>
      </div>
    </div>
  );
}

function MessageContextActionRow({ label, icon, isDestructive = false, onClick }) {
  const tint = isDestructive ? 'var(--danger)' : 'var(--text-primary)';
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        width: '100%',
        minHeight: '44px',
        padding: '11px 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        color: tint
      }}
    >
      <span className="orbia-body">{label}</span>
      <OrbiaIcon name={icon} size={19} color={tint} />
    </button>
  );
}

export function TapbackCornerBadge({ reactions = {}, myUid, isMine = false, onClick, style = {} }) {
  const entries = Object.entries(reactions);
  if (entries.length === 0) return null;
  const distinctEmojis = Array.from(new Set(Object.values(reactions))).slice(0, 3);
  const totalCount = entries.length;
  const iReacted = Boolean(reactions[myUid]);
  const pillBg = iReacted && isMine ? 'var(--accent)' : 'var(--tapback-pill-bg)';

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onClick && onClick();
      }}
      style={{
        position: 'relative',
        display: 'inline-flex',
        cursor: 'pointer',
        ...style
      }}
    >
      <div
        style={{
          height: '28px',
          borderRadius: '999px',
          backgroundColor: pillBg,
          border: '1.5px solid var(--bg)',
          boxShadow: 'inset 0 0 0 0.7px var(--tapback-pill-border)',
          padding: '3px 8px',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '2px'
        }}
      >
        {distinctEmojis.map((em) => (
          <span
            key={em}
            style={{
              fontSize: '13.5px',
              color: iReacted && isMine ? '#FFFFFF' : 'var(--text-primary)'
            }}
          >
            {em}
          </span>
        ))}
        {totalCount > distinctEmojis.length && (
          <span
            className="orbia-caption-semibold"
            style={{
              fontSize: '11px',
              color: iReacted && isMine ? '#FFFFFF' : 'var(--text-secondary)',
              marginLeft: '2px'
            }}
          >
            {totalCount}
          </span>
        )}
      </div>
      {/* Two descending thought-bubble dots on the bottom corner facing the message bubble */}
      <div
        style={{
          position: 'absolute',
          bottom: '-3px',
          left: isMine ? '3px' : undefined,
          right: isMine ? undefined : '3px',
          width: '5.5px',
          height: '5.5px',
          borderRadius: '50%',
          backgroundColor: pillBg,
          border: '0.6px solid var(--bg)'
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: '-6.5px',
          left: isMine ? '0px' : undefined,
          right: isMine ? undefined : '0px',
          width: '3.2px',
          height: '3.2px',
          borderRadius: '50%',
          backgroundColor: pillBg
        }}
      />
    </div>
  );
}

export function TapbackReactorsSheet({ message, myUid, repository, state, onToggleOwnReaction, onDismiss }) {
  const [selectedFilterEmoji, setSelectedFilterEmoji] = useState(null);
  const reactions = message.reactions || {};
  const entries = Object.entries(reactions);

  const groupedByEmoji = useMemo(() => {
    const map = {};
    for (const [uid, em] of entries) {
      if (!map[em]) map[em] = [];
      map[em].push(uid);
    }
    return map;
  }, [reactions]);

  const displayedEntries = entries.filter(([_, em]) => !selectedFilterEmoji || em === selectedFilterEmoji);

  return (
    <OrbiaSheetModal onDismiss={onDismiss}>
      <div style={{ padding: '12px 16px' }}>
        <div className="orbia-headline" style={{ textAlign: 'center', color: 'var(--text-primary)' }}>
          {entries.length} {entries.length === 1 ? 'Reaction' : 'Reactions'}
        </div>
        <div style={{ height: '12px' }} />

        <div className="orbia-row-scroll" style={{ gap: '8px' }}>
          <button
            type="button"
            onClick={() => setSelectedFilterEmoji(null)}
            className="orbia-caption-semibold"
            style={{
              borderRadius: '999px',
              padding: '6px 12px',
              background: selectedFilterEmoji === null ? 'var(--accent)' : 'var(--grouped-surface)',
              color: selectedFilterEmoji === null ? '#FFFFFF' : 'var(--text-primary)'
            }}
          >
            All {entries.length}
          </button>
          {Object.entries(groupedByEmoji).map(([emoji, uids]) => {
            const active = selectedFilterEmoji === emoji;
            return (
              <button
                key={emoji}
                type="button"
                onClick={() => setSelectedFilterEmoji(emoji)}
                className="orbia-caption-semibold"
                style={{
                  borderRadius: '999px',
                  padding: '6px 12px',
                  background: active ? 'var(--accent)' : 'var(--grouped-surface)',
                  color: active ? '#FFFFFF' : 'var(--text-primary)'
                }}
              >
                {emoji} {uids.length}
              </button>
            );
          })}
        </div>

        <div style={{ height: '14px' }} />

        <OrbiaInsetGroupedSection style={{ padding: 0 }}>
          {displayedEntries.map(([reactorUid, emoji], idx) => {
            const isMe = reactorUid === myUid;
            const name = isMe
              ? `You (${repository.displayNameOf(reactorUid)})`
              : repository.displayNameOf(reactorUid);
            const username = state.users[reactorUid]?.username || '';
            const verified = !!(state.users[reactorUid]?.verified || state.users[reactorUid]?.badge);

            return (
              <React.Fragment key={reactorUid}>
                <div
                  onClick={() => {
                    if (isMe) {
                      onToggleOwnReaction(emoji);
                      onDismiss();
                    }
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    minHeight: '54px',
                    padding: '8px 14px',
                    cursor: isMe ? 'pointer' : 'default'
                  }}
                >
                  <OrbiaAvatar
                    name={repository.displayNameOf(reactorUid)}
                    photoDataUrl={state.photos[reactorUid]}
                    size={38}
                  />
                  <div style={{ marginLeft: '12px', flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                      <span className="orbia-body-semibold">{name}</span>
                      {verified && (
                        <span style={{ marginLeft: '4px', display: 'flex' }}>
                          <OrbiaVerifiedBadge size={14} />
                        </span>
                      )}
                    </div>
                    <div className="orbia-caption" style={{ color: 'var(--text-secondary)' }}>
                      {isMe ? 'Tap to remove' : username ? `@${username}` : ''}
                    </div>
                  </div>
                  <span style={{ fontSize: '22px' }}>{emoji}</span>
                </div>
                {idx < displayedEntries.length - 1 && <div className="orbia-full-divider" />}
              </React.Fragment>
            );
          })}
        </OrbiaInsetGroupedSection>
      </div>
    </OrbiaSheetModal>
  );
}

export function MessageEditHistorySheet({ message, cleanCurrentText, isMine, onDismiss }) {
  const previousEdits = useMemo(() => {
    const raw = Array.isArray(message.edits)
      ? message.edits
      : message.editHistory
      ? Object.values(message.editHistory)
      : [];
    return [...raw].sort((a, b) => Number(a.ts || 0) - Number(b.ts || 0));
  }, [message.edits, message.editHistory]);

  return (
    <OrbiaSheetModal onDismiss={onDismiss}>
      <div
        style={{
          padding: '14px 20px 22px 20px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: isMine ? 'flex-end' : 'flex-start'
        }}
      >
        <div
          style={{
            width: '100%',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '14px'
          }}
        >
          <span className="orbia-headline">Edit History</span>
          <button
            type="button"
            onClick={onDismiss}
            className="orbia-body-semibold"
            style={{ color: 'var(--accent)' }}
          >
            Hide Edits
          </button>
        </div>

        {previousEdits.length === 0 ? (
          <div className="orbia-caption" style={{ color: 'var(--text-secondary)', marginBottom: '6px' }}>
            Edited at {formatClockTimestamp(message.edited || message.timestamp)}
          </div>
        ) : (
          previousEdits.map((entry, idx) => (
            <div
              key={idx}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: isMine ? 'flex-end' : 'flex-start',
                marginBottom: '10px'
              }}
            >
              <div className="orbia-caption" style={{ color: 'var(--text-secondary)', marginBottom: '3px' }}>
                {idx === 0 ? `Original · ${formatClockTimestamp(entry.ts)}` : `Edited · ${formatClockTimestamp(entry.ts)}`}
              </div>
              <div
                style={{
                  maxWidth: '280px',
                  borderRadius: '20px',
                  padding: '7px 12px',
                  background: isMine ? 'rgba(27, 155, 250, 0.38)' : 'var(--received-bubble)',
                  opacity: 0.78,
                  color: isMine ? 'var(--my-bubble-text)' : 'var(--received-bubble-text)'
                }}
                className="orbia-body"
              >
                {OrbiaPreviewFormatter.cleanPreviewText(entry.text)}
              </div>
            </div>
          ))
        )}

        <div className="orbia-caption-semibold" style={{ color: 'var(--accent)', marginBottom: '3px' }}>
          Current · {formatClockTimestamp(message.edited || message.timestamp)}
        </div>
        <div
          style={{
            maxWidth: '280px',
            borderRadius: '20px',
            padding: '7px 12px',
            background: isMine
              ? 'linear-gradient(180deg, var(--my-bubble-top) 0%, var(--my-bubble-bottom) 100%)'
              : 'var(--received-bubble)',
            color: isMine ? 'var(--my-bubble-text)' : 'var(--received-bubble-text)'
          }}
          className="orbia-body"
        >
          {cleanCurrentText}
        </div>
      </div>
    </OrbiaSheetModal>
  );
}

export function UnsendPuffCollapseEffect({ isMine, onFinished }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const start = performance.now();
    const duration = 420;
    let rafId = null;

    const frame = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const cx = canvas.width / 2;
        const cy = canvas.height / 2;
        const count = 24;
        for (let i = 0; i < count; i++) {
          const angle = (i / count) * (2 * Math.PI);
          const radius = (12 + (i % 4) * 9) * p * 2.1;
          const px = cx + Math.cos(angle) * radius * 1.3;
          const py = cy + Math.sin(angle) * radius * 0.7;
          const dotRadius = Math.max(0.5, 5.5 * (1 - p));
          ctx.beginPath();
          ctx.arc(px, py, dotRadius, 0, Math.PI * 2);
          ctx.fillStyle = isMine ? `rgba(10, 132, 255, ${1 - p})` : `rgba(142, 142, 147, ${1 - p})`;
          ctx.fill();
        }
      }
      if (p < 1) {
        rafId = requestAnimationFrame(frame);
      } else {
        onFinished && onFinished();
      }
    };
    rafId = requestAnimationFrame(frame);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      style={{
        width: '100%',
        padding: '8px 24px',
        display: 'flex',
        justifyContent: isMine ? 'flex-end' : 'flex-start'
      }}
    >
      <canvas ref={canvasRef} width={140} height={46} style={{ width: '140px', height: '46px' }} />
    </div>
  );
}

export function MessageMultiSelectBottomBar({ selectedCount, onDeleteSelected, onForwardSelected, onCancel }) {
  const enabled = selectedCount > 0;
  return (
    <div style={{ width: '100%', background: 'var(--glass-surface)' }}>
      <div className="orbia-full-divider" />
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 20px'
        }}
      >
        <button
          type="button"
          disabled={!enabled}
          onClick={onDeleteSelected}
          style={{ width: '44px', height: '44px', display: 'flex', alignItems: 'center', justifyContent: 'flex-start' }}
        >
          <OrbiaIcon
            name="Trash"
            size={22}
            color={enabled ? 'var(--danger)' : 'rgba(142, 142, 147, 0.4)'}
          />
        </button>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div className="orbia-subhead-medium">
            {selectedCount === 0 ? 'Select Messages' : `${selectedCount} Selected`}
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="orbia-caption-semibold"
            style={{ color: 'var(--accent)', marginTop: '2px' }}
          >
            Done
          </button>
        </div>

        <button
          type="button"
          disabled={!enabled}
          onClick={onForwardSelected}
          style={{ width: '44px', height: '44px', display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}
        >
          <OrbiaIcon
            name="ForwardArrow"
            size={22}
            color={enabled ? 'var(--accent)' : 'rgba(142, 142, 147, 0.4)'}
          />
        </button>
      </div>
    </div>
  );
}

export function ForwardMessagesSheet({ messagesToForward = [], repository, state, onForwardToPeers, onDismiss }) {
  const [selectedPeers, setSelectedPeers] = useState([]);
  const candidatePeerIds = useMemo(() => {
    const s = new Set([...Object.keys(state.userChats || {}), ...Object.keys(state.contacts || {})]);
    return Array.from(s).slice(0, 12);
  }, [state.userChats, state.contacts]);

  const togglePeer = (pid) => {
    setSelectedPeers((prev) => (prev.includes(pid) ? prev.filter((p) => p !== pid) : [...prev, pid]));
  };

  return (
    <OrbiaSheetModal onDismiss={onDismiss}>
      <div style={{ padding: '12px 16px 20px 16px', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button type="button" onClick={onDismiss} className="orbia-body" style={{ color: 'var(--accent)' }}>
            Cancel
          </button>
          <span className="orbia-headline">Forward ({messagesToForward.length})</span>
          <button
            type="button"
            disabled={selectedPeers.length === 0}
            onClick={() => {
              onForwardToPeers(selectedPeers);
              onDismiss();
            }}
            className="orbia-body-semibold"
            style={{
              color: selectedPeers.length > 0 ? 'var(--accent)' : 'rgba(142, 142, 147, 0.4)'
            }}
          >
            Send
          </button>
        </div>

        <div style={{ height: '14px' }} />

        <OrbiaInsetGroupedSection headerTitle="Forward to Conversation" style={{ padding: 0 }}>
          {candidatePeerIds.length === 0 ? (
            <div className="orbia-footnote" style={{ padding: '16px', color: 'var(--text-secondary)' }}>
              No conversations available
            </div>
          ) : (
            candidatePeerIds.map((pid, idx) => {
              const isChosen = selectedPeers.includes(pid);
              const name = repository.displayNameOf(pid);
              return (
                <React.Fragment key={pid}>
                  <div
                    onClick={() => togglePeer(pid)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      minHeight: '50px',
                      padding: '8px 14px',
                      cursor: 'pointer'
                    }}
                  >
                    <OrbiaAvatar
                      name={name}
                      photoDataUrl={state.photos[pid]}
                      size={36}
                      isGroup={OrbiaConstants.isGroup(pid)}
                    />
                    <span className="orbia-body" style={{ marginLeft: '12px', flex: 1 }}>
                      {name}
                    </span>
                    <IosMessageSelectionCheckbox selected={isChosen} onClick={() => togglePeer(pid)} />
                  </div>
                  {idx < candidatePeerIds.length - 1 && <div className="orbia-full-divider" />}
                </React.Fragment>
              );
            })
          )}
        </OrbiaInsetGroupedSection>
      </div>
    </OrbiaSheetModal>
  );
}
