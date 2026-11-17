import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  OrbiaIcon,
  OrbiaHaptics,
  OrbiaSounds,
  OrbiaChatWallpaper,
  OrbiaConstants,
  OrbiaClock,
  OrbiaPreviewFormatter,
  OrbiaVerifiedBadge,
  OrbiaAvatar,
  OrbiaGlassCircleButton,
  OrbiaInsetGroupedSection,
  OrbiaInsetGroupedRow,
  OrbiaSegmentedControl,
  OrbiaSheetModal,
  OrbiaActionSheet,
  IosMessageSelectionCheckbox,
  formatClockTimestamp,
  formatListTimestamp,
  formatLastSeenText
} from './OrbiaUiKit.jsx';
import {
  MessageActionsOverlay,
  TapbackCornerBadge,
  TapbackReactorsSheet,
  MessageEditHistorySheet,
  UnsendPuffCollapseEffect,
  MessageMultiSelectBottomBar,
  ForwardMessagesSheet
} from './OrbiaModals.jsx';

function formatCallDurationClock(sec = 0) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}

function formatChatDayHeader(ts) {
  if (!ts || ts <= 0) return { dayPart: '', timePart: '' };
  const d = new Date(ts);
  const now = new Date(OrbiaClock.now());
  const timePart = formatClockTimestamp(ts);
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) return { dayPart: 'Today', timePart };
  const yest = new Date(now.getTime() - 86400000);
  const isYesterday =
    d.getFullYear() === yest.getFullYear() &&
    d.getMonth() === yest.getMonth() &&
    d.getDate() === yest.getDate();
  if (isYesterday) return { dayPart: 'Yesterday', timePart };
  const dayPart = d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  });
  return { dayPart, timePart };
}

function extractFirstUrlFromText(text = '') {
  const m = /(https?:\/\/[\w\-._~:/?#[\]@!$&'()*+,;=%]+)/i.exec(text);
  return m ? m[1] : null;
}

function extractDomainFromUrl(url = '') {
  try {
    return new URL(url).hostname.replace(/^www\./i, '').toUpperCase();
  } catch {
    return 'LINK';
  }
}

/* ═══════════════════════════════════════════════════════════════════════════
   1. MESSAGES LIST SCREEN (Exact 1:1 port of Stealth MessagesListScreen.kt)
   ═══════════════════════════════════════════════════════════════════════════ */

export function MessagesListScreen({
  repository,
  state,
  activeCallSession = null,
  onReturnToActiveCall,
  onOpenConversation,
  onOpenNewMessage,
  onOpenNewGroup,
  onOpenNameDrop,
  onOpenSettings,
  onOpenAdminPanel,
  onOpenStatusViewer,
  onOpenPostStatus,
  onOpenReport
}) {
  const myUid = state.currentUser?.uid || '';
  const [filterMode, setFilterMode] = useState('ALL'); // 'ALL' | 'UNREAD'
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [showComposeMenu, setShowComposeMenu] = useState(false);
  const [showPeopleSheet, setShowPeopleSheet] = useState(false);
  const [selectedSearchProfileUid, setSelectedSearchProfileUid] = useState(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [selectedPeers, setSelectedPeers] = useState(() => new Set());
  const [isSearchExpanded, setIsSearchExpanded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [longPressedChat, setLongPressedChat] = useState(null);
  const [pendingDeletePeerIds, setPendingDeletePeerIds] = useState([]);
  const [pinLimitBanner, setPinLimitBanner] = useState(false);
  const [dismissedUpdateVer, setDismissedUpdateVer] = useState('');
  const [scrollTop, setScrollTop] = useState(0);

  const isUnreadEntry = (peerId, entry) => {
    if (!entry) return false;
    if (entry.manualUnread) return true;
    if (typeof entry.unread === 'number' && entry.unread > 0) return true;
    const myRead = Number(
      state.readReceipts?.[OrbiaConstants.chatId(myUid, peerId)]?.[myUid] ||
        entry.readTs ||
        0
    );
    const lastFrom = entry.from || entry.lastSender || '';
    const lastTs = Number(entry.ts || entry.lastTime || 0);
    return Boolean(lastFrom) && lastFrom !== myUid && lastTs > myRead;
  };

  const conversationItems = useMemo(() => {
    const entries = Object.entries(state.userChats || {});
    const items = [];
    for (const [peerId, entry] of entries) {
      if (!entry) continue;
      if (state.blocked?.[peerId]) continue;
      const isGroup = OrbiaConstants.isGroup(peerId);
      const isUnread = isUnreadEntry(peerId, entry);
      if (filterMode === 'UNREAD' && !isUnread) continue;
      const pinIndex = (state.pinnedPeers || []).indexOf(peerId);
      const isPinned = pinIndex !== -1 || Boolean(entry.pinned);
      items.push({
        peerId,
        entry,
        isGroup,
        isUnread,
        isPinned,
        pinIndex: pinIndex === -1 ? (entry.pinned ? 500 : 999) : pinIndex,
        lastTime: Number(entry.ts || entry.lastTime || 0)
      });
    }
    items.sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      if (a.isPinned && b.isPinned) return a.pinIndex - b.pinIndex;
      return b.lastTime - a.lastTime;
    });
    return items;
  }, [state.userChats, state.blocked, state.pinnedPeers, state.readReceipts, filterMode, myUid]);

  // Active 24h status updates
  const now = repository.nowServerMs();
  const activeStatusOwners = useMemo(() => {
    const out = [];
    for (const [uid, bucket] of Object.entries(state.statuses || {})) {
      if (!repository.isStatusVisibleToMe(uid)) continue;
      const stories = Object.values(bucket || {}).filter(
        (s) => s && now - Number(s.ts || s.timestamp || 0) < OrbiaConstants.EXPIRY_24H_MS
      );
      if (stories.length > 0) out.push({ uid, stories });
    }
    return out;
  }, [state.statuses, now, repository]);

  const myStatusBucket = activeStatusOwners.find((o) => o.uid === myUid);
  const peerStatusBuckets = activeStatusOwners.filter((o) => o.uid !== myUid);
  const showStatusRow = Boolean(myStatusBucket) || peerStatusBuckets.length > 0;

  const collapseProgress = Math.min(1, Math.max(0, scrollTop / 46));
  const showCollapsedCenterTitle = collapseProgress > 0.72;

  const updateInfo = state.appUpdate;
  const showUpdateBanner =
    updateInfo &&
    updateInfo.versionName &&
    !updateInfo.forceUpdate &&
    dismissedUpdateVer !== updateInfo.versionName;

  const incomingRequestCount = Object.keys(state.incomingRequests || {}).length;

  const handleTogglePin = (peerId) => {
    const res = repository.togglePinConversation(peerId);
    if (res && res.limitReached) {
      OrbiaHaptics.warningDestructive();
      setPinLimitBanner(true);
    } else {
      OrbiaHaptics.mediumPin();
    }
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', background: 'var(--bg)', overflow: 'hidden' }}>
      {/* Scrollable Timeline */}
      <div
        className="orbia-scroll"
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
        style={{
          width: '100%',
          height: '100%',
          paddingTop: '62px',
          paddingBottom: '96px'
        }}
      >
        {/* Active Call Mini Green Capsule */}
        {activeCallSession &&
          activeCallSession.state !== 'IDLE' &&
          activeCallSession.state !== 'ENDED' && (
            <div style={{ padding: '4px 16px 6px' }}>
              <button
                type="button"
                onClick={onReturnToActiveCall}
                style={{
                  width: '100%',
                  background: 'var(--success)',
                  color: '#FFFFFF',
                  borderRadius: '999px',
                  padding: '8px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  boxShadow: '0 4px 14px rgba(48, 209, 88, 0.35)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <OrbiaIcon
                    name={activeCallSession.isVideo ? 'Video' : 'Phone'}
                    size={15}
                    color="#FFFFFF"
                  />
                  <span className="orbia-footnote" style={{ fontWeight: 600, color: '#FFFFFF' }}>
                    {repository.displayNameOf(activeCallSession.peerUid)} · Tap to return to call
                  </span>
                </div>
                <span className="orbia-tabular-timer" style={{ fontSize: '13px', color: '#FFFFFF' }}>
                  {formatCallDurationClock(activeCallSession.durationSec || 0)}
                </span>
              </button>
            </div>
          )}

        {/* Collapsible Large Title */}
        <div
          style={{
            padding: '4px 16px 8px',
            opacity: Math.max(0, 1 - collapseProgress * 1.25),
            transform: `translateY(${-collapseProgress * 10}px)`
          }}
        >
          <h1 className="orbia-large-title" style={{ margin: 0 }}>
            {filterMode === 'UNREAD' ? 'Unread' : 'Messages'}
          </h1>
        </div>

        {/* App Update Notice Banner */}
        {showUpdateBanner && (
          <div style={{ padding: '4px 16px 8px' }}>
            <div
              style={{
                background: 'var(--grouped-surface)',
                border: '0.5px solid rgba(10, 132, 255, 0.35)',
                borderRadius: '16px',
                padding: '12px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px'
              }}
            >
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  background: 'rgba(10, 132, 255, 0.14)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                <OrbiaIcon name="DownloadArrow" size={18} color="var(--accent)" />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="orbia-subhead-medium">
                  Update Available · v{updateInfo.versionName}
                </div>
                {updateInfo.notes ? (
                  <div className="orbia-footnote" style={{ color: 'var(--text-secondary)', marginTop: '2px' }}>
                    {updateInfo.notes}
                  </div>
                ) : null}
              </div>
              {updateInfo.downloadUrl ? (
                <a
                  href={updateInfo.downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    background: 'var(--accent)',
                    color: '#FFFFFF',
                    fontSize: '13px',
                    fontWeight: 600,
                    padding: '6px 12px',
                    borderRadius: '999px',
                    textDecoration: 'none'
                  }}
                >
                  Update
                </a>
              ) : null}
              <button
                type="button"
                onClick={() => setDismissedUpdateVer(updateInfo.versionName)}
                style={{ padding: '4px' }}
              >
                <OrbiaIcon name="Xmark" size={14} color="var(--text-secondary)" />
              </button>
            </div>
          </div>
        )}

        {/* 9-Pin Limit Banner */}
        {pinLimitBanner && (
          <div style={{ padding: '4px 16px 8px' }}>
            <div
              style={{
                background: 'var(--raised-surface)',
                borderRadius: '12px',
                padding: '10px 14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}
            >
              <span className="orbia-subhead">You can pin up to 9 conversations.</span>
              <button
                type="button"
                onClick={() => setPinLimitBanner(false)}
                className="orbia-subhead-medium"
                style={{ color: 'var(--accent)' }}
              >
                OK
              </button>
            </div>
          </div>
        )}

        {/* 24h Status Updates Horizontal Row */}
        {showStatusRow && (
          <div style={{ paddingBottom: '6px' }}>
            <div className="orbia-row-scroll" style={{ padding: '6px 16px', gap: '14px' }}>
              <div
                onClick={() => {
                  OrbiaHaptics.lightTick();
                  if (myStatusBucket) onOpenStatusViewer(myUid);
                  else onOpenPostStatus();
                }}
                style={{
                  width: '68px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  cursor: 'pointer',
                  flexShrink: 0
                }}
              >
                <div style={{ position: 'relative' }}>
                  <OrbiaAvatar
                    name={repository.displayNameOf(myUid)}
                    photoDataUrl={state.photos?.[myUid]}
                    size={58}
                    hasActiveStory={Boolean(myStatusBucket)}
                    isStorySeen={false}
                  />
                  {!myStatusBucket && (
                    <div
                      style={{
                        position: 'absolute',
                        right: 0,
                        bottom: 0,
                        width: '20px',
                        height: '20px',
                        borderRadius: '50%',
                        background: 'var(--accent)',
                        border: '2px solid var(--bg)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <OrbiaIcon name="Plus" size={11} color="#FFFFFF" />
                    </div>
                  )}
                </div>
                <span
                  className="orbia-caption"
                  style={{
                    color: 'var(--text-secondary)',
                    marginTop: '4px',
                    maxWidth: '66px',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}
                >
                  My Status
                </span>
              </div>

              {peerStatusBuckets.map(({ uid, stories }) => {
                const name = repository.displayNameOf(uid);
                const allSeen = stories.every((s) => Boolean(s.views?.[myUid] || s.viewers?.[myUid]));
                return (
                  <div
                    key={uid}
                    onClick={() => {
                      OrbiaHaptics.lightTick();
                      onOpenStatusViewer(uid);
                    }}
                    style={{
                      width: '68px',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      cursor: 'pointer',
                      flexShrink: 0
                    }}
                  >
                    <OrbiaAvatar
                      name={name}
                      photoDataUrl={state.photos?.[uid]}
                      size={58}
                      hasActiveStory={true}
                      isStorySeen={allSeen}
                    />
                    <span
                      className="orbia-caption"
                      style={{
                        color: 'var(--text-secondary)',
                        marginTop: '4px',
                        maxWidth: '66px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {name.split(' ')[0]}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="orbia-full-divider" style={{ marginTop: '4px' }} />
          </div>
        )}

        {/* Minimal Empty State (Fix 3 — Img 2) or Conversation List */}
        {conversationItems.length === 0 ? (
          <div
            style={{
              width: '100%',
              padding: '120px 24px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center'
            }}
          >
            <span className="orbia-subhead" style={{ color: 'var(--text-secondary)', opacity: 0.65 }}>
              {filterMode === 'UNREAD' ? 'No Unread Messages' : 'No Messages'}
            </span>
          </div>
        ) : (
          conversationItems.map((item) => {
            const { peerId, entry, isGroup, isUnread, isPinned } = item;
            const groupInfo = isGroup ? state.groups?.[peerId] : null;
            const peerUser = !isGroup ? state.users?.[peerId] : null;
            const title = repository.displayNameOf(peerId);
            const photoUrl = isGroup
              ? groupInfo?.photo || state.photos?.[peerId]
              : repository.visiblePhotoOf(peerId);
            const isVerified = !isGroup && Boolean(peerUser?.verified || peerUser?.badge);
            const isOnline = !isGroup && repository.isUserOnline(peerId);
            const cid = OrbiaConstants.chatId(myUid, peerId);
            const isTyping = repository.isPeerTypingInChat(cid, peerId);
            const draftText = state.drafts?.[peerId] || '';
            const isSelected = selectedPeers.has(peerId);

            return (
              <AppleMessagesConversationRow
                key={peerId}
                peerId={peerId}
                entry={entry}
                title={title}
                photoUrl={photoUrl}
                isGroup={isGroup}
                isVerified={isVerified}
                isOnline={isOnline}
                isUnread={isUnread}
                isPinned={isPinned}
                isTyping={isTyping}
                draftText={draftText}
                isEditMode={isEditMode}
                isSelected={isSelected}
                onClick={() => {
                  if (isEditMode) {
                    OrbiaHaptics.lightTick();
                    setSelectedPeers((prev) => {
                      const next = new Set(prev);
                      if (next.has(peerId)) next.delete(peerId);
                      else next.add(peerId);
                      return next;
                    });
                  } else {
                    onOpenConversation(peerId);
                  }
                }}
                onLongPress={() => {
                  OrbiaHaptics.rigidLongPress();
                  setLongPressedChat({
                    peerId,
                    entry,
                    title,
                    photoUrl,
                    isGroup,
                    isVerified,
                    isOnline,
                    isUnread,
                    isPinned
                  });
                }}
                onSwipePin={() => handleTogglePin(peerId)}
                onSwipeUnread={() => {
                  OrbiaHaptics.lightTick();
                  repository.toggleConversationUnread(peerId, !isUnread);
                }}
                onSwipeMute={() => {
                  OrbiaHaptics.lightTick();
                  repository.setConversationMuted(peerId, !entry.muted);
                }}
                onSwipeDelete={() => {
                  OrbiaHaptics.warningDestructive();
                  setPendingDeletePeerIds([peerId]);
                }}
              />
            );
          })
        )}
      </div>

      {/* Top & Bottom Progressive Edge Blur Masks */}
      <div className="stealth-edge-blur-top" style={{ height: '64px', zIndex: 20 }} />
      <div className="stealth-edge-blur-bottom" style={{ height: '82px', zIndex: 20 }} />

      {/* Top Floating Blurred Glass Bar */}
      <div
        className={collapseProgress > 0.35 ? 'stealth-glass-thin' : ''}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: '56px',
          padding: '0 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderTop: 'none',
          borderLeft: 'none',
          borderRight: 'none',
          zIndex: 25
        }}
      >
        {isEditMode ? (
          <button
            type="button"
            onClick={() => {
              OrbiaHaptics.lightTick();
              setIsEditMode(false);
              setSelectedPeers(new Set());
            }}
            className="stealth-glass-thin orbia-headline"
            style={{
              height: '36px',
              padding: '0 16px',
              borderRadius: '999px',
              color: 'var(--accent)'
            }}
          >
            Done
          </button>
        ) : (
          <OrbiaGlassCircleButton
            icon="FilterLines"
            size={38}
            iconSize={18}
            tint={filterMode === 'UNREAD' ? 'var(--accent)' : 'var(--text-primary)'}
            contentDescription="Filter & People Menu"
            onClick={() => {
              setShowComposeMenu(false);
              setShowFilterMenu((v) => !v);
            }}
          />
        )}

        {/* Center Collapsed Title */}
        <div
          className="orbia-headline"
          style={{
            opacity: showCollapsedCenterTitle || isEditMode ? 1 : 0,
            transition: 'opacity 150ms ease',
            pointerEvents: 'none'
          }}
        >
          {isEditMode
            ? selectedPeers.size > 0
              ? `${selectedPeers.size} Selected`
              : 'Select Messages'
            : filterMode === 'UNREAD'
            ? 'Unread'
            : 'Messages'}
        </div>

        {/* Top-Right Round Glass Compose Button */}
        <OrbiaGlassCircleButton
          icon="Compose"
          size={38}
          iconSize={18}
          tint="var(--text-primary)"
          contentDescription="Compose"
          onClick={() => {
            setShowFilterMenu(false);
            setShowComposeMenu((v) => !v);
          }}
        />
      </div>

      {/* Bottom Floating Glass Search Pill OR Edit Mode Action Bar */}
      {isEditMode ? (
        <div
          className="stealth-glass-thin"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: '60px',
            padding: '0 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            zIndex: 30
          }}
        >
          <button
            type="button"
            onClick={() => {
              OrbiaHaptics.lightTick();
              repository.markAllConversationsRead();
              setIsEditMode(false);
              setSelectedPeers(new Set());
            }}
            className="orbia-body"
            style={{ color: 'var(--accent)' }}
          >
            Read All
          </button>
          <button
            type="button"
            disabled={selectedPeers.size === 0}
            onClick={() => {
              if (selectedPeers.size === 0) return;
              OrbiaHaptics.warningDestructive();
              setPendingDeletePeerIds(Array.from(selectedPeers));
            }}
            className="orbia-body-semibold"
            style={{
              color: selectedPeers.size > 0 ? 'var(--danger)' : 'var(--text-secondary)',
              opacity: selectedPeers.size > 0 ? 1 : 0.45
            }}
          >
            Delete{selectedPeers.size > 0 ? ` (${selectedPeers.size})` : ''}
          </button>
        </div>
      ) : (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            padding: '8px 16px 14px',
            zIndex: 25,
            pointerEvents: 'none'
          }}
        >
          <div
            className="stealth-glass-thin"
            onClick={() => {
              OrbiaHaptics.lightTick();
              setIsSearchExpanded(true);
            }}
            style={{
              height: '42px',
              borderRadius: '999px',
              padding: '0 16px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              cursor: 'pointer',
              pointerEvents: 'auto'
            }}
          >
            <OrbiaIcon name="Search" size={17} color="var(--text-secondary)" />
            <span className="orbia-body" style={{ color: 'var(--text-secondary)' }}>
              Search People
            </span>
          </div>
        </div>
      )}

      {/* Top-Left Filter & People Menu Popover */}
      {showFilterMenu && (
        <IosPopoverMenuDialog
          alignment="top-left"
          onDismiss={() => setShowFilterMenu(false)}
          items={[
            {
              title: 'Select Messages',
              icon: 'Checkmark',
              onClick: () => {
                setShowFilterMenu(false);
                setIsEditMode(true);
              }
            },
            {
              title: 'Messages',
              subtitle: 'All messages',
              icon: 'MessageBubble',
              selected: filterMode === 'ALL',
              onClick: () => {
                setFilterMode('ALL');
                setShowFilterMenu(false);
              }
            },
            {
              title: 'Unread',
              icon: 'MessageBubble',
              selected: filterMode === 'UNREAD',
              onClick: () => {
                setFilterMode('UNREAD');
                setShowFilterMenu(false);
              }
            },
            {
              title: 'People',
              badge: incomingRequestCount > 0 ? String(incomingRequestCount) : null,
              icon: 'PersonAdd',
              onClick: () => {
                setShowFilterMenu(false);
                setShowPeopleSheet(true);
              }
            },
            {
              title: 'Settings',
              icon: 'Info',
              onClick: () => {
                setShowFilterMenu(false);
                onOpenSettings();
              }
            },
            ...(state.isAdmin
              ? [
                  {
                    title: 'Admin',
                    icon: 'CheckmarkSeal',
                    tint: 'var(--accent)',
                    onClick: () => {
                      setShowFilterMenu(false);
                      onOpenAdminPanel();
                    }
                  }
                ]
              : [])
          ]}
        />
      )}

      {/* Top-Right Compose Menu Popover */}
      {showComposeMenu && (
        <IosPopoverMenuDialog
          alignment="top-right"
          onDismiss={() => setShowComposeMenu(false)}
          items={[
            {
              title: 'New Message',
              icon: 'Compose',
              onClick: () => {
                setShowComposeMenu(false);
                onOpenNewMessage();
              }
            },
            {
              title: 'New Group',
              icon: 'PersonAdd',
              onClick: () => {
                setShowComposeMenu(false);
                onOpenNewGroup();
              }
            },
            {
              title: 'Scan Nearby People',
              icon: 'NfcWaves',
              onClick: () => {
                setShowComposeMenu(false);
                onOpenNameDrop();
              }
            },
            {
              title: 'Add Status Update',
              icon: 'Camera',
              onClick: () => {
                setShowComposeMenu(false);
                onOpenPostStatus();
              }
            }
          ]}
        />
      )}

      {/* Expanded Search People Overlay */}
      {isSearchExpanded && (
        <ExpandedMessagesSearchOverlay
          query={searchQuery}
          onQueryChange={setSearchQuery}
          repository={repository}
          state={state}
          onSelectPeer={(peerUid) => {
            setIsSearchExpanded(false);
            setSearchQuery('');
            setSelectedSearchProfileUid(peerUid);
          }}
          onClose={() => {
            setIsSearchExpanded(false);
            setSearchQuery('');
          }}
        />
      )}

      {/* People Directory Sheet (Requests Received + All People Added) */}
      {showPeopleSheet && (
        <PeopleDirectorySheet
          repository={repository}
          state={state}
          onOpenChat={(peerId) => {
            setShowPeopleSheet(false);
            onOpenConversation(peerId);
          }}
          onDismiss={() => setShowPeopleSheet(false)}
        />
      )}

      {/* Search Person Quick Profile Sheet */}
      {selectedSearchProfileUid && (
        <SearchPersonQuickSheet
          targetUid={selectedSearchProfileUid}
          repository={repository}
          state={state}
          onOpenChat={(peerId) => {
            setSelectedSearchProfileUid(null);
            onOpenConversation(peerId);
          }}
          onDismiss={() => setSelectedSearchProfileUid(null)}
        />
      )}

      {/* Mandatory Delete Conversation Confirmation Sheet */}
      {pendingDeletePeerIds.length > 0 && (
        <OrbiaActionSheet
          title={
            pendingDeletePeerIds.length === 1
              ? `Delete Conversation with ${repository.displayNameOf(pendingDeletePeerIds[0])}?`
              : `Delete ${pendingDeletePeerIds.length} Conversations?`
          }
          message="This conversation will be removed from your messages."
          actions={[
            {
              label:
                pendingDeletePeerIds.length === 1
                  ? 'Delete Conversation'
                  : `Delete ${pendingDeletePeerIds.length} Conversations`,
              isDestructive: true,
              onClick: () => {
                const targets = [...pendingDeletePeerIds];
                setPendingDeletePeerIds([]);
                setSelectedPeers(new Set());
                setIsEditMode(false);
                targets.forEach((pId) => repository.deleteConversation(pId));
              }
            }
          ]}
          onDismiss={() => setPendingDeletePeerIds([])}
        />
      )}

      {/* Conversation Long-Press Context Menu */}
      {longPressedChat && (
        <ConversationLongPressMenuOverlay
          item={longPressedChat}
          onDismiss={() => setLongPressedChat(null)}
          onOpen={() => {
            const pId = longPressedChat.peerId;
            setLongPressedChat(null);
            onOpenConversation(pId);
          }}
          onTogglePin={() => {
            const pId = longPressedChat.peerId;
            setLongPressedChat(null);
            handleTogglePin(pId);
          }}
          onToggleUnread={() => {
            const { peerId, isUnread } = longPressedChat;
            setLongPressedChat(null);
            repository.toggleConversationUnread(peerId, !isUnread);
          }}
          onToggleMute={() => {
            const { peerId, entry } = longPressedChat;
            setLongPressedChat(null);
            repository.setConversationMuted(peerId, !entry.muted);
          }}
          onReport={() => {
            const pId = longPressedChat.peerId;
            setLongPressedChat(null);
            onOpenReport(OrbiaConstants.isGroup(pId) ? 'group' : 'user', pId, pId);
          }}
          onDelete={() => {
            const pId = longPressedChat.peerId;
            setLongPressedChat(null);
            setPendingDeletePeerIds([pId]);
          }}
        />
      )}
    </div>
  );
}

function PeopleDirectorySheet({ repository, state, onOpenChat, onDismiss }) {
  const incomingUids = Object.keys(state.incomingRequests || {});
  const sortedContacts = useMemo(() => {
    return Object.keys(state.contacts || {})
      .filter((id) => !OrbiaConstants.isGroup(id) && id !== state.currentUser?.uid)
      .sort((a, b) =>
        repository.displayNameOf(a).toLowerCase().localeCompare(repository.displayNameOf(b).toLowerCase())
      );
  }, [state.contacts, state.users, state.currentUser?.uid, repository]);

  return (
    <OrbiaSheetModal onDismiss={onDismiss} fullHeight={true}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 18px'
        }}
      >
        <div style={{ width: '48px' }} />
        <span className="orbia-headline">People</span>
        <button
          type="button"
          onClick={onDismiss}
          className="orbia-body-semibold"
          style={{ color: 'var(--accent)' }}
        >
          Done
        </button>
      </div>
      <div className="orbia-full-divider" />

      <div className="orbia-scroll" style={{ flex: 1, padding: '12px 0 40px' }}>
        {/* 1. Requests Received */}
        <OrbiaInsetGroupedSection
          headerTitle={`Requests Received (${incomingUids.length})`}
          style={{ paddingBottom: '18px' }}
        >
          {incomingUids.length === 0 ? (
            <div className="orbia-subhead" style={{ padding: '14px 16px', color: 'var(--text-secondary)' }}>
              No pending requests
            </div>
          ) : (
            incomingUids.map((fromUid, idx) => {
              const reqName = repository.displayNameOf(fromUid);
              const reqHandle = state.users?.[fromUid]?.username
                ? `@${state.users[fromUid].username}`
                : '@member';
              const reqVerified = Boolean(
                state.users?.[fromUid]?.verified || state.users?.[fromUid]?.badge
              );
              return (
                <React.Fragment key={fromUid}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      padding: '10px 16px',
                      gap: '12px'
                    }}
                  >
                    <OrbiaAvatar
                      name={reqName}
                      photoDataUrl={state.photos?.[fromUid]}
                      size={44}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <span
                          className="orbia-body-semibold"
                          style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                        >
                          {reqName}
                        </span>
                        {reqVerified && <OrbiaVerifiedBadge size={15} />}
                      </div>
                      <div className="orbia-caption" style={{ color: 'var(--text-secondary)' }}>
                        {reqHandle}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        type="button"
                        onClick={() => {
                          OrbiaHaptics.reactionSuccess();
                          repository.acceptFollowRequest(fromUid);
                        }}
                        className="orbia-caption-semibold"
                        style={{
                          background: 'var(--accent)',
                          color: '#FFFFFF',
                          padding: '6px 12px',
                          borderRadius: '999px'
                        }}
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          OrbiaHaptics.lightTick();
                          repository.declineFollowRequest(fromUid);
                        }}
                        className="orbia-caption-semibold"
                        style={{
                          background: 'var(--raised-surface)',
                          color: 'var(--danger)',
                          padding: '6px 12px',
                          borderRadius: '999px'
                        }}
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                  {idx < incomingUids.length - 1 && (
                    <div className="orbia-hairline-divider" style={{ marginLeft: '72px' }} />
                  )}
                </React.Fragment>
              );
            })
          )}
        </OrbiaInsetGroupedSection>

        {/* 2. All People Added */}
        <OrbiaInsetGroupedSection
          headerTitle={`All People Added (${sortedContacts.length})`}
          style={{ paddingBottom: '18px' }}
        >
          {sortedContacts.length === 0 ? (
            <div className="orbia-subhead" style={{ padding: '14px 16px', color: 'var(--text-secondary)' }}>
              No people added yet. Use Search People to find and add friends.
            </div>
          ) : (
            sortedContacts.map((uid, idx) => {
              const pName = repository.displayNameOf(uid);
              const pHandle = state.users?.[uid]?.username
                ? `@${state.users[uid].username}`
                : '@member';
              const pVerified = Boolean(state.users?.[uid]?.verified || state.users?.[uid]?.badge);
              return (
                <React.Fragment key={uid}>
                  <div
                    onClick={() => {
                      OrbiaHaptics.lightTick();
                      onOpenChat(uid);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      padding: '10px 16px',
                      gap: '12px',
                      cursor: 'pointer'
                    }}
                  >
                    <OrbiaAvatar
                      name={pName}
                      photoDataUrl={state.photos?.[uid]}
                      size={44}
                      isOnline={repository.isUserOnline(uid)}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <span
                          className="orbia-body-semibold"
                          style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                        >
                          {pName}
                        </span>
                        {pVerified && <OrbiaVerifiedBadge size={15} />}
                      </div>
                      <div className="orbia-caption" style={{ color: 'var(--text-secondary)' }}>
                        {pHandle}
                      </div>
                    </div>
                    <OrbiaIcon name="ChevronRight" size={16} color="var(--text-secondary)" />
                  </div>
                  {idx < sortedContacts.length - 1 && (
                    <div className="orbia-hairline-divider" style={{ marginLeft: '72px' }} />
                  )}
                </React.Fragment>
              );
            })
          )}
        </OrbiaInsetGroupedSection>
      </div>
    </OrbiaSheetModal>
  );
}

function SearchPersonQuickSheet({ targetUid, repository, state, onOpenChat, onDismiss }) {
  useEffect(() => {
    repository.watchUser(targetUid);
  }, [targetUid, repository]);

  const profile = state.users?.[targetUid];
  const displayName =
    repository.displayNameOf(targetUid) !== 'User'
      ? repository.displayNameOf(targetUid)
      : profile?.name || 'Stealth User';
  const handle = profile?.username ? `@${profile.username}` : '';
  const isVerified = Boolean(profile?.verified || profile?.badge);
  const isContact = Boolean(state.contacts?.[targetUid]);
  const hasIncoming = Boolean(state.incomingRequests?.[targetUid]);
  const isRequested = Boolean(state.sentRequests?.[targetUid]);

  return (
    <OrbiaSheetModal onDismiss={onDismiss}>
      <div
        style={{
          padding: '18px 22px 24px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center'
        }}
      >
        <OrbiaAvatar
          name={displayName}
          photoDataUrl={state.photos?.[targetUid]}
          size={80}
          isOnline={repository.isUserOnline(targetUid)}
        />
        <div style={{ height: '12px' }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          <span className="orbia-title" style={{ fontSize: '21px' }}>
            {displayName}
          </span>
          {isVerified && <OrbiaVerifiedBadge size={16} />}
        </div>
        {handle && (
          <div className="orbia-subhead" style={{ color: 'var(--text-secondary)', marginTop: '2px' }}>
            {handle}
          </div>
        )}
        <div style={{ height: '20px' }} />

        <div style={{ display: 'flex', width: '100%', gap: '10px' }}>
          {!isContact && (
            <button
              type="button"
              disabled={isRequested}
              onClick={() => {
                OrbiaHaptics.reactionSuccess();
                if (hasIncoming) repository.acceptFollowRequest(targetUid);
                else repository.sendFollowRequest(targetUid);
              }}
              className="orbia-body-semibold"
              style={{
                flex: 1,
                height: '46px',
                borderRadius: '999px',
                background: 'var(--raised-surface)',
                color: 'var(--accent)',
                opacity: isRequested ? 0.6 : 1
              }}
            >
              {hasIncoming ? 'Accept Request' : isRequested ? 'Requested' : 'Add Person'}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              OrbiaHaptics.lightTick();
              onOpenChat(targetUid);
            }}
            className="orbia-body-semibold"
            style={{
              flex: 1,
              height: '46px',
              borderRadius: '999px',
              background: 'var(--accent)',
              color: '#FFFFFF'
            }}
          >
            Message
          </button>
        </div>
      </div>
    </OrbiaSheetModal>
  );
}

function AppleMessagesConversationRow({
  entry,
  title,
  photoUrl,
  isGroup,
  isVerified,
  isOnline,
  isUnread,
  isPinned,
  isTyping,
  draftText,
  isEditMode,
  isSelected,
  onClick,
  onLongPress,
  onSwipePin,
  onSwipeUnread,
  onSwipeMute,
  onSwipeDelete
}) {
  const [offsetX, setOffsetX] = useState(0);
  const touchRef = useRef({ x: 0, y: 0, swiping: false, timer: null });

  const handleTouchStart = (e) => {
    if (isEditMode) return;
    const t = e.touches[0];
    touchRef.current.x = t.clientX;
    touchRef.current.y = t.clientY;
    touchRef.current.swiping = false;
    clearTimeout(touchRef.current.timer);
    touchRef.current.timer = setTimeout(() => {
      if (!touchRef.current.swiping && Math.abs(offsetX) < 6) {
        onLongPress();
      }
    }, 500);
  };

  const handleTouchMove = (e) => {
    if (isEditMode) return;
    const t = e.touches[0];
    const dx = t.clientX - touchRef.current.x;
    const dy = t.clientY - touchRef.current.y;
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) {
      clearTimeout(touchRef.current.timer);
    }
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 12) {
      touchRef.current.swiping = true;
      setOffsetX(Math.max(-164, Math.min(164, dx)));
    }
  };

  const handleTouchEnd = () => {
    clearTimeout(touchRef.current.timer);
    if (offsetX > 54) setOffsetX(148);
    else if (offsetX < -54) setOffsetX(-148);
    else setOffsetX(0);
  };

  const previewText = OrbiaPreviewFormatter.cleanPreviewText(entry?.last ?? entry?.lastMsg ?? '');
  const timeText = formatListTimestamp(Number(entry?.ts || entry?.lastTime || 0));

  return (
    <div style={{ position: 'relative', width: '100%', overflow: 'hidden', background: 'var(--bg)' }}>
      {/* Revealed Swipe Action Buttons */}
      {offsetX !== 0 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'stretch',
            justifyContent: 'space-between'
          }}
        >
          {/* Left Revealed (Swipe Right): Unread + Pin */}
          <div style={{ display: 'flex', alignItems: 'stretch' }}>
            {offsetX > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setOffsetX(0);
                    onSwipeUnread();
                  }}
                  style={{
                    width: '74px',
                    background: 'var(--accent)',
                    color: '#FFFFFF',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px'
                  }}
                >
                  <OrbiaIcon name="MessageBubble" size={18} color="#FFFFFF" />
                  <span style={{ fontSize: '11px', fontWeight: 600 }}>
                    {isUnread ? 'Read' : 'Unread'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOffsetX(0);
                    onSwipePin();
                  }}
                  style={{
                    width: '74px',
                    background: 'var(--pin-yellow)',
                    color: '#000000',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px'
                  }}
                >
                  <OrbiaIcon name="Pin" size={18} color="#000000" />
                  <span style={{ fontSize: '11px', fontWeight: 600 }}>
                    {isPinned ? 'Unpin' : 'Pin'}
                  </span>
                </button>
              </>
            )}
          </div>

          {/* Right Revealed (Swipe Left): Silent + Delete */}
          <div style={{ display: 'flex', alignItems: 'stretch' }}>
            {offsetX < 0 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setOffsetX(0);
                    onSwipeMute();
                  }}
                  style={{
                    width: '74px',
                    background: 'var(--hide-alerts-purple)',
                    color: '#FFFFFF',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px'
                  }}
                >
                  <OrbiaIcon name="BellSlash" size={18} color="#FFFFFF" />
                  <span style={{ fontSize: '11px', fontWeight: 600 }}>
                    {entry?.muted ? 'Unmute' : 'Silent'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOffsetX(0);
                    onSwipeDelete();
                  }}
                  style={{
                    width: '74px',
                    background: 'var(--danger)',
                    color: '#FFFFFF',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px'
                  }}
                >
                  <OrbiaIcon name="Trash" size={18} color="#FFFFFF" />
                  <span style={{ fontSize: '11px', fontWeight: 600 }}>Delete</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Foreground Sliding Row */}
      <div
        onClick={() => {
          if (offsetX !== 0) {
            setOffsetX(0);
            return;
          }
          onClick();
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          onLongPress();
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{
          position: 'relative',
          transform: `translateX(${offsetX}px)`,
          transition: touchRef.current.swiping
            ? 'none'
            : 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)',
          background: isSelected ? 'var(--grouped-surface)' : 'var(--bg)',
          minHeight: '76px',
          padding: '10px 16px',
          display: 'flex',
          alignItems: 'center',
          cursor: 'pointer'
        }}
      >
        {/* Reserved 14px Left Slot for Unread Blue Dot */}
        {!isEditMode && (
          <div
            style={{
              width: '14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              marginLeft: '-8px',
              marginRight: '4px'
            }}
          >
            {isUnread && (
              <div
                style={{
                  width: '10px',
                  height: '10px',
                  borderRadius: '50%',
                  background: 'var(--accent)'
                }}
              />
            )}
          </div>
        )}

        {isEditMode && (
          <div style={{ marginRight: '12px' }}>
            <IosMessageSelectionCheckbox selected={isSelected} onClick={onClick} />
          </div>
        )}

        <OrbiaAvatar
          name={title}
          photoDataUrl={photoUrl}
          size={50}
          isOnline={isOnline}
          isGroup={isGroup}
        />

        <div style={{ width: '12px', flexShrink: 0 }} />

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', minWidth: 0, flex: 1 }}>
              <span
                className="orbia-headline"
                style={{
                  fontWeight: isUnread ? 700 : 600,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}
              >
                {title}
              </span>
              {isVerified && <OrbiaVerifiedBadge size={16} />}
              {entry?.muted && (
                <OrbiaIcon name="BellSlash" size={14} color="var(--text-secondary)" />
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
              {isPinned && <OrbiaIcon name="Pin" size={12} color="var(--text-secondary)" />}
              <span className="orbia-subhead" style={{ color: 'var(--text-secondary)' }}>
                {timeText}
              </span>
              <OrbiaIcon name="ChevronRight" size={14} color="var(--text-secondary)" />
            </div>
          </div>

          <div style={{ marginTop: '2px' }}>
            {isTyping ? (
              <span className="orbia-subhead" style={{ color: 'var(--accent)', fontStyle: 'italic' }}>
                typing…
              </span>
            ) : draftText ? (
              <div
                className="orbia-subhead"
                style={{
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden'
                }}
              >
                <span style={{ color: 'var(--danger)', fontWeight: 500 }}>Draft: </span>
                <span style={{ color: 'var(--text-secondary)' }}>
                  {OrbiaPreviewFormatter.cleanPreviewText(draftText)}
                </span>
              </div>
            ) : (
              <div
                className="orbia-subhead"
                style={{
                  color: 'var(--text-secondary)',
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden'
                }}
              >
                {previewText || 'No messages yet'}
              </div>
            )}
          </div>
        </div>

        {/* Hairline separator starting at 78px */}
        <div
          style={{
            position: 'absolute',
            left: isEditMode ? '112px' : '78px',
            right: 0,
            bottom: 0,
            height: '0.5px',
            background: 'var(--separator)'
          }}
        />
      </div>
    </div>
  );
}

function IosPopoverMenuDialog({ alignment = 'top-left', items = [], onDismiss }) {
  return (
    <div
      onClick={onDismiss}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="stealth-glass-regular"
        style={{
          position: 'absolute',
          top: '58px',
          left: alignment === 'top-left' ? '16px' : undefined,
          right: alignment === 'top-right' ? '16px' : undefined,
          width: '254px',
          borderRadius: '22px',
          overflow: 'hidden'
        }}
      >
        {items.map((item, idx) => {
          const tint = item.tint || 'var(--text-primary)';
          return (
            <React.Fragment key={item.title}>
              <button
                type="button"
                onClick={() => {
                  OrbiaHaptics.lightTick();
                  item.onClick();
                }}
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  textAlign: 'left'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ width: '16px', fontWeight: 700, color: 'var(--accent)' }}>
                    {item.selected ? '✓' : ''}
                  </span>
                  <div>
                    <div className="orbia-body" style={{ color: tint }}>
                      {item.title}
                    </div>
                    {item.subtitle && (
                      <div className="orbia-caption" style={{ color: 'var(--text-secondary)' }}>
                        {item.subtitle}
                      </div>
                    )}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {item.badge && (
                    <span
                      className="orbia-caption-semibold"
                      style={{
                        background: 'var(--accent)',
                        color: '#FFFFFF',
                        padding: '2px 7px',
                        borderRadius: '999px'
                      }}
                    >
                      {item.badge}
                    </span>
                  )}
                  {item.icon && <OrbiaIcon name={item.icon} size={18} color={tint} />}
                </div>
              </button>
              {idx < items.length - 1 && <div className="orbia-full-divider" />}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}

function ExpandedMessagesSearchOverlay({
  query,
  onQueryChange,
  repository,
  state,
  onSelectPeer,
  onClose
}) {
  const myUid = state.currentUser?.uid || '';
  const [exactMatchUid, setExactMatchUid] = useState(null);
  const [exactMatchGroups, setExactMatchGroups] = useState([]);
  const normalized = query.trim().replace(/^@/, '').toLowerCase();

  useEffect(() => {
    let active = true;
    if (normalized.length >= 2) {
      repository.searchExactUsername(normalized).then((res) => {
        if (!active) return;
        const foundUid = typeof res === 'string' ? res : res?.uid || res?.users?.[0]?.uid || null;
        setExactMatchUid(foundUid && foundUid !== myUid ? foundUid : null);
        setExactMatchGroups(Array.isArray(res?.groups) ? res.groups : []);
      });
    } else {
      setExactMatchUid(null);
      setExactMatchGroups([]);
    }
    return () => {
      active = false;
    };
  }, [normalized, myUid, repository]);

  const matchingContacts = useMemo(() => {
    const contactUids = Object.keys(state.contacts || {}).filter((u) => u !== myUid);
    return contactUids.filter((u) => {
      if (!normalized) return true;
      const profile = state.users?.[u];
      const name = repository.displayNameOf(u).toLowerCase();
      const uname = (profile?.username || '').toLowerCase();
      return name.includes(normalized) || uname.includes(normalized);
    });
  }, [state.contacts, state.users, myUid, normalized, repository]);

  const incomingRequestUids = Object.keys(state.incomingRequests || {});

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 90,
        background: 'var(--bg)',
        display: 'flex',
        flexDirection: 'column'
      }}
    >
      <div
        style={{
          padding: '12px 16px 8px',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          borderBottom: '0.5px solid var(--separator)'
        }}
      >
        <div
          style={{
            flex: 1,
            height: '42px',
            borderRadius: '999px',
            background: 'var(--grouped-surface)',
            padding: '0 14px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <OrbiaIcon name="Search" size={16} color="var(--text-secondary)" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search People"
            className="orbia-body"
            style={{ flex: 1 }}
          />
          {query ? (
            <button type="button" onClick={() => onQueryChange('')}>
              <OrbiaIcon name="Xmark" size={14} color="var(--text-secondary)" />
            </button>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="orbia-body"
          style={{ color: 'var(--accent)' }}
        >
          Cancel
        </button>
      </div>

      <div className="orbia-scroll" style={{ flex: 1, padding: '12px 16px' }}>
        {incomingRequestUids.length > 0 && (
          <div style={{ marginBottom: '18px' }}>
            <div className="orbia-grouped-header" style={{ paddingLeft: '4px' }}>
              Friend Requests ({incomingRequestUids.length})
            </div>
            {incomingRequestUids.map((reqUid) => {
              const name = repository.displayNameOf(reqUid);
              const uname = state.users?.[reqUid]?.username || '';
              return (
                <div
                  key={reqUid}
                  style={{
                    background: 'var(--grouped-surface)',
                    borderRadius: '14px',
                    padding: '10px 14px',
                    marginBottom: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px'
                  }}
                >
                  <OrbiaAvatar name={name} photoDataUrl={state.photos?.[reqUid]} size={42} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="orbia-headline">{name}</div>
                    {uname && (
                      <div className="orbia-footnote" style={{ color: 'var(--text-secondary)' }}>
                        @{uname}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      OrbiaHaptics.reactionSuccess();
                      repository.acceptFollowRequest(reqUid);
                    }}
                    className="orbia-caption-semibold"
                    style={{
                      background: 'var(--accent)',
                      color: '#FFFFFF',
                      padding: '6px 12px',
                      borderRadius: '999px'
                    }}
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => repository.declineFollowRequest(reqUid)}
                    className="orbia-caption-semibold"
                    style={{
                      background: 'var(--raised-surface)',
                      color: 'var(--danger)',
                      padding: '6px 12px',
                      borderRadius: '999px'
                    }}
                  >
                    Reject
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {matchingContacts.length > 0 && (
          <div style={{ marginBottom: '18px' }}>
            <div className="orbia-grouped-header" style={{ paddingLeft: '4px' }}>
              People
            </div>
            {matchingContacts.map((u) => {
              const name = repository.displayNameOf(u);
              const profile = state.users?.[u];
              return (
                <div
                  key={u}
                  onClick={() => onSelectPeer(u)}
                  style={{
                    padding: '10px 4px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    borderBottom: '0.5px solid var(--separator)',
                    cursor: 'pointer'
                  }}
                >
                  <OrbiaAvatar
                    name={name}
                    photoDataUrl={state.photos?.[u]}
                    size={40}
                    isOnline={repository.isUserOnline(u)}
                  />
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span className="orbia-headline">{name}</span>
                      {(profile?.verified || profile?.badge) && <OrbiaVerifiedBadge size={15} />}
                    </div>
                    {profile?.username && (
                      <div className="orbia-footnote" style={{ color: 'var(--text-secondary)' }}>
                        @{profile.username}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      OrbiaHaptics.warningDestructive();
                      repository.removeFriend(u);
                    }}
                    className="orbia-caption-semibold"
                    style={{
                      background: 'rgba(255, 69, 58, 0.14)',
                      color: 'var(--danger)',
                      padding: '5px 10px',
                      borderRadius: '999px',
                      marginRight: '6px'
                    }}
                  >
                    Remove
                  </button>
                  <OrbiaIcon name="ChevronRight" size={15} color="var(--text-secondary)" />
                </div>
              );
            })}
          </div>
        )}

        {exactMatchUid && !state.contacts?.[exactMatchUid] && (
          <div>
            <div className="orbia-grouped-header" style={{ paddingLeft: '4px' }}>
              Find on Stealth
            </div>
            <div
              onClick={() => onSelectPeer(exactMatchUid)}
              style={{
                padding: '10px 4px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                borderBottom: '0.5px solid var(--separator)',
                cursor: 'pointer'
              }}
            >
              <OrbiaAvatar
                name={repository.displayNameOf(exactMatchUid)}
                photoDataUrl={state.photos?.[exactMatchUid]}
                size={40}
                isOnline={repository.isUserOnline(exactMatchUid)}
              />
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span className="orbia-headline">{repository.displayNameOf(exactMatchUid)}</span>
                  {(state.users?.[exactMatchUid]?.verified ||
                    state.users?.[exactMatchUid]?.badge) && <OrbiaVerifiedBadge size={15} />}
                </div>
                <div className="orbia-footnote" style={{ color: 'var(--text-secondary)' }}>
                  @{state.users?.[exactMatchUid]?.username || normalized}
                </div>
              </div>
              <OrbiaIcon name="ChevronRight" size={15} color="var(--text-secondary)" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ConversationLongPressMenuOverlay({
  item,
  onDismiss,
  onOpen,
  onTogglePin,
  onToggleUnread,
  onToggleMute,
  onReport,
  onDelete
}) {
  const { entry, title, photoUrl, isGroup, isVerified, isOnline, isUnread, isPinned } = item;
  const preview = OrbiaPreviewFormatter.cleanPreviewText(entry?.last ?? entry?.lastMsg ?? '');

  const actions = [
    { label: isPinned ? 'Unpin' : 'Pin', icon: 'Pin', onClick: onTogglePin },
    {
      label: isUnread ? 'Mark as Read' : 'Mark as Unread',
      icon: 'MessageBubble',
      onClick: onToggleUnread
    },
    {
      label: entry?.muted ? 'Show Alerts' : 'Hide Alerts',
      icon: 'BellSlash',
      onClick: onToggleMute
    },
    { label: 'Report', icon: 'Flag', destructive: true, onClick: onReport },
    { label: 'Delete', icon: 'Trash', destructive: true, onClick: onDelete }
  ];

  return (
    <div
      onClick={onDismiss}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 95,
        background: 'rgba(0, 0, 0, 0.52)',
        backdropFilter: 'blur(24px)',
        WebkitBackdropFilter: 'blur(24px)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '0 20px'
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ width: '100%', maxWidth: '340px', margin: '0 auto' }}
      >
        <div
          onClick={onOpen}
          style={{
            background: 'var(--grouped-surface)',
            borderRadius: '16px',
            border: '0.5px solid var(--glass-border)',
            padding: '14px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            cursor: 'pointer',
            transform: 'scale(1.02)'
          }}
        >
          <OrbiaAvatar
            name={title}
            photoDataUrl={photoUrl}
            size={50}
            isOnline={isOnline}
            isGroup={isGroup}
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span className="orbia-headline">{title}</span>
              {isVerified && <OrbiaVerifiedBadge size={16} />}
            </div>
            <div className="orbia-subhead" style={{ color: 'var(--text-secondary)', marginTop: '2px' }}>
              {preview || 'Conversation'}
            </div>
          </div>
        </div>

        <div
          className="stealth-glass-regular"
          style={{
            marginTop: '12px',
            width: '100%',
            borderRadius: '22px',
            overflow: 'hidden'
          }}
        >
          {actions.map((act, idx) => {
            const color = act.destructive ? 'var(--danger)' : 'var(--text-primary)';
            return (
              <React.Fragment key={act.label}>
                <button
                  type="button"
                  onClick={act.onClick}
                  style={{
                    width: '100%',
                    padding: '13px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    color
                  }}
                  className="orbia-body"
                >
                  <span>{act.label}</span>
                  <OrbiaIcon name={act.icon} size={18} color={color} />
                </button>
                {idx < actions.length - 1 && <div className="orbia-full-divider" />}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. CONVERSATION SCREEN (Exact 1:1 port of Stealth ConversationScreen.kt)
   ═══════════════════════════════════════════════════════════════════════════ */

export function ConversationScreen({
  peerId,
  repository,
  state,
  onBack,
  onOpenDetails,
  onStartAudioCall,
  onStartVideoCall,
  onOpenPhotoViewer,
  onOpenReport,
  onSwitchConversation
}) {
  const myUid = state.currentUser?.uid || '';
  const isGroup = OrbiaConstants.isGroup(peerId);
  const cid = OrbiaConstants.chatId(myUid, peerId);

  const [inputText, setInputText] = useState(() => state.drafts?.[peerId] || '');
  const [replyTarget, setReplyTarget] = useState(null);
  const [editingMessage, setEditingMessage] = useState(null);
  const [pendingPhotoDataUrl, setPendingPhotoDataUrl] = useState(null);

  // Overlays & Sheets
  const [activeMessageMenu, setActiveMessageMenu] = useState(null);
  const [reactorsSheetMsg, setReactorsSheetMsg] = useState(null);
  const [editHistoryMsg, setEditHistoryMsg] = useState(null);
  const [forwardMessagesList, setForwardMessagesList] = useState(null);
  const [pendingSingleDeleteMsg, setPendingSingleDeleteMsg] = useState(null);
  const [showMultiSelectDeleteConfirm, setShowMultiSelectDeleteConfirm] = useState(false);
  const [showPlusDrawer, setShowPlusDrawer] = useState(false);
  const [showSendEffectsSheet, setShowSendEffectsSheet] = useState(false);
  const [showCallChooserSheet, setShowCallChooserSheet] = useState(false);
  const [showPollCreator, setShowPollCreator] = useState(false);
  const [activeScreenEffect, setActiveScreenEffect] = useState(null);
  const [flashedMsgKey, setFlashedMsgKey] = useState(null);
  const [unsentNotices, setUnsentNotices] = useState([]);

  // Multi-select mode ("More...")
  const [isMultiSelectMode, setIsMultiSelectMode] = useState(false);
  const [selectedMsgKeys, setSelectedMsgKeys] = useState(() => new Set());
  const [unsendingKeys, setUnsendingKeys] = useState(() => new Set());

  // Voice Note Live Recording
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [recordingElapsedMs, setRecordingElapsedMs] = useState(0);
  const [recordingLiveBars, setRecordingLiveBars] = useState(() => Array(20).fill(0.16));
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordingTimerRef = useRef(null);
  const recordingStartRef = useRef(0);
  const recordedAmpsRef = useRef([]);

  // Voice Note Playback
  const [playingVoiceKey, setPlayingVoiceKey] = useState(null);
  const [voiceProgress, setVoiceProgress] = useState(0);
  const [voiceSpeed, setVoiceSpeed] = useState(1.0);
  const [voiceFailedKey, setVoiceFailedKey] = useState(null);
  const audioPlayerRef = useRef(null);

  const timelineRef = useRef(null);
  const photoInputRef = useRef(null);
  const [showScrollBottomBtn, setShowScrollBottomBtn] = useState(false);
  const prevMsgCountRef = useRef(0);

  useEffect(() => {
    setInputText(state.drafts?.[peerId] || '');
    setReplyTarget(null);
    setEditingMessage(null);
    setPendingPhotoDataUrl(null);
    setIsMultiSelectMode(false);
    setSelectedMsgKeys(new Set());
    setUnsentNotices([]);
  }, [peerId]);

  const groupInfo = isGroup ? state.groups?.[peerId] : null;
  const peerProfile = !isGroup ? state.users?.[peerId] : null;
  const title = repository.displayNameOf(peerId);
  const avatarDataUrl = isGroup
    ? groupInfo?.photo || state.photos?.[peerId]
    : repository.visiblePhotoOf(peerId);
  const isVerified = !isGroup && Boolean(peerProfile?.verified || peerProfile?.badge);
  const isOnline = !isGroup && repository.isUserOnline(peerId);
  const isPeerBlocked = Boolean(!isGroup && state.blocked?.[peerId]);
  const isUnknownSender = Boolean(!isGroup && !state.contacts?.[peerId]);
  const [dismissedUnknownBanner, setDismissedUnknownBanner] = useState(false);

  const isPeerTyping = repository.isPeerTypingInChat(cid, peerId);
  const wallpaperId =
    state.chatWallpapers?.[peerId] || state.chatWallpapers?.['default'] || 'aurora';
  const isDark = state.themePref !== 'light';

  const visibleMessages = useMemo(() => {
    return (state.activeChatMessages || []).filter(
      (m) => m && !m.del && !m.unsent && !m.deletedBy?.[myUid]
    );
  }, [state.activeChatMessages, myUid]);

  const myLastMessageKey = useMemo(() => {
    for (let i = visibleMessages.length - 1; i >= 0; i--) {
      const mSender = visibleMessages[i].uid || visibleMessages[i].sender;
      if (mSender === myUid) return visibleMessages[i].key;
    }
    return null;
  }, [visibleMessages, myUid]);

  const pinnedMessage = useMemo(
    () => state.activePinnedMessage || visibleMessages.find((m) => m.pinned),
    [state.activePinnedMessage, visibleMessages]
  );

  // Other unread chats count for top-left capsule
  const otherUnreadCount = useMemo(() => {
    let count = 0;
    for (const [pId, entry] of Object.entries(state.userChats || {})) {
      if (pId === peerId || !entry || state.blocked?.[pId]) continue;
      if (typeof entry.unread === 'number' && entry.unread > 0) {
        count += entry.unread;
        continue;
      }
      const myRead = Number(
        state.readReceipts?.[OrbiaConstants.chatId(myUid, pId)]?.[myUid] ||
          entry.readTs ||
          0
      );
      const lastFrom = entry.from || entry.lastSender || '';
      const lastTs = Number(entry.ts || entry.lastTime || 0);
      if (
        entry.manualUnread ||
        (lastFrom && lastFrom !== myUid && lastTs > myRead)
      ) {
        count++;
      }
    }
    return count;
  }, [state.userChats, state.readReceipts, state.blocked, peerId, myUid]);

  // Auto-scroll on new messages & trigger incoming screen effects
  useEffect(() => {
    if (visibleMessages.length !== prevMsgCountRef.current) {
      prevMsgCountRef.current = visibleMessages.length;
      const last = visibleMessages[visibleMessages.length - 1];
      if (last && last.text) {
        const eff = OrbiaPreviewFormatter.extractEffect(last.text);
        if (
          eff &&
          [
            'echo',
            'spotlight',
            'balloons',
            'confetti',
            'love',
            'lasers',
            'fireworks',
            'celebration'
          ].includes(eff.effectId) &&
          repository.nowServerMs() - Number(last.timestamp || last.ts || 0) < 6000
        ) {
          setActiveScreenEffect(eff.effectId);
        }
      }
      setTimeout(() => {
        if (timelineRef.current) {
          timelineRef.current.scrollTop = timelineRef.current.scrollHeight;
        }
      }, 40);
    }
  }, [visibleMessages, repository]);

  // Group @mention autocomplete
  const mentionCandidates = useMemo(() => {
    if (!isGroup || !groupInfo?.members) return [];
    const atIdx = inputText.lastIndexOf('@');
    if (atIdx === -1) return [];
    const afterAt = inputText.slice(atIdx + 1);
    if (afterAt.includes(' ')) return [];
    const q = afterAt.toLowerCase();
    return Object.keys(groupInfo.members)
      .filter((u) => u !== myUid)
      .filter((u) => {
        const uname = (state.users?.[u]?.username || '').toLowerCase();
        const dname = repository.displayNameOf(u).toLowerCase();
        return !q || uname.includes(q) || dname.includes(q);
      })
      .slice(0, 5);
  }, [isGroup, groupInfo, inputText, myUid, state.users, repository]);

  // Voice Note Live Recording
  const startVoiceRecording = async () => {
    OrbiaHaptics.mediumPin();
    setIsRecordingVoice(true);
    setRecordingElapsedMs(0);
    recordedAmpsRef.current = [];
    audioChunksRef.current = [];
    recordingStartRef.current = Date.now();

    clearInterval(recordingTimerRef.current);
    recordingTimerRef.current = setInterval(() => {
      const elapsed = Date.now() - recordingStartRef.current;
      setRecordingElapsedMs(elapsed);
      const amp = 0.14 + Math.random() * 0.78;
      recordedAmpsRef.current.push(amp);
      setRecordingLiveBars((prev) => [...prev.slice(1), amp]);
    }, 90);

    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };
        recorder.start();
      }
    } catch {}
  };

  const cancelVoiceRecording = () => {
    OrbiaHaptics.warningDestructive();
    clearInterval(recordingTimerRef.current);
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
        mediaRecorderRef.current.stream?.getTracks().forEach((t) => t.stop());
      }
    } catch {}
    mediaRecorderRef.current = null;
    setIsRecordingVoice(false);
  };

  const finishAndSendVoiceRecording = () => {
    clearInterval(recordingTimerRef.current);
    const durationSec = Math.max(1, Math.round((Date.now() - recordingStartRef.current) / 1000));
    const rawAmps =
      recordedAmpsRef.current.length > 0 ? recordedAmpsRef.current : Array(40).fill(0.35);
    const barsCsv = Array.from({ length: 40 }, (_, i) => {
      const idx = Math.min(rawAmps.length - 1, Math.floor((i / 40) * rawAmps.length));
      return Number(rawAmps[idx] || 0.25).toFixed(2);
    }).join(',');

    const finalize = (base64Audio) => {
      setIsRecordingVoice(false);
      OrbiaSounds.playSentSwoosh();
      repository.sendVoiceNoteMessage(peerId, durationSec, barsCsv, base64Audio, replyTarget);
      setReplyTarget(null);
    };

    try {
      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== 'inactive') {
        recorder.onstop = () => {
          recorder.stream?.getTracks().forEach((t) => t.stop());
          const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          const reader = new FileReader();
          reader.onloadend = () => {
            const dataUrl = String(reader.result || '');
            const b64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
            finalize(b64);
          };
          reader.readAsDataURL(blob);
        };
        recorder.stop();
      } else {
        finalize('');
      }
    } catch {
      finalize('');
    }
    mediaRecorderRef.current = null;
  };

  // Voice Note Playback
  const handleTogglePlayVoice = async (msg) => {
    OrbiaHaptics.lightTick();
    setVoiceFailedKey(null);

    if (playingVoiceKey === msg.key) {
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
        audioPlayerRef.current = null;
      }
      setPlayingVoiceKey(null);
      setVoiceProgress(0);
      return;
    }

    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current = null;
    }

    setPlayingVoiceKey(msg.key);
    setVoiceProgress(0);

    try {
      const base64 = await repository.fetchVoiceNoteBase64(cid, msg.key);
      if (base64) {
        const src = base64.startsWith('data:') ? base64 : `data:audio/mp4;base64,${base64}`;
        const audio = new Audio(src);
        audio.playbackRate = voiceSpeed;
        audioPlayerRef.current = audio;
        audio.ontimeupdate = () => {
          if (audio.duration > 0) {
            setVoiceProgress(Math.min(1, audio.currentTime / audio.duration));
          }
        };
        audio.onended = () => {
          setPlayingVoiceKey(null);
          setVoiceProgress(0);
        };
        audio.onerror = () => {
          setPlayingVoiceKey(null);
          setVoiceFailedKey(msg.key);
        };
        await audio.play();
      } else {
        const stripped = OrbiaPreviewFormatter.stripEffectTag(msg.text || '');
        const parts = stripped.split('|');
        const durSec = Math.max(1, Number(parts[1] || 3));
        const totalMs = durSec * 1000;
        const start = Date.now();
        const interval = setInterval(() => {
          const p = Math.min(1, ((Date.now() - start) * voiceSpeed) / totalMs);
          setVoiceProgress(p);
          if (p >= 1) {
            clearInterval(interval);
            setPlayingVoiceKey(null);
            setVoiceProgress(0);
          }
        }, 50);
      }
    } catch {
      setPlayingVoiceKey(null);
      setVoiceFailedKey(msg.key);
    }
  };

  const handleCycleVoiceSpeed = () => {
    OrbiaHaptics.lightTick();
    const next = voiceSpeed === 1.0 ? 1.5 : voiceSpeed === 1.5 ? 2.0 : 1.0;
    setVoiceSpeed(next);
    if (audioPlayerRef.current) audioPlayerRef.current.playbackRate = next;
  };

  const handlePhotoFileChange = (e) => {
    const files = Array.from(e.target.files || []).slice(0, 4);
    if (files.length === 0) return;
    Promise.all(
      files.map(
        (f) =>
          new Promise((resolve) => {
            const r = new FileReader();
            r.onload = () => resolve(String(r.result || ''));
            r.readAsDataURL(f);
          })
      )
    ).then((urls) => {
      const joined = urls.filter(Boolean).join('||');
      if (joined) setPendingPhotoDataUrl(joined);
    });
    e.target.value = '';
  };

  const triggerSend = (effectId = null) => {
    const trimmed = inputText.trim();
    if (!trimmed && !pendingPhotoDataUrl) return;

    if (editingMessage) {
      if (trimmed) {
        OrbiaHaptics.lightTick();
        repository.editMessage(peerId, editingMessage.key, trimmed, editingMessage.text);
      }
      setEditingMessage(null);
      setInputText('');
      repository.saveDraft(peerId, '');
      return;
    }

    const finalText = effectId ? `[effect:${effectId}]${trimmed}` : trimmed;
    if (effectId === 'slam') OrbiaHaptics.heavySlamThud();
    else OrbiaHaptics.lightTick();
    OrbiaSounds.playSentSwoosh();

    repository.sendMessage(peerId, finalText, {
      photoDataUrl: pendingPhotoDataUrl,
      replyToMessage: replyTarget
    });

    setInputText('');
    repository.saveDraft(peerId, '');
    setPendingPhotoDataUrl(null);
    setReplyTarget(null);
    repository.setTypingStatus(peerId, false);

    if (
      effectId &&
      [
        'echo',
        'spotlight',
        'balloons',
        'confetti',
        'love',
        'lasers',
        'fireworks',
        'celebration'
      ].includes(effectId)
    ) {
      setActiveScreenEffect(effectId);
    }
  };

  const lastSeenTs = Number(state.presence?.[peerId]?.lastSeen || 0);
  const canShowLastSeen =
    !isGroup && state.privacySettings?.lastSeen !== 'only_me' && lastSeenTs > 0;
  const headerSubtitle = isPeerTyping
    ? 'typing…'
    : canShowLastSeen && !isOnline
    ? `Last seen ${formatLastSeenText(lastSeenTs)}`
    : '';

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        background: 'var(--bg)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column'
      }}
    >
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handlePhotoFileChange}
        style={{ display: 'none' }}
      />

      {/* Chat Wallpaper Layer */}
      <OrbiaChatWallpaper wallpaperId={wallpaperId} isDark={isDark} />

      {/* Scrollable Message Timeline */}
      <div
        ref={timelineRef}
        className="orbia-scroll"
        onScroll={(e) => {
          const el = e.currentTarget;
          const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
          setShowScrollBottomBtn(dist > 220);
        }}
        style={{
          position: 'relative',
          zIndex: 2,
          flex: 1,
          padding: '132px 12px 92px'
        }}
      >
        {/* Unknown Sender Screening Banner */}
        {isUnknownSender && !dismissedUnknownBanner && (
          <div
            className="stealth-glass-thin"
            style={{
              borderRadius: '16px',
              padding: '14px',
              marginBottom: '10px',
              textAlign: 'center'
            }}
          >
            <div className="orbia-footnote" style={{ color: 'var(--text-secondary)' }}>
              This sender is not in your contacts.
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '12px',
                marginTop: '10px'
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setDismissedUnknownBanner(true);
                  onOpenReport('user', peerId, peerId);
                }}
                className="orbia-footnote"
                style={{
                  background: 'var(--raised-surface)',
                  color: 'var(--accent)',
                  padding: '7px 16px',
                  borderRadius: '999px'
                }}
              >
                Report Junk
              </button>
              <button
                type="button"
                onClick={() => {
                  setDismissedUnknownBanner(true);
                  OrbiaHaptics.warningDestructive();
                  repository.toggleBlockUser(peerId);
                }}
                className="orbia-footnote"
                style={{
                  background: 'rgba(255, 69, 58, 0.16)',
                  color: 'var(--danger)',
                  padding: '7px 16px',
                  borderRadius: '999px'
                }}
              >
                Block Contact
              </button>
            </div>
          </div>
        )}

        {/* Pinned Message Banner */}
        {pinnedMessage && (
          <div
            className="stealth-glass-thin"
            style={{
              borderRadius: '12px',
              padding: '8px 12px',
              marginBottom: '8px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            <OrbiaIcon name="Pin" size={15} color="var(--accent)" />
            <span
              className="orbia-footnote"
              style={{
                flex: 1,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap'
              }}
            >
              {OrbiaPreviewFormatter.cleanPreviewText(pinnedMessage.text)}
            </span>
            <button
              type="button"
              onClick={() => repository.togglePinMessage(peerId, pinnedMessage.key, false)}
            >
              <OrbiaIcon name="Xmark" size={15} color="var(--text-secondary)" />
            </button>
          </div>
        )}

        {/* Message Rows */}
        {visibleMessages.map((msg, idx) => {
          const prev = visibleMessages[idx - 1];
          const next = visibleMessages[idx + 1];
          const ts = Number(msg.timestamp || msg.ts || 0);
          const prevTs = Number(prev?.timestamp || prev?.ts || 0);
          const nextTs = Number(next?.timestamp || next?.ts || 0);

          const msgSender = msg.uid || msg.sender || '';
          const prevSender = prev ? (prev.uid || prev.sender || '') : '';
          const nextSender = next ? (next.uid || next.sender || '') : '';

          const showTimeHeader = !prev || Math.abs(ts - prevTs) > 3600000;
          const sameSenderPrev = Boolean(prev && prevSender === msgSender && Math.abs(ts - prevTs) <= 3600000);
          const sameSenderNext = Boolean(next && nextSender === msgSender && Math.abs(nextTs - ts) <= 3600000);

          const isFirstInGroup = !sameSenderPrev;
          const isLastInGroup = !sameSenderNext;
          const isMine = msgSender === myUid;
          const isUnsending = unsendingKeys.has(msg.key);

          const senderName = repository.displayNameOf(msgSender);
          const senderPhoto = repository.visiblePhotoOf(msgSender);
          const { dayPart, timePart } = formatChatDayHeader(ts);

          return (
            <React.Fragment key={msg.key}>
              {showTimeHeader && timePart && (
                <div
                  style={{
                    width: '100%',
                    padding: '10px 0',
                    textAlign: 'center',
                    fontSize: '12px',
                    color: 'var(--text-secondary)'
                  }}
                >
                  <span style={{ fontWeight: 700 }}>{dayPart} </span>
                  <span>{timePart}</span>
                </div>
              )}

              {isUnsending ? (
                <UnsendPuffCollapseEffect
                  isMine={isMine}
                  onFinished={() => {
                    setUnsendingKeys((s) => {
                      const n = new Set(s);
                      n.delete(msg.key);
                      return n;
                    });
                    setUnsentNotices((prevN) => [...prevN, Date.now()]);
                    repository.unsendMessage(peerId, msg.key);
                  }}
                />
              ) : (
                <div id={`msg-row-${msg.key}`}>
                  <MessageRowItem
                    message={msg}
                    isMine={isMine}
                    isGroup={isGroup}
                    senderName={senderName}
                    senderPhoto={senderPhoto}
                    isFirstInGroup={isFirstInGroup}
                    isLastInGroup={isLastInGroup}
                    isMyLastMessage={msg.key === myLastMessageKey}
                    myUid={myUid}
                    peerReadTs={Number(state.readReceipts?.[cid]?.[peerId] || 0)}
                    isFlashed={flashedMsgKey === msg.key}
                    isMultiSelectMode={isMultiSelectMode}
                    isSelected={selectedMsgKeys.has(msg.key)}
                    isPlayingVoice={playingVoiceKey === msg.key}
                    voiceProgress={playingVoiceKey === msg.key ? voiceProgress : 0}
                    voiceSpeed={voiceSpeed}
                    voiceFailed={voiceFailedKey === msg.key}
                    onToggleSelect={() => {
                      OrbiaHaptics.lightTick();
                      setSelectedMsgKeys((prevSet) => {
                        const nextSet = new Set(prevSet);
                        if (nextSet.has(msg.key)) nextSet.delete(msg.key);
                        else nextSet.add(msg.key);
                        return nextSet;
                      });
                    }}
                    onSwipeReply={() => {
                      OrbiaHaptics.mediumPin();
                      setEditingMessage(null);
                      setReplyTarget(msg);
                    }}
                    onTapReplyQuote={(targetKey) => {
                      const el = document.getElementById(`msg-row-${targetKey}`);
                      if (el) {
                        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        setFlashedMsgKey(targetKey);
                        setTimeout(() => setFlashedMsgKey(null), 1200);
                      }
                    }}
                    onDoubleTapHeart={() => {
                      OrbiaHaptics.reactionSuccess();
                      OrbiaSounds.playReactionPop();
                      repository.toggleReaction(peerId, msg.key, '❤️');
                    }}
                    onLongPress={() => {
                      OrbiaHaptics.rigidLongPress();
                      setActiveMessageMenu(msg);
                    }}
                    onOpenPhoto={onOpenPhotoViewer}
                    onTogglePlayVoice={() => handleTogglePlayVoice(msg)}
                    onCycleVoiceSpeed={handleCycleVoiceSpeed}
                    onVotePoll={(optIdx) => repository.votePoll(peerId, msg.key, optIdx)}
                    onRedialCall={(isVid) =>
                      isVid ? onStartVideoCall() : onStartAudioCall()
                    }
                    onTapReactions={() => setReactorsSheetMsg(msg)}
                    onTapEditHistory={() => setEditHistoryMsg(msg)}
                  />
                </div>
              )}

              <div style={{ height: isLastInGroup ? '9px' : '2px' }} />
            </React.Fragment>
          );
        })}

        {/* Centered Unsent Notices */}
        {unsentNotices.map((ts, i) => (
          <div
            key={`unsent_${i}_${ts}`}
            className="orbia-caption"
            style={{
              width: '100%',
              padding: '6px 0',
              textAlign: 'center',
              color: 'var(--text-secondary)'
            }}
          >
            You unsent a message
          </div>
        ))}

        {isPeerTyping && <TypingIndicatorBubbleRow />}
      </div>

      {/* Scroll-to-Bottom Floating Button */}
      {showScrollBottomBtn && (
        <div style={{ position: 'absolute', right: '16px', bottom: '78px', zIndex: 15 }}>
          <OrbiaGlassCircleButton
            icon="ChevronDown"
            size={38}
            iconSize={18}
            tint="var(--text-primary)"
            contentDescription="Scroll to bottom"
            onClick={() => {
              if (timelineRef.current) {
                timelineRef.current.scrollTo({
                  top: timelineRef.current.scrollHeight,
                  behavior: 'smooth'
                });
              }
            }}
          />
        </div>
      )}

      {/* Top & Bottom Progressive Edge Blur Masks */}
      <div className="stealth-edge-blur-top" style={{ height: '122px', zIndex: 18 }} />
      <div className="stealth-edge-blur-bottom" style={{ height: '84px', zIndex: 18 }} />

      {/* Top Floating 3-Part iOS 26/27 Header (HeaderBackGlassPill, 50dp Avatar + Liquid Glass Name Capsule, HeaderVideoCallGlassButton) */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          padding: '8px 14px',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          pointerEvents: 'none',
          zIndex: 25
        }}
      >
        {/* Top-Left Back Pill */}
        <button
          type="button"
          onClick={() => {
            OrbiaHaptics.lightTick();
            onBack();
          }}
          className="stealth-glass-thin"
          style={{
            marginTop: '6px',
            height: '42px',
            minWidth: '42px',
            borderRadius: '999px',
            padding: '0 10px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '3px',
            pointerEvents: 'auto'
          }}
        >
          <OrbiaIcon name="ChevronLeft" size={21} color="var(--text-primary)" />
          {otherUnreadCount > 0 && (
            <span
              className="orbia-caption-semibold"
              style={{
                background: isDark ? '#FFFFFF' : 'var(--accent)',
                color: isDark ? '#000000' : '#FFFFFF',
                fontWeight: 700,
                padding: '1.5px 7px',
                borderRadius: '999px'
              }}
            >
              {otherUnreadCount > 99 ? '99+' : otherUnreadCount}
            </span>
          )}
        </button>

        {/* Top-Center 50px Avatar + Overlapping Liquid Glass Name Capsule */}
        <div
          onClick={() => {
            OrbiaHaptics.lightTick();
            onOpenDetails();
          }}
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            cursor: 'pointer',
            pointerEvents: 'auto'
          }}
        >
          <div
            style={{
              width: '54px',
              height: '54px',
              borderRadius: '50%',
              border: '1px solid var(--separator)',
              overflow: 'hidden'
            }}
          >
            <OrbiaAvatar
              name={title}
              photoDataUrl={avatarDataUrl}
              size={54}
              isOnline={false}
              isGroup={isGroup}
            />
          </div>

          <div
            className="stealth-glass-thin"
            style={{
              marginTop: '-6px',
              maxWidth: '232px',
              borderRadius: '999px',
              padding: '5.5px 16px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '5px'
            }}
          >
            <span
              style={{
                fontSize: '15px',
                fontWeight: 800,
                color: 'var(--text-primary)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap'
              }}
            >
              {title}
            </span>
            {isVerified && <OrbiaVerifiedBadge size={14} />}
            <OrbiaIcon name="ChevronRight" size={12} color="var(--text-secondary)" />
          </div>
        </div>

        {/* Top-Right Video Call Liquid Glass Circle */}
        {!isGroup ? (
          <button
            type="button"
            onClick={() => {
              OrbiaHaptics.lightTick();
              setShowCallChooserSheet(true);
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              OrbiaHaptics.rigidLongPress();
              onStartVideoCall();
            }}
            title="Audio or Video Call"
            className="stealth-glass-thin"
            style={{
              marginTop: '6px',
              width: '42px',
              height: '42px',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'auto'
            }}
          >
            <OrbiaIcon name="Video" size={21} color="var(--text-primary)" />
          </button>
        ) : (
          <div style={{ width: '42px' }} />
        )}
      </div>

      {/* Bottom Floating Liquid Glass Composer */}
      <div
        style={{
          position: 'relative',
          zIndex: 25,
          paddingBottom: '4px'
        }}
      >
        {/* Group @Mention Autocomplete Strip */}
        {mentionCandidates.length > 0 && (
          <div
            className="orbia-row-scroll"
            style={{
              padding: '6px 14px',
              gap: '8px'
            }}
          >
            {mentionCandidates.map((u) => {
              const dname = repository.displayNameOf(u);
              const uname =
                state.users?.[u]?.username || dname.toLowerCase().replace(/\s+/g, '');
              return (
                <button
                  key={u}
                  type="button"
                  onClick={() => {
                    const prefix = inputText.slice(0, inputText.lastIndexOf('@'));
                    const nextVal = `${prefix}@${uname} `;
                    setInputText(nextVal);
                    repository.saveDraft(peerId, nextVal);
                  }}
                  style={{
                    background: 'var(--grouped-surface)',
                    border: '0.5px solid var(--separator)',
                    borderRadius: '999px',
                    padding: '5px 10px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    flexShrink: 0
                  }}
                >
                  <OrbiaAvatar name={dname} photoDataUrl={state.photos?.[u]} size={22} />
                  <span className="orbia-caption-semibold">{dname}</span>
                  <span className="orbia-caption" style={{ color: 'var(--accent)' }}>
                    @{uname}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Reply / Edit Context Banner */}
        {(replyTarget || editingMessage) && (
          <div style={{ padding: '4px 16px' }}>
            <div
              className="stealth-glass-thin"
              style={{
                borderRadius: '16px',
                padding: '8px 12px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px'
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="orbia-caption-semibold" style={{ color: 'var(--accent)' }}>
                  {editingMessage
                    ? 'Editing'
                    : repository.displayNameOf(replyTarget.uid || replyTarget.sender)}
                </div>
                <div
                  className="orbia-footnote"
                  style={{
                    color: 'var(--text-secondary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {editingMessage
                    ? 'Modify message below'
                    : OrbiaPreviewFormatter.cleanPreviewText(replyTarget?.text || 'Photo')}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setReplyTarget(null);
                  if (editingMessage) {
                    setEditingMessage(null);
                    setInputText('');
                  }
                }}
              >
                <OrbiaIcon name="Xmark" size={18} color="var(--text-secondary)" />
              </button>
            </div>
          </div>
        )}

        {/* Pending Photo Attachment Preview */}
        {pendingPhotoDataUrl && (
          <div
            style={{
              padding: '6px 16px',
              display: 'flex',
              alignItems: 'center',
              gap: '10px'
            }}
          >
            <img
              src={pendingPhotoDataUrl.split('||')[0]}
              alt="Pending"
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '16px',
                objectFit: 'cover'
              }}
            />
            <span className="orbia-footnote" style={{ flex: 1, color: 'var(--text-secondary)' }}>
              Photo ready to send
            </span>
            <button type="button" onClick={() => setPendingPhotoDataUrl(null)}>
              <OrbiaIcon name="Xmark" size={20} color="var(--danger)" />
            </button>
          </div>
        )}

        {/* Bottom Action Row */}
        {isMultiSelectMode ? (
          <MessageMultiSelectBottomBar
            selectedCount={selectedMsgKeys.size}
            onForwardSelected={() => {
              const msgs = visibleMessages.filter((m) => selectedMsgKeys.has(m.key));
              setIsMultiSelectMode(false);
              setSelectedMsgKeys(new Set());
              setForwardMessagesList(msgs);
            }}
            onDeleteSelected={() => {
              if (selectedMsgKeys.size === 0) return;
              OrbiaHaptics.warningDestructive();
              setShowMultiSelectDeleteConfirm(true);
            }}
            onCancel={() => {
              setIsMultiSelectMode(false);
              setSelectedMsgKeys(new Set());
            }}
          />
        ) : isPeerBlocked ? (
          <div
            style={{
              padding: '12px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
          >
            <span className="orbia-subhead" style={{ color: 'var(--text-secondary)' }}>
              You blocked {title}
            </span>
            <button
              type="button"
              onClick={() => repository.toggleBlockUser(peerId)}
              className="orbia-caption-semibold"
              style={{
                background: 'var(--accent)',
                color: '#FFFFFF',
                padding: '6px 14px',
                borderRadius: '999px'
              }}
            >
              Unblock
            </button>
          </div>
        ) : !isGroup && !state.contacts?.[peerId] ? (
          <div style={{ padding: '10px 16px' }}>
            <div
              className="stealth-glass-thin"
              style={{
                borderRadius: '999px',
                padding: '10px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px'
              }}
            >
              <span
                className="orbia-footnote"
                style={{
                  color: 'var(--text-secondary)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  flex: 1
                }}
              >
                Add {title} as a contact to message
              </span>
              {state.incomingRequests?.[peerId] ? (
                <button
                  type="button"
                  onClick={() => repository.acceptFollowRequest(peerId)}
                  className="orbia-caption-semibold"
                  style={{
                    background: 'var(--accent)',
                    color: '#FFFFFF',
                    padding: '6px 14px',
                    borderRadius: '999px',
                    flexShrink: 0
                  }}
                >
                  Accept
                </button>
              ) : state.sentRequests?.[peerId] ? (
                <span className="orbia-caption-semibold" style={{ color: 'var(--text-secondary)' }}>
                  Requested
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => repository.sendFollowRequest(peerId)}
                  className="orbia-caption-semibold"
                  style={{
                    background: 'var(--accent)',
                    color: '#FFFFFF',
                    padding: '6px 14px',
                    borderRadius: '999px',
                    flexShrink: 0
                  }}
                >
                  Add Contact
                </button>
              )}
            </div>
          </div>
        ) : isRecordingVoice ? (
          <VoiceNoteRecordingBar
            elapsedMs={recordingElapsedMs}
            liveBars={recordingLiveBars}
            onCancel={cancelVoiceRecording}
            onSend={finishAndSendVoiceRecording}
          />
        ) : (
          <div
            style={{
              padding: '8px 12px',
              display: 'flex',
              alignItems: 'flex-end',
              gap: '10px'
            }}
          >
            {/* Left 40px Liquid Glass + Button (rotates 45deg when popover is open) */}
            <button
              type="button"
              onClick={() => {
                OrbiaHaptics.lightTick();
                setShowPlusDrawer((v) => !v);
              }}
              className="stealth-glass-thin"
              title="Open Apps Popover"
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <div
                style={{
                  transform: showPlusDrawer ? 'rotate(45deg)' : 'rotate(0deg)',
                  transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
                  display: 'flex'
                }}
              >
                <OrbiaIcon name="Plus" size={20} color="var(--text-primary)" />
              </div>
            </button>

            {/* Right Liquid Glass Composer Pill */}
            <div
              className="stealth-glass-thin"
              style={{
                flex: 1,
                minHeight: '40px',
                borderRadius: '22px',
                padding: '5px 6px 5px 16px',
                display: 'flex',
                alignItems: 'flex-end',
                gap: '6px'
              }}
            >
              <textarea
                rows={1}
                value={inputText}
                onChange={(e) => {
                  const val = e.target.value;
                  setInputText(val);
                  repository.saveDraft(peerId, val);
                  repository.setTypingStatus(peerId, val.trim().length > 0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    triggerSend(null);
                  }
                }}
                placeholder="Message"
                className="orbia-body"
                style={{
                  flex: 1,
                  maxHeight: '110px',
                  resize: 'none',
                  padding: '4px 0'
                }}
              />

              {inputText.trim().length > 0 || pendingPhotoDataUrl || editingMessage ? (
                <button
                  type="button"
                  onClick={() => triggerSend(null)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    OrbiaHaptics.rigidLongPress();
                    setShowSendEffectsSheet(true);
                  }}
                  title="Send (Hold/Right-click for Effects)"
                  style={{
                    width: '30px',
                    height: '30px',
                    borderRadius: '50%',
                    background: 'var(--accent)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    color: '#FFFFFF',
                    fontWeight: 700
                  }}
                >
                  {editingMessage ? (
                    '✓'
                  ) : (
                    <OrbiaIcon name="ArrowUpSend" size={16} color="#FFFFFF" />
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startVoiceRecording}
                  title="Record Voice Note"
                  style={{
                    width: '30px',
                    height: '30px',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  <OrbiaIcon name="AudioWaveform" size={20} color="var(--text-secondary)" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Message Long-Press Actions Overlay */}
      {activeMessageMenu && (
        <MessageActionsOverlay
          message={activeMessageMenu}
          displayCleanText={OrbiaPreviewFormatter.cleanPreviewText(activeMessageMenu.text)}
          isMine={(activeMessageMenu.uid || activeMessageMenu.sender) === myUid}
          isPinned={Boolean(activeMessageMenu.pinned)}
          myCurrentReaction={activeMessageMenu.reactions?.[myUid] || null}
          canEdit={
            (activeMessageMenu.uid || activeMessageMenu.sender) === myUid &&
            repository.nowServerMs() -
              Number(activeMessageMenu.timestamp || activeMessageMenu.ts || 0) <=
              OrbiaConstants.EDIT_WINDOW_MS
          }
          canUndoSend={
            (activeMessageMenu.uid || activeMessageMenu.sender) === myUid &&
            repository.nowServerMs() -
              Number(activeMessageMenu.timestamp || activeMessageMenu.ts || 0) <=
              OrbiaConstants.UNSEND_WINDOW_MS
          }
          onSelectReaction={(emoji) => {
            OrbiaSounds.playReactionPop();
            repository.toggleReaction(peerId, activeMessageMenu.key, emoji);
          }}
          onReply={() => {
            setEditingMessage(null);
            setReplyTarget(activeMessageMenu);
          }}
          onCopy={() => {
            const txt = OrbiaPreviewFormatter.stripEffectTag(activeMessageMenu.text || '');
            navigator.clipboard?.writeText(txt).catch(() => {});
          }}
          onEdit={() => {
            setReplyTarget(null);
            setEditingMessage(activeMessageMenu);
            setInputText(OrbiaPreviewFormatter.stripEffectTag(activeMessageMenu.text || ''));
          }}
          onUndoSend={() => {
            setPendingSingleDeleteMsg(activeMessageMenu);
          }}
          onTogglePin={() => {
            repository.togglePinMessage(
              peerId,
              activeMessageMenu.key,
              !activeMessageMenu.pinned
            );
          }}
          onSavePhoto={
            activeMessageMenu.th
              ? () => {
                  const firstUrl = activeMessageMenu.th.split('||')[0];
                  onOpenPhotoViewer(firstUrl);
                }
              : null
          }
          onReport={
            (activeMessageMenu.uid || activeMessageMenu.sender) !== myUid
              ? () => onOpenReport('message', activeMessageMenu.key, activeMessageMenu.uid || activeMessageMenu.sender)
              : null
          }
          onSelectMore={() => {
            setIsMultiSelectMode(true);
            setSelectedMsgKeys(new Set([activeMessageMenu.key]));
          }}
          onDismiss={() => setActiveMessageMenu(null)}
        />
      )}

      {/* Mandatory Single Message Delete / Undo Send Confirmation Sheet */}
      {pendingSingleDeleteMsg && (
        <OrbiaActionSheet
          title="Delete Message?"
          message="This message will be permanently deleted."
          actions={[
            {
              label: 'Delete Message',
              isDestructive: true,
              onClick: () => {
                const key = pendingSingleDeleteMsg.key;
                setPendingSingleDeleteMsg(null);
                setUnsendingKeys((s) => new Set(s).add(key));
              }
            }
          ]}
          onDismiss={() => setPendingSingleDeleteMsg(null)}
        />
      )}

      {/* Mandatory Multi-Select Delete Confirmation Sheet */}
      {showMultiSelectDeleteConfirm && (
        <OrbiaActionSheet
          title={`Delete ${selectedMsgKeys.size} ${
            selectedMsgKeys.size === 1 ? 'Message' : 'Messages'
          }?`}
          message="Selected messages will be removed from this conversation."
          actions={[
            {
              label: `Delete ${selectedMsgKeys.size} ${
                selectedMsgKeys.size === 1 ? 'Message' : 'Messages'
              }`,
              isDestructive: true,
              onClick: () => {
                const keys = Array.from(selectedMsgKeys);
                setShowMultiSelectDeleteConfirm(false);
                setIsMultiSelectMode(false);
                setSelectedMsgKeys(new Set());
                keys.forEach((k) => repository.deleteMessageForMe(peerId, k));
              }
            }
          ]}
          onDismiss={() => setShowMultiSelectDeleteConfirm(false)}
        />
      )}

      {/* Tapback Reactors Sheet */}
      {reactorsSheetMsg && (
        <TapbackReactorsSheet
          message={reactorsSheetMsg}
          myUid={myUid}
          repository={repository}
          state={state}
          onToggleOwnReaction={(emoji) => {
            repository.toggleReaction(peerId, reactorsSheetMsg.key, emoji);
            setReactorsSheetMsg(null);
          }}
          onDismiss={() => setReactorsSheetMsg(null)}
        />
      )}

      {/* Edit History Sheet */}
      {editHistoryMsg && (
        <MessageEditHistorySheet
          message={editHistoryMsg}
          cleanCurrentText={OrbiaPreviewFormatter.stripEffectTag(editHistoryMsg.text || '')}
          isMine={(editHistoryMsg.uid || editHistoryMsg.sender) === myUid}
          onDismiss={() => setEditHistoryMsg(null)}
        />
      )}

      {/* Forward Messages Sheet */}
      {forwardMessagesList && (
        <ForwardMessagesSheet
          messagesToForward={forwardMessagesList}
          repository={repository}
          state={state}
          onForwardToPeers={(targetPeers) => {
            targetPeers.forEach((tPeer) => {
              forwardMessagesList.forEach((m) => {
                repository.sendMessage(tPeer, m.text || '', {
                  photoDataUrl: m.th || null
                });
              });
            });
            setForwardMessagesList(null);
            if (targetPeers.length === 1 && onSwitchConversation) {
              onSwitchConversation(targetPeers[0]);
            }
          }}
          onDismiss={() => setForwardMessagesList(null)}
        />
      )}

      {/* Apple Messages + Vertical Glass Popover (anchored bottom-left) */}
      {showPlusDrawer && (
        <PlusAppsDrawerBottomSheet
          onDismiss={() => setShowPlusDrawer(false)}
          onPickPhotos={() => {
            setShowPlusDrawer(false);
            photoInputRef.current?.click();
          }}
          onRecordVoiceNote={() => {
            setShowPlusDrawer(false);
            startVoiceRecording();
          }}
          onCreatePoll={() => {
            setShowPlusDrawer(false);
            setShowPollCreator(true);
          }}
        />
      )}

      {/* Call Type Chooser */}
      {showCallChooserSheet && (
        <CallTypeChooserBottomSheet
          peerName={title}
          onDismiss={() => setShowCallChooserSheet(false)}
          onAudioCall={() => {
            setShowCallChooserSheet(false);
            onStartAudioCall();
          }}
          onVideoCall={() => {
            setShowCallChooserSheet(false);
            onStartVideoCall();
          }}
        />
      )}

      {/* Send with Effects Sheet */}
      {showSendEffectsSheet && (
        <SendWithEffectsBottomSheet
          previewText={inputText || 'Photo'}
          onDismiss={() => setShowSendEffectsSheet(false)}
          onSendWithEffect={(effId) => {
            setShowSendEffectsSheet(false);
            if (!inputText.trim() && !pendingPhotoDataUrl) {
              repository.sendMessage(peerId, `[effect:${effId}]Hello!`);
              if (
                [
                  'echo',
                  'spotlight',
                  'balloons',
                  'confetti',
                  'love',
                  'lasers',
                  'fireworks',
                  'celebration'
                ].includes(effId)
              ) {
                setActiveScreenEffect(effId);
              }
            } else {
              triggerSend(effId);
            }
          }}
        />
      )}

      {/* Poll Creator Modal */}
      {showPollCreator && (
        <PollCreatorDialog
          onDismiss={() => setShowPollCreator(false)}
          onCreatePoll={(q, o1, o2) => {
            setShowPollCreator(false);
            OrbiaSounds.playSentSwoosh();
            repository.sendPollMessage(peerId, q, [o1, o2]);
          }}
        />
      )}

      {/* Full-Screen Effects Canvas */}
      {activeScreenEffect && (
        <ScreenEffectsCanvasOverlay
          effect={activeScreenEffect}
          echoText={visibleMessages[visibleMessages.length - 1]?.text || 'Stealth'}
          onFinished={() => setActiveScreenEffect(null)}
        />
      )}
    </div>
  );
}

function MessageRowItem({
  message,
  isMine,
  isGroup,
  senderName,
  senderPhoto,
  isFirstInGroup,
  isLastInGroup,
  isMyLastMessage,
  myUid,
  peerReadTs,
  isFlashed,
  isMultiSelectMode,
  isSelected,
  isPlayingVoice,
  voiceProgress,
  voiceSpeed,
  voiceFailed,
  onToggleSelect,
  onSwipeReply,
  onTapReplyQuote,
  onDoubleTapHeart,
  onLongPress,
  onOpenPhoto,
  onTogglePlayVoice,
  onCycleVoiceSpeed,
  onVotePoll,
  onRedialCall,
  onTapReactions,
  onTapEditHistory
}) {
  const [swipeX, setSwipeX] = useState(0);
  const [invisibleRevealed, setInvisibleRevealed] = useState(false);
  const [photoSaved, setPhotoSaved] = useState(false);
  const touchRef = useRef({ x: 0, y: 0, timer: null });

  const extracted = OrbiaPreviewFormatter.extractEffect(message.text || '');
  const effectId = extracted ? extracted.effectId : null;
  const cleanText = extracted ? extracted.body : message.text || '';

  const callPayload = OrbiaPreviewFormatter.parseCallPayload(cleanText);
  const isVoiceNote = cleanText.startsWith(OrbiaConstants.AUDIO_MSG_PREFIX);
  const isPoll = cleanText.startsWith(OrbiaConstants.POLL_MSG_PREFIX);

  const photos = useMemo(
    () =>
      (message.th || '')
        .split('||')
        .map((s) => s.trim())
        .filter(Boolean),
    [message.th]
  );

  if (callPayload) {
    const isVid = callPayload.type === 'video';
    const isMissed = callPayload.state === 'missed' || callPayload.state === 'declined';
    return (
      <div style={{ width: '100%', padding: '8px 0', display: 'flex', justifyContent: 'center' }}>
        <button
          type="button"
          onClick={() => onRedialCall(isVid)}
          className="stealth-glass-thin"
          style={{
            borderRadius: '999px',
            padding: '7px 14px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          <OrbiaIcon
            name={isVid ? 'Video' : 'Phone'}
            size={15}
            color={isMissed ? 'var(--danger)' : 'var(--text-secondary)'}
          />
          <span
            className="orbia-footnote"
            style={{ color: isMissed ? 'var(--danger)' : 'var(--text-secondary)' }}
          >
            {isVid ? 'Video call' : 'Audio call'}
            {isMissed
              ? ' · Missed'
              : callPayload.dur > 0
              ? ` (${formatCallDurationClock(callPayload.dur)})`
              : ''}
          </span>
        </button>
      </div>
    );
  }

  // Exact IosBubbleShape radii from ConversationScreen.kt (rOuter=20, rStack=6, rTail=4)
  const tl = !isMine && !isFirstInGroup ? 6 : 20;
  const tr = isMine && !isFirstInGroup ? 6 : 20;
  const br = isMine && isLastInGroup ? 4 : isMine ? 6 : 20;
  const bl = !isMine && isLastInGroup ? 4 : !isMine ? 6 : 20;
  const bubbleRadius = `${tl}px ${tr}px ${br}px ${bl}px`;

  const hasReactions = message.reactions && Object.keys(message.reactions).length > 0;
  const msgTs = Number(message.timestamp || message.ts || 0);
  const isReadByPeer = Boolean(message.read) || (peerReadTs > 0 && peerReadTs >= msgTs);

  const effectScale =
    effectId === 'loud' ? 1.12 : effectId === 'gentle' ? 0.92 : isFlashed ? 1.05 : 1.0;

  const handleDownloadPhoto = (e, url) => {
    e.stopPropagation();
    OrbiaHaptics.reactionSuccess();
    setPhotoSaved(true);
    try {
      const a = document.createElement('a');
      a.href = url;
      a.download = `Stealth_${Date.now()}.jpg`;
      a.click();
    } catch {}
  };

  return (
    <div
      onClick={() => {
        if (isMultiSelectMode) onToggleSelect();
      }}
      onTouchStart={(e) => {
        const t = e.touches[0];
        touchRef.current.x = t.clientX;
        touchRef.current.y = t.clientY;
        clearTimeout(touchRef.current.timer);
        touchRef.current.timer = setTimeout(() => onLongPress(), 500);
      }}
      onTouchMove={(e) => {
        const t = e.touches[0];
        const dx = t.clientX - touchRef.current.x;
        const dy = t.clientY - touchRef.current.y;
        if (Math.abs(dx) > 10 || Math.abs(dy) > 10) clearTimeout(touchRef.current.timer);
        if (dx > 12 && Math.abs(dx) > Math.abs(dy)) setSwipeX(Math.min(72, dx));
      }}
      onTouchEnd={() => {
        clearTimeout(touchRef.current.timer);
        if (swipeX >= 56) onSwipeReply();
        setSwipeX(0);
      }}
      style={{
        position: 'relative',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: isMine ? 'flex-end' : 'flex-start',
        transform: `translateX(${swipeX * 0.45}px)`,
        transition: swipeX === 0 ? 'transform 180ms ease' : 'none',
        paddingTop: hasReactions ? '14px' : 0
      }}
    >
      {swipeX > 12 && (
        <div
          style={{
            position: 'absolute',
            left: '2px',
            top: '50%',
            transform: 'translateY(-50%)',
            width: '28px',
            height: '28px',
            borderRadius: '50%',
            background: 'var(--grouped-surface)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none'
          }}
        >
          <OrbiaIcon name="ChevronRight" size={16} color="var(--accent)" />
        </div>
      )}

      {isGroup && !isMine && isFirstInGroup && (
        <div
          className="orbia-caption"
          style={{ color: 'var(--text-secondary)', paddingLeft: '36px', paddingBottom: '2px' }}
        >
          {senderName}
        </div>
      )}

      {/* Inline Reply Quote Row with Curved Connector Bracket */}
      {message.replyText && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            if (message.replyTo) onTapReplyQuote?.(message.replyTo);
          }}
          style={{
            width: '100%',
            display: 'flex',
            flexDirection: 'row',
            justifyContent: isMine ? 'flex-end' : 'flex-start',
            alignItems: 'flex-end',
            paddingBottom: '3px',
            paddingLeft: !isMine && isGroup ? '36px' : '4px',
            paddingRight: '4px',
            cursor: 'pointer'
          }}
        >
          {!isMine && (
            <div
              style={{
                width: '16px',
                height: '18px',
                marginRight: '6px',
                marginBottom: '2px',
                borderLeft: '1.5px solid rgba(142,142,147,0.35)',
                borderBottom: '1.5px solid rgba(142,142,147,0.35)',
                borderBottomLeftRadius: '10px',
                flexShrink: 0
              }}
            />
          )}
          <div
            className="stealth-glass-thin"
            style={{
              maxWidth: 'min(76%, 360px)',
              width: 'fit-content',
              borderRadius: '16px',
              padding: '5px 10px',
              overflow: 'hidden'
            }}
          >
            <span
              className="orbia-footnote"
              style={{
                color: 'var(--text-secondary)',
                display: 'block',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap'
              }}
            >
              {OrbiaPreviewFormatter.cleanPreviewText(message.replyText)}
            </span>
          </div>
          {isMine && (
            <div
              style={{
                width: '16px',
                height: '18px',
                marginLeft: '6px',
                marginBottom: '2px',
                borderRight: '1.5px solid rgba(142,142,147,0.35)',
                borderBottom: '1.5px solid rgba(142,142,147,0.35)',
                borderBottomRightRadius: '10px',
                flexShrink: 0
              }}
            />
          )}
        </div>
      )}

      <div
        style={{
          width: '100%',
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'flex-end',
          justifyContent: isMine ? 'flex-end' : 'flex-start',
          gap: '8px'
        }}
      >
        {isMultiSelectMode && (
          <div style={{ paddingRight: '6px', alignSelf: 'center', flexShrink: 0 }}>
            <IosMessageSelectionCheckbox selected={isSelected} onClick={onToggleSelect} />
          </div>
        )}

        {isGroup && !isMine && (
          <div style={{ width: '28px', flexShrink: 0 }}>
            {isLastInGroup && (
              <OrbiaAvatar name={senderName} photoDataUrl={senderPhoto} size={28} />
            )}
          </div>
        )}

        <div
          className="orbia-bubble-wrap"
          style={{
            position: 'relative',
            maxWidth: 'min(75%, 420px)',
            width: 'fit-content',
            display: 'flex',
            flexDirection: 'column',
            alignItems: isMine ? 'flex-end' : 'flex-start',
            transform: `scale(${effectScale})`,
            transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
            transformOrigin: isMine ? 'right bottom' : 'left bottom'
          }}
        >
          {/* Photo Attachment Block + PhotoSaveCircleButton */}
          {photos.length > 0 && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                marginBottom: cleanText ? '4px' : 0
              }}
            >
              {isMine && (
                <button
                  type="button"
                  onClick={(e) => handleDownloadPhoto(e, photos[0])}
                  title="Save Photo"
                  style={{
                    width: '30px',
                    height: '30px',
                    borderRadius: '50%',
                    background: 'var(--raised-surface)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  <OrbiaIcon
                    name={photoSaved ? 'Checkmark' : 'DownloadTray'}
                    size={16}
                    color="var(--accent)"
                  />
                </button>
              )}

              {photos.length === 1 ? (
                <img
                  src={photos[0]}
                  alt="Attachment"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenPhoto(photos[0]);
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    onDoubleTapHeart();
                  }}
                  style={{
                    minWidth: '180px',
                    maxWidth: '248px',
                    minHeight: '150px',
                    maxHeight: '228px',
                    borderRadius: !cleanText && isLastInGroup ? bubbleRadius : '22px',
                    border: '0.5px solid var(--separator)',
                    objectFit: 'cover',
                    cursor: 'pointer',
                    display: 'block'
                  }}
                />
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 118px)', gap: '4px' }}>
                  {photos.slice(0, 4).map((u, i) => (
                    <img
                      key={i}
                      src={u}
                      alt="Attachment"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenPhoto(u);
                      }}
                      style={{
                        width: '118px',
                        height: '118px',
                        borderRadius: '16px',
                        objectFit: 'cover',
                        cursor: 'pointer'
                      }}
                    />
                  ))}
                </div>
              )}

              {!isMine && (
                <button
                  type="button"
                  onClick={(e) => handleDownloadPhoto(e, photos[0])}
                  title="Save Photo"
                  style={{
                    width: '30px',
                    height: '30px',
                    borderRadius: '50%',
                    background: 'var(--raised-surface)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  <OrbiaIcon
                    name={photoSaved ? 'Checkmark' : 'DownloadTray'}
                    size={16}
                    color="var(--accent)"
                  />
                </button>
              )}
            </div>
          )}

          {/* Pure Emoji Standalone 46px or Text / Voice Note / Poll Bubble */}
          {(isVoiceNote || isPoll || cleanText) && (() => {
            const trimmedClean = (cleanText || '').trim();
            const isPureEmoji =
              !effectId &&
              photos.length === 0 &&
              !message.replyText &&
              !isVoiceNote &&
              !isPoll &&
              trimmedClean.length > 0 &&
              trimmedClean.length <= 14 &&
              /^[\p{Extended_Pictographic}\u200D\uFE0F\uFE0E\s]+$/u.test(trimmedClean);
            if (isPureEmoji) {
              return (
                <div
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    onDoubleTapHeart();
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onLongPress();
                  }}
                  onClick={(e) => {
                    if (isMultiSelectMode) return;
                    e.stopPropagation();
                    onLongPress();
                  }}
                  style={{
                    fontSize: '46px',
                    lineHeight: '52px',
                    padding: '2px 4px',
                    cursor: 'pointer'
                  }}
                >
                  {trimmedClean}
                </div>
              );
            }
            return (
            <div
              onDoubleClick={(e) => {
                e.stopPropagation();
                onDoubleTapHeart();
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onLongPress();
              }}
              onClick={(e) => {
                if (isMultiSelectMode) return;
                if (effectId === 'invisible') {
                  e.stopPropagation();
                  setInvisibleRevealed((v) => !v);
                  return;
                }
                if (!isVoiceNote && !isPoll) {
                  e.stopPropagation();
                  onLongPress();
                }
              }}
              className="orbia-chat-bubble"
              style={{
                position: 'relative',
                display: 'inline-block',
                width: 'fit-content',
                maxWidth: '100%',
                minWidth: '38px',
                background: isMine
                  ? 'linear-gradient(180deg, var(--my-bubble-top) 0%, var(--my-bubble-bottom) 100%)'
                  : 'rgba(58, 58, 68, 0.56)',
                border: isMine ? 'none' : '0.6px solid rgba(255, 255, 255, 0.22)',
                backdropFilter: isMine ? undefined : 'blur(18px)',
                WebkitBackdropFilter: isMine ? undefined : 'blur(18px)',
                color: isMine ? 'var(--my-bubble-text)' : 'var(--received-bubble-text)',
                borderRadius: bubbleRadius,
                paddingTop: '8px',
                paddingBottom: '8px',
                paddingLeft: !isMine && isLastInGroup ? '19px' : '13px',
                paddingRight: isMine && isLastInGroup ? '19px' : '13px',
                cursor: 'pointer',
                writingMode: 'horizontal-tb'
              }}
            >
              {isVoiceNote ? (
                <VoiceNoteWaveformBubbleContent
                  rawText={cleanText}
                  isMine={isMine}
                  isPlaying={isPlayingVoice}
                  progress={voiceProgress}
                  speed={voiceSpeed}
                  hasFailed={voiceFailed}
                  onTogglePlay={onTogglePlayVoice}
                  onCycleSpeed={onCycleVoiceSpeed}
                />
              ) : isPoll ? (
                <PollBubbleContent
                  rawText={cleanText}
                  votes={message.pollVotes || {}}
                  myUid={myUid}
                  isMine={isMine}
                  onVote={onVotePoll}
                />
              ) : (
                <RichMessageTextContent
                  text={cleanText}
                  effectId={effectId}
                  invisibleRevealed={invisibleRevealed}
                  isMine={isMine}
                />
              )}
            </div>
            );
          })()}

          {/* iOS 27 Thought-Bubble Tapback Badge */}
          {hasReactions && (
            <TapbackCornerBadge
              reactions={message.reactions}
              myUid={myUid}
              isMine={isMine}
              onClick={onTapReactions}
              style={{
                position: 'absolute',
                top: '-14px',
                left: isMine ? '-6px' : undefined,
                right: isMine ? undefined : '-6px'
              }}
            />
          )}
        </div>
      </div>

      {/* Footer Meta: Sent with Effect / Edited / Read or Delivered */}
      {(effectId || message.edited || (isMine && isMyLastMessage)) && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            paddingTop: '2px',
            paddingLeft: '4px',
            paddingRight: '4px',
            fontSize: '12px',
            color: 'var(--text-secondary)'
          }}
        >
          {effectId && (
            <span>
              Sent with {effectId.charAt(0).toUpperCase() + effectId.slice(1)} Effect
            </span>
          )}
          {message.edited && (
            <button
              type="button"
              onClick={onTapEditHistory}
              className="orbia-caption-semibold"
              style={{ color: 'var(--accent)' }}
            >
              {Array.isArray(message.edits) && message.edits.length > 0
                ? `Edited (${message.edits.length})`
                : message.editHistory && Object.keys(message.editHistory).length > 0
                ? `Edited (${Object.keys(message.editHistory).length})`
                : 'Edited'}
            </button>
          )}
          {isMine && isMyLastMessage && (
            <span className="orbia-caption-semibold" style={{ color: 'var(--text-secondary)' }}>
              {isReadByPeer ? `Read ${formatClockTimestamp(msgTs)}` : 'Delivered'}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function RichMessageTextContent({ text, effectId, invisibleRevealed, isMine }) {
  const firstUrl = useMemo(() => extractFirstUrlFromText(text), [text]);
  const displayStr =
    effectId === 'invisible' && !invisibleRevealed
      ? '░░░░░░░░░░░░░░ (Tap to reveal)'
      : text;

  const tokens = useMemo(() => displayStr.split(/(\s+)/), [displayStr]);

  return (
    <div style={{ width: 'fit-content', maxWidth: '100%' }}>
      <div
        className="orbia-body orbia-bubble-text"
        style={{
          whiteSpace: 'pre-wrap',
          overflowWrap: 'break-word',
          wordBreak: 'normal',
          writingMode: 'horizontal-tb',
          textAlign: 'left'
        }}
      >
        {tokens.map((tok, i) => {
          if (/^https?:\/\/\S+/i.test(tok)) {
            return (
              <a
                key={i}
                href={tok}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                style={{ color: 'inherit', textDecoration: 'underline', fontWeight: 500 }}
              >
                {tok}
              </a>
            );
          }
          if (/^@[a-zA-Z0-9_.]+/.test(tok)) {
            return (
              <span
                key={i}
                style={{
                  fontWeight: 700,
                  color: isMine ? '#FFFFFF' : 'var(--accent)'
                }}
              >
                {tok}
              </span>
            );
          }
          return <React.Fragment key={i}>{tok}</React.Fragment>;
        })}
      </div>

      {firstUrl && !(effectId === 'invisible' && !invisibleRevealed) && (
        <a
          href={firstUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          style={{
            marginTop: '6px',
            padding: '10px',
            borderRadius: '12px',
            background: isMine ? 'rgba(0,0,0,0.18)' : 'var(--grouped-surface)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            textDecoration: 'none',
            color: 'inherit'
          }}
        >
          <OrbiaIcon
            name="Link"
            size={18}
            color={isMine ? '#FFFFFF' : 'var(--accent)'}
          />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              className="orbia-caption-semibold"
              style={{
                fontSize: '10px',
                opacity: 0.78
              }}
            >
              {extractDomainFromUrl(firstUrl)}
            </div>
            <div
              className="orbia-footnote"
              style={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap'
              }}
            >
              {firstUrl}
            </div>
          </div>
        </a>
      )}
    </div>
  );
}

function VoiceNoteWaveformBubbleContent({
  rawText,
  isMine,
  isPlaying,
  progress,
  speed,
  hasFailed,
  onTogglePlay,
  onCycleSpeed
}) {
  const parts = rawText.split('|');
  const durationSec = Math.max(1, Number(parts[1] || 1));
  const bars = (parts[2] || '')
    .split(',')
    .map((v) => parseFloat(v))
    .filter((n) => !Number.isNaN(n));
  const displayBars = bars.length > 0 ? bars.slice(0, 24) : Array(24).fill(0.36);

  return (
    <div style={{ minWidth: '210px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onTogglePlay();
          }}
          style={{
            width: '30px',
            height: '30px',
            borderRadius: '50%',
            background: isMine ? 'rgba(255,255,255,0.22)' : 'rgba(142,142,147,0.22)',
            color: 'inherit',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            fontSize: '11px',
            fontWeight: 700
          }}
        >
          {isPlaying ? '❚❚' : '▶'}
        </button>

        <div style={{ flex: 1, height: '26px', display: 'flex', alignItems: 'center', gap: '1.5px' }}>
          {displayBars.map((amp, i) => {
            const norm = amp > 1.05 ? amp / 100 : amp;
            const filled = (i + 1) / displayBars.length <= progress;
            const h = Math.max(4, Math.min(24, norm * 24));
            return (
              <div
                key={i}
                style={{
                  width: '2.2px',
                  height: `${h}px`,
                  borderRadius: '99px',
                  background: 'currentColor',
                  opacity: filled ? 1.0 : 0.45
                }}
              />
            );
          })}
        </div>

        <span className="orbia-tabular-timer" style={{ fontSize: '12px' }}>
          {formatCallDurationClock(durationSec)}
        </span>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onCycleSpeed();
          }}
          className="orbia-caption-semibold"
          style={{
            background: 'rgba(255,255,255,0.18)',
            color: 'inherit',
            fontSize: '10px',
            padding: '2px 6px',
            borderRadius: '999px'
          }}
        >
          {speed === 1 ? '1x' : speed === 1.5 ? '1.5x' : '2x'}
        </button>
      </div>

      {hasFailed && (
        <div style={{ fontSize: '11px', opacity: 0.85, marginTop: '3px' }}>
          Couldn't play
        </div>
      )}
    </div>
  );
}

function PollBubbleContent({ rawText, votes = {}, myUid, onVote }) {
  const parts = rawText.replace(OrbiaConstants.POLL_MSG_PREFIX, '').split('|');
  const question = parts[0] || 'Poll';
  const options = parts.slice(1).map((o) => o.split('~')[0]).filter(Boolean);
  const myVote = votes[myUid];

  return (
    <div style={{ minWidth: '210px' }}>
      <div className="orbia-headline" style={{ marginBottom: '6px' }}>
        📊 {question}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {options.map((opt, idx) => {
          const count = Object.values(votes).filter((v) => Number(v) === idx).length;
          const selected = Number(myVote) === idx;
          return (
            <button
              key={idx}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onVote(idx);
              }}
              style={{
                width: '100%',
                padding: '7px 10px',
                borderRadius: '12px',
                background: selected ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.15)',
                border: selected
                  ? '1px solid rgba(255,255,255,0.65)'
                  : '0.5px solid rgba(255,255,255,0.20)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                color: 'inherit'
              }}
            >
              <span className={selected ? 'orbia-subhead-medium' : 'orbia-subhead'}>
                {selected ? `✓ ${opt}` : opt}
              </span>
              <span className="orbia-caption">
                {count} vote{count === 1 ? '' : 's'}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function TypingIndicatorBubbleRow() {
  return (
    <div style={{ padding: '4px 4px' }}>
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px',
          background: 'var(--received-bubble)',
          borderRadius: '20px',
          padding: '11px 14px'
        }}
      >
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            style={{
              width: '7.5px',
              height: '7.5px',
              borderRadius: '50%',
              background: 'var(--text-secondary)',
              animation: `orbiaTypingPulse 0.9s infinite ease-in-out ${i * 0.18}s`
            }}
          />
        ))}
        <style>{`
          @keyframes orbiaTypingPulse {
            0%, 100% { opacity: 0.4; transform: scale(0.88); }
            50% { opacity: 0.9; transform: scale(1.18); }
          }
        `}</style>
      </div>
    </div>
  );
}

function VoiceNoteRecordingBar({ elapsedMs, liveBars = [], onCancel, onSend }) {
  const seconds = Math.floor(elapsedMs / 1000);
  return (
    <div
      style={{
        padding: '10px 14px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '8px'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <div
          style={{
            width: '10px',
            height: '10px',
            borderRadius: '50%',
            background: 'var(--danger)'
          }}
        />
        <span className="orbia-tabular-timer">
          {formatCallDurationClock(seconds)}
        </span>
      </div>

      <div
        style={{
          flex: 1,
          height: '24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '2px',
          overflow: 'hidden',
          padding: '0 8px'
        }}
      >
        {liveBars.map((amp, i) => (
          <div
            key={i}
            style={{
              width: '2.5px',
              height: `${Math.max(4, Math.min(22, amp * 22))}px`,
              borderRadius: '99px',
              background: 'var(--danger)'
            }}
          />
        ))}
      </div>

      <button
        type="button"
        onClick={onCancel}
        className="orbia-footnote"
        style={{ color: 'var(--danger)', padding: '4px 6px' }}
      >
        Cancel
      </button>

      <button
        type="button"
        onClick={onSend}
        style={{
          width: '32px',
          height: '32px',
          borderRadius: '50%',
          background: 'var(--accent)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        <OrbiaIcon name="ArrowUpSend" size={16} color="#FFFFFF" />
      </button>
    </div>
  );
}

/**
 * Section 7: Apple Messages `+` Vertical Glass Popover (`PlusAppsDrawerBottomSheet`)
 * Anchored 10dp above the `+` button (`left: 12px, bottom: 58px`), 30px corners,
 * Regular Liquid Glass, 56px rows with 38px gradient circles + white vector icons.
 */
function PlusAppsDrawerBottomSheet({
  onDismiss,
  onPickPhotos,
  onRecordVoiceNote,
  onCreatePoll
}) {
  const rows = [
    {
      label: 'Photos',
      icon: 'Photo',
      gradient: 'linear-gradient(180deg, #32ADE6 0%, #007AFF 100%)',
      onClick: onPickPhotos
    },
    {
      label: 'Audio',
      icon: 'AudioWaveform',
      gradient: 'linear-gradient(180deg, #FF3B30 0%, #FF2D55 100%)',
      onClick: onRecordVoiceNote
    },
    {
      label: 'Poll',
      icon: 'PollBars',
      gradient: 'linear-gradient(180deg, #FFB340 0%, #FF9500 100%)',
      onClick: onCreatePoll
    }
  ];

  return (
    <div
      onClick={onDismiss}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 85,
        background: 'rgba(0, 0, 0, 0.12)'
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="stealth-glass-regular"
        style={{
          position: 'absolute',
          left: '12px',
          bottom: '58px',
          width: '62%',
          minWidth: '210px',
          maxWidth: '256px',
          borderRadius: '30px',
          padding: '8px 6px',
          transformOrigin: '0% 100%',
          animation: 'stealthPlusPop 200ms cubic-bezier(0.22, 1.15, 0.36, 1)'
        }}
      >
        <style>{`
          @keyframes stealthPlusPop {
            from { transform: scale(0.6); opacity: 0; }
            to { transform: scale(1); opacity: 1; }
          }
        `}</style>
        {rows.map((r) => (
          <button
            key={r.label}
            type="button"
            onClick={() => {
              OrbiaHaptics.lightTick();
              r.onClick();
            }}
            style={{
              width: '100%',
              height: '56px',
              padding: '0 14px',
              borderRadius: '22px',
              display: 'flex',
              alignItems: 'center',
              gap: '14px',
              textAlign: 'left'
            }}
          >
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '50%',
                background: r.gradient,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <OrbiaIcon name={r.icon} size={20} color="#FFFFFF" />
            </div>
            <span className="orbia-body">{r.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function CallTypeChooserBottomSheet({ peerName, onDismiss, onAudioCall, onVideoCall }) {
  return (
    <OrbiaSheetModal onDismiss={onDismiss}>
      <div style={{ padding: '12px 20px 24px' }}>
        <div className="orbia-headline" style={{ marginBottom: '12px' }}>
          Start Call with {peerName}
        </div>
        <div style={{ display: 'flex', gap: '12px' }}>
          <button
            type="button"
            onClick={onAudioCall}
            style={{
              flex: 1,
              background: 'var(--grouped-surface)',
              borderRadius: '16px',
              padding: '16px 12px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <OrbiaIcon name="Phone" size={24} color="var(--accent)" />
            <span className="orbia-subhead-medium">Stealth Audio</span>
          </button>
          <button
            type="button"
            onClick={onVideoCall}
            style={{
              flex: 1,
              background: 'var(--grouped-surface)',
              borderRadius: '16px',
              padding: '16px 12px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <OrbiaIcon name="Video" size={24} color="var(--accent)" />
            <span className="orbia-subhead-medium">Stealth Video</span>
          </button>
        </div>
      </div>
    </OrbiaSheetModal>
  );
}

function SendWithEffectsBottomSheet({ previewText, onDismiss, onSendWithEffect }) {
  const [isScreenTab, setIsScreenTab] = useState(false);
  const bubbleEffects = [
    ['slam', 'Slam'],
    ['loud', 'Loud'],
    ['gentle', 'Gentle'],
    ['invisible', 'Invisible Ink']
  ];
  const screenEffects = [
    ['echo', 'Echo'],
    ['spotlight', 'Spotlight'],
    ['balloons', 'Balloons'],
    ['confetti', 'Confetti'],
    ['love', 'Love'],
    ['lasers', 'Lasers'],
    ['fireworks', 'Fireworks'],
    ['celebration', 'Celebration']
  ];
  const options = isScreenTab ? screenEffects : bubbleEffects;

  return (
    <OrbiaSheetModal onDismiss={onDismiss}>
      <div
        style={{
          padding: '14px 20px 24px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center'
        }}
      >
        <div className="orbia-headline" style={{ marginBottom: '10px' }}>
          Send with Effect
        </div>

        <div
          style={{
            width: '100%',
            background: 'var(--grouped-surface)',
            borderRadius: '12px',
            padding: '4px',
            display: 'flex',
            marginBottom: '14px'
          }}
        >
          {[
            [false, 'Bubble'],
            [true, 'Screen']
          ].map(([scr, label]) => {
            const active = isScreenTab === scr;
            return (
              <button
                key={label}
                type="button"
                onClick={() => setIsScreenTab(scr)}
                className="orbia-caption-semibold"
                style={{
                  flex: 1,
                  height: '34px',
                  borderRadius: '10px',
                  background: active ? 'var(--accent)' : 'transparent',
                  color: active ? '#FFFFFF' : 'var(--text-secondary)'
                }}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div
          style={{
            background: 'linear-gradient(180deg, var(--my-bubble-top) 0%, var(--my-bubble-bottom) 100%)',
            color: '#FFFFFF',
            borderRadius: '20px',
            padding: '8px 14px',
            marginBottom: '16px'
          }}
          className="orbia-body"
        >
          {previewText}
        </div>

        <div
          style={{
            width: '100%',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px'
          }}
        >
          {options.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => onSendWithEffect(id)}
              style={{
                background: 'var(--grouped-surface)',
                border: '0.5px solid var(--separator)',
                borderRadius: '999px',
                padding: '8px 14px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <span className="orbia-subhead-medium">{label}</span>
              <div
                style={{
                  width: '22px',
                  height: '22px',
                  borderRadius: '50%',
                  background: 'var(--accent)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <OrbiaIcon name="ArrowUpSend" size={13} color="#FFFFFF" />
              </div>
            </button>
          ))}
        </div>
      </div>
    </OrbiaSheetModal>
  );
}

function PollCreatorDialog({ onDismiss, onCreatePoll }) {
  const [question, setQuestion] = useState('');
  const [opt1, setOpt1] = useState('Yes');
  const [opt2, setOpt2] = useState('No');

  return (
    <OrbiaSheetModal onDismiss={onDismiss}>
      <div style={{ padding: '20px' }}>
        <div className="orbia-headline" style={{ marginBottom: '12px' }}>
          Create Poll
        </div>
        <input
          type="text"
          placeholder="Poll question…"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          className="orbia-body"
          style={{
            width: '100%',
            background: 'var(--grouped-surface)',
            borderRadius: '12px',
            padding: '12px',
            marginBottom: '8px'
          }}
        />
        <input
          type="text"
          placeholder="Option 1"
          value={opt1}
          onChange={(e) => setOpt1(e.target.value)}
          className="orbia-body"
          style={{
            width: '100%',
            background: 'var(--grouped-surface)',
            borderRadius: '12px',
            padding: '12px',
            marginBottom: '8px'
          }}
        />
        <input
          type="text"
          placeholder="Option 2"
          value={opt2}
          onChange={(e) => setOpt2(e.target.value)}
          className="orbia-body"
          style={{
            width: '100%',
            background: 'var(--grouped-surface)',
            borderRadius: '12px',
            padding: '12px',
            marginBottom: '14px'
          }}
        />
        <button
          type="button"
          onClick={() => {
            if (question.trim()) {
              onCreatePoll(question.trim(), opt1.trim() || 'Yes', opt2.trim() || 'No');
            }
          }}
          className="orbia-headline"
          style={{
            width: '100%',
            background: 'var(--accent)',
            color: '#FFFFFF',
            padding: '12px',
            borderRadius: '16px',
            textAlign: 'center'
          }}
        >
          Send Poll
        </button>
      </div>
    </OrbiaSheetModal>
  );
}

function ScreenEffectsCanvasOverlay({ effect, echoText, onFinished }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => onFinished(), 3000);
    const canvas = canvasRef.current;
    if (!canvas) return () => clearTimeout(timer);
    const ctx = canvas.getContext('2d');
    let rafId;
    const start = performance.now();
    const colors = ['#0A84FF', '#FF453A', '#30D158', '#FFD60A', '#BF5AF2', '#FF9F0A'];

    const render = (now) => {
      const progress = Math.min(1, (now - start) / 3000);
      const w = (canvas.width = window.innerWidth);
      const h = (canvas.height = window.innerHeight);
      ctx.clearRect(0, 0, w, h);

      if (effect === 'spotlight') {
        ctx.fillStyle = `rgba(0,0,0,${0.55 * (1 - progress * 0.5)})`;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.beginPath();
        ctx.arc(w * 0.5, h * (0.35 + 0.25 * Math.sin(progress * 6)), w * 0.42, 0, Math.PI * 2);
        ctx.fill();
      } else if (effect === 'lasers') {
        for (let i = 0; i < 12; i++) {
          ctx.strokeStyle = colors[i % colors.length];
          ctx.lineWidth = 6;
          ctx.globalAlpha = 1 - progress * 0.6;
          ctx.beginPath();
          ctx.moveTo(w * 0.5, h * 0.5);
          ctx.lineTo(i % 2 === 0 ? 0 : w, (i / 12) * h);
          ctx.stroke();
        }
      } else {
        for (let i = 0; i < 36; i++) {
          const rx = ((i * 37) % 100) / 100;
          const ry = ((i * 53) % 100) / 100;
          const xPos = w * rx + Math.sin((progress + ry) * 10) * 28;
          const yPos =
            effect === 'balloons' || effect === 'love'
              ? h * (1.1 - ((ry + progress * 1.3) % 1.2))
              : h * ((ry + progress * 1.3) % 1.2);
          ctx.fillStyle = colors[i % colors.length];
          ctx.globalAlpha = Math.max(0, 1 - progress * 0.7);
          ctx.beginPath();
          ctx.arc(xPos, yPos, effect === 'balloons' || effect === 'love' ? 26 : 11, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (progress < 1) rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(rafId);
    };
  }, [effect, onFinished]);

  const cleanEcho = OrbiaPreviewFormatter.cleanPreviewText(echoText || 'Stealth');

  return (
    <div onClick={onFinished} style={{ position: 'fixed', inset: 0, zIndex: 96 }}>
      <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />
      {effect === 'echo' &&
        Array.from({ length: 7 }).map((_, idx) => (
          <div
            key={idx}
            style={{
              position: 'absolute',
              left: `${12 + (idx % 3) * 24}%`,
              top: `${14 + idx * 11}%`,
              background: 'linear-gradient(180deg, var(--my-bubble-top) 0%, var(--my-bubble-bottom) 100%)',
              color: '#FFFFFF',
              padding: '6px 12px',
              borderRadius: '16px',
              fontSize: '13px',
              opacity: 0.85 - idx * 0.08
            }}
          >
            {cleanEcho}
          </div>
        ))}
    </div>
  );
}
