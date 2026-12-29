import { checkRelay } from './rtc.js';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  OrbiaIcon,
  OrbiaHaptics,
  OrbiaChatWallpaper,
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
  formatLastSeenText
} from './OrbiaUiKit.jsx';

/* ═══════════════════════════════════════════════════════════════════════════
   1. DETAILS SCREEN (Exact 1:1 port of DetailsScreen.kt — Section 8)
   ═══════════════════════════════════════════════════════════════════════════ */

const WallpaperSwatchOptions = [
  { id: 'moonlake', label: 'Moonlake' },
  { id: 'none', label: 'None' },
  { id: 'dusk', label: 'Dusk' },
  { id: 'mist', label: 'Mist' },
  { id: 'bloom', label: 'Bloom' },
  { id: 'sunset', label: 'Colour' },
  { id: 'twilight', label: 'Sky' },
  { id: 'ocean', label: 'Water' },
  { id: 'aurora', label: 'Aurora' },
  { id: 'rose', label: 'Pink Silk' },
  { id: 'midnight', label: 'Midnight' }
];

export function DetailsScreen({
  peerId,
  repository,
  state,
  onBack,
  onStartAudioCall,
  onStartVideoCall,
  onOpenPhotoViewer,
  onPickImage,
  onOpenReport,
  onConversationDeletedOrLeft
}) {
  const myUid = state.currentUser?.uid || '';
  const isGroup = OrbiaConstants.isGroup(peerId);
  const groupInfo = state.groups[peerId];
  const peerProfile = state.users[peerId];
  const peerDevices = Object.keys(peerProfile?.chatKeys || {}).filter(id => !peerProfile.chatKeys[id]?.excluded);
  const displayName = repository.displayNameOf(peerId);
  const avatarDataUrl = repository.visiblePhotoOf(peerId);
  const username = isGroup ? groupInfo?.username || '' : peerProfile?.username || '';
  const isVerified = !isGroup && !!(peerProfile?.verified || peerProfile?.badge);
  const isMuted = state.userChats[peerId]?.muted === true;
  const isBlocked = !!state.blocked[peerId];
  const isFriend = !!state.contacts[peerId];
  const hasIncomingRequest = !!state.incomingRequests[peerId];
  const activeWallpaperId = state.chatWallpapers[peerId] || state.chatWallpapers['default'] || 'moonlake';

  const isGroupAdmin =
    isGroup && groupInfo && (groupInfo.owner === myUid || groupInfo.members?.[myUid] === 'admin');

  const [selectedMediaTab, setSelectedMediaTab] = useState('Photos');
  const [showWallpaperPicker, setShowWallpaperPicker] = useState(false);
  const [showEditGroupSheet, setShowEditGroupSheet] = useState(false);
  const [showAddGroupMemberSheet, setShowAddGroupMemberSheet] = useState(false);
  const [selectedMemberForAdminSheet, setSelectedMemberForAdminSheet] = useState(null);
  const [showClearChatConfirm, setShowClearChatConfirm] = useState(false);
  const [showLeaveGroupConfirm, setShowLeaveGroupConfirm] = useState(false);
  const [showDeleteGroupConfirm, setShowDeleteGroupConfirm] = useState(false);
  const [showInfoDetailsCard, setShowInfoDetailsCard] = useState(false);

  const [editName, setEditName] = useState(groupInfo?.name || '');
  const [editUsername, setEditUsername] = useState(groupInfo?.username || '');
  const [editPhoto, setEditPhoto] = useState(groupInfo?.photo || null);
  const [editError, setEditError] = useState(null);

  useEffect(() => {
    if (groupInfo) {
      setEditName(groupInfo.name || '');
      setEditUsername(groupInfo.username || '');
      setEditPhoto(groupInfo.photo || null);
    }
  }, [groupInfo?.name, groupInfo?.username, groupInfo?.photo]);

  const messages = state.activeChatMessages || [];

  const sharedPhotos = useMemo(() => {
    const out = [];
    for (const m of messages) {
      if (m.th) {
        m.th
          .split('||')
          .filter(Boolean)
          .forEach((u) => out.push({ url: u, message: m }));
      }
    }
    return out.reverse();
  }, [messages]);

  const sharedLinks = useMemo(() => {
    const urlRegex = /(https?:\/\/[\w\-._~:/?#[\]@!$&'()*+,;=%]+)/i;
    const out = [];
    for (const m of messages) {
      const match = urlRegex.exec(m.text || '');
      if (match) out.push({ key: m.key, url: match[1], ts: m.timestamp });
    }
    return out.reverse();
  }, [messages]);

  const sharedDocs = useMemo(() => {
    return messages
      .filter(
        (m) =>
          (m.text || '').includes('📄') ||
          (m.text || '').startsWith(OrbiaConstants.AUDIO_MSG_PREFIX) ||
          (m.text || '').startsWith(OrbiaConstants.POLL_MSG_PREFIX)
      )
      .reverse();
  }, [messages]);

  const memberEntries = useMemo(() => {
    if (!isGroup || !groupInfo?.members) return [];
    return Object.entries(groupInfo.members).sort((a, b) => {
      const rank = ([uid, role]) => (uid === groupInfo.owner ? 2 : role === 'admin' ? 1 : 0);
      return rank(b) - rank(a);
    });
  }, [isGroup, groupInfo]);

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: 'var(--grouped-bg)' }}>
      {/* 1. Top Navigation Bar (< Back on left, Edit on right for group admins) */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'var(--glass-surface)',
          padding: '10px 12px'
        }}
      >
        <button
          type="button"
          onClick={() => {
            OrbiaHaptics.lightTick();
            onBack();
          }}
          style={{
            minHeight: '44px',
            padding: '0 6px',
            display: 'flex',
            alignItems: 'center',
            color: 'var(--accent)'
          }}
        >
          <OrbiaIcon name="ChevronLeft" size={24} color="var(--accent)" />
          <span className="orbia-body">Back</span>
        </button>

        {isGroup && isGroupAdmin ? (
          <button
            type="button"
            onClick={() => {
              OrbiaHaptics.lightTick();
              setShowEditGroupSheet(true);
            }}
            className="orbia-body-semibold"
            style={{ color: 'var(--accent)', padding: '6px 10px' }}
          >
            Edit
          </button>
        ) : (
          <div style={{ width: '48px' }} />
        )}
      </div>

      <div className="orbia-full-divider" />

      {/* 2. Scrollable Inset-Grouped Details Body */}
      <div className="orbia-scroll" style={{ flex: 1, paddingBottom: '44px' }}>
        {/* Hero Header */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            padding: '20px 16px'
          }}
        >
          <div style={{ position: 'relative', display: 'inline-flex' }}>
            <OrbiaAvatar
              name={displayName}
              photoDataUrl={avatarDataUrl}
              size={96}
              isOnline={!isGroup && repository.isUserOnline(peerId)}
              isGroup={isGroup}
              onClick={() => {
                if (avatarDataUrl) onOpenPhotoViewer(`square:${avatarDataUrl}`);
                else if (isGroup && isGroupAdmin) setShowEditGroupSheet(true);
              }}
            />
            {isGroup && isGroupAdmin && (
              <button
                type="button"
                onClick={() => setShowEditGroupSheet(true)}
                style={{
                  position: 'absolute',
                  right: 0,
                  bottom: 0,
                  width: '28px',
                  height: '28px',
                  borderRadius: '50%',
                  background: 'var(--accent)',
                  border: '2px solid var(--grouped-bg)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <OrbiaIcon name="Camera" size={14} color="#FFFFFF" />
              </button>
            )}
          </div>

          <div style={{ height: '12px' }} />

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span className="orbia-title" style={{ textAlign: 'center' }}>
              {displayName}
            </span>
            {isVerified && (
              <span style={{ marginLeft: '6px', display: 'flex' }}>
                <OrbiaVerifiedBadge size={18} />
              </span>
            )}
          </div>

          {username && (
            <div className="orbia-subhead" style={{ color: 'var(--text-secondary)', marginTop: '3px' }}>
              @{username}
            </div>
          )}

          {!isGroup && peerProfile?.bio && <p className="profile-bio">{peerProfile.bio}</p>}
          {isGroup && groupInfo?.bio ? (
            <div
              className="orbia-footnote"
              style={{
                color: 'var(--text-secondary)',
                textAlign: 'center',
                marginTop: '6px',
                padding: '0 24px'
              }}
            >
              {groupInfo.bio}
            </div>
          ) : !isGroup ? (
            (() => {
              const lastSeen = state.presence[peerId]?.lastSeen || 0;
              const online = repository.isUserOnline(peerId);
              if (!online && lastSeen <= 0) return null;
              return (
                <div
                  className="orbia-caption"
                  style={{
                    color: online ? 'var(--success)' : 'var(--text-secondary)',
                    marginTop: '4px'
                  }}
                >
                  {online ? 'Online' : `Last seen ${formatLastSeenText(lastSeen)}`}
                </div>
              );
            })()
          ) : null}

          <div style={{ height: '18px' }} />

          {/* Three Rounded-Rectangle Action Buttons: Audio, Video, Info */}
          <div style={{ display: 'flex', width: '100%', gap: '10px' }}>
            <DetailsQuickActionTile
              label="Audio"
              icon="Phone"
              enabled={!isGroup && !isBlocked}
              onClick={() => onStartAudioCall(peerId)}
            />
            <DetailsQuickActionTile
              label="Video"
              icon="Video"
              enabled={!isGroup && !isBlocked}
              onClick={() => onStartVideoCall(peerId)}
            />
            <DetailsQuickActionTile
              label="Info"
              icon="Info"
              enabled={true}
              onClick={() => setShowInfoDetailsCard((s) => !s)}
            />
          </div>
        </div>

        {!isGroup && <details className="device-info peer-keys">
          <summary>Verify device fingerprints</summary>
          <p>Compare these codes with {displayName} using a trusted channel. Each browser shows its own code in Settings under Message encryption.</p>
          {peerDevices.map(id => <code key={id}>{id}</code>)}
          {!peerDevices.length && <p>No registered devices yet.</p>}
        </details>}
        {/* Expandable Info Card */}
        {showInfoDetailsCard && (
          <OrbiaInsetGroupedSection
            headerTitle={isGroup ? 'Group Information' : 'Contact Information'}
            style={{ paddingBottom: '14px' }}
          >
            <OrbiaInsetGroupedRow title="Display Name" valueText={displayName} />
            {username && (
              <>
                <div className="orbia-hairline-divider" />
                <OrbiaInsetGroupedRow title="Username" valueText={`@${username}`} />
              </>
            )}
            {!isGroup && peerProfile?.email && (
              <>
                <div className="orbia-hairline-divider" />
                <OrbiaInsetGroupedRow title="Email" valueText={peerProfile.email} />
              </>
            )}
            {isGroup && (
              <>
                <div className="orbia-hairline-divider" />
                <OrbiaInsetGroupedRow title="Members" valueText={`${memberEntries.length}`} />
              </>
            )}
          </OrbiaInsetGroupedSection>
        )}

        {/* 1-to-1 Contact Request / Add to Contacts */}
        {!isGroup && (!isFriend || hasIncomingRequest) && (
          <OrbiaInsetGroupedSection headerTitle="Contact Status" style={{ paddingBottom: '14px' }}>
            {hasIncomingRequest ? (
              <>
                <OrbiaInsetGroupedRow
                  title="Accept Contact Request"
                  isAccent={true}
                  onClick={() => {
                    OrbiaHaptics.reactionSuccess();
                    repository.acceptFollowRequest(peerId);
                  }}
                />
                <div className="orbia-hairline-divider" />
                <OrbiaInsetGroupedRow
                  title="Decline Request"
                  isDestructive={true}
                  onClick={() => {
                    OrbiaHaptics.warningDestructive();
                    repository.declineFollowRequest(peerId);
                  }}
                />
              </>
            ) : (
              <OrbiaInsetGroupedRow
                title="Add to Contacts"
                isAccent={true}
                onClick={() => {
                  OrbiaHaptics.reactionSuccess();
                  repository.sendFollowRequest(peerId);
                }}
              />
            )}
          </OrbiaInsetGroupedSection>
        )}

        {/* Group Members Section */}
        {isGroup && groupInfo && (
          <OrbiaInsetGroupedSection
            headerTitle={`${memberEntries.length} ${memberEntries.length === 1 ? 'Person' : 'People'}`}
            style={{ paddingBottom: '14px' }}
          >
            {isGroupAdmin && (
              <>
                <OrbiaInsetGroupedRow
                  title="Change Name and Photo"
                  isAccent={true}
                  showChevron={true}
                  onClick={() => setShowEditGroupSheet(true)}
                />
                <div className="orbia-hairline-divider" />
              </>
            )}

            <OrbiaInsetGroupedRow
              title="+ Add Member"
              isAccent={true}
              onClick={() => setShowAddGroupMemberSheet(true)}
            />
            <div className="orbia-hairline-divider" />

            {memberEntries.map(([memberUid, role], idx) => {
              const isOwner = memberUid === groupInfo.owner;
              const isAdminRole = isOwner || role === 'admin';
              const mName =
                memberUid === myUid
                  ? `${repository.displayNameOf(memberUid)} (You)`
                  : repository.displayNameOf(memberUid);
              const mUn = state.users[memberUid]?.username || '';
              const mVerified = !!(state.users[memberUid]?.verified || state.users[memberUid]?.badge);
              const canManage = isGroupAdmin && memberUid !== myUid && !isOwner;

              return (
                <React.Fragment key={memberUid}>
                  <div
                    onClick={() => {
                      if (canManage) {
                        OrbiaHaptics.lightTick();
                        setSelectedMemberForAdminSheet(memberUid);
                      }
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      minHeight: '56px',
                      padding: '8px 16px',
                      cursor: canManage ? 'pointer' : 'default'
                    }}
                  >
                    <OrbiaAvatar
                      name={repository.displayNameOf(memberUid)}
                      photoDataUrl={state.photos[memberUid]}
                      size={40}
                      isOnline={repository.isUserOnline(memberUid)}
                    />
                    <div style={{ marginLeft: '12px', flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center' }}>
                        <span className="orbia-body" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {mName}
                        </span>
                        {mVerified && (
                          <span style={{ marginLeft: '4px', display: 'flex' }}>
                            <OrbiaVerifiedBadge size={14} />
                          </span>
                        )}
                      </div>
                      {mUn && (
                        <div className="orbia-caption" style={{ color: 'var(--text-secondary)' }}>
                          @{mUn}
                        </div>
                      )}
                    </div>
                    {isAdminRole && (
                      <div
                        className="orbia-caption-semibold"
                        style={{
                          borderRadius: '999px',
                          background: 'rgba(10, 132, 255, 0.16)',
                          color: 'var(--accent)',
                          padding: '3px 8px'
                        }}
                      >
                        {isOwner ? 'Owner' : 'Admin'}
                      </div>
                    )}
                    {canManage && (
                      <span style={{ marginLeft: '6px', opacity: 0.6, display: 'flex' }}>
                        <OrbiaIcon name="ChevronRight" size={16} color="var(--text-secondary)" />
                      </span>
                    )}
                  </div>
                  {idx < memberEntries.length - 1 && <div className="orbia-hairline-divider" />}
                </React.Fragment>
              );
            })}
          </OrbiaInsetGroupedSection>
        )}

        {/* Preferences Grouped Card */}
        <OrbiaInsetGroupedSection style={{ paddingBottom: '14px' }}>
          <OrbiaInsetGroupedRow
            title="Hide Alerts"
            trailing={
              <OrbiaIosSwitch
                checked={isMuted}
                onCheckedChange={(next) => repository.setConversationMuted(peerId, next)}
              />
            }
          />

          {!isGroup && (
            <>
              <div className="orbia-hairline-divider" />
              <OrbiaInsetGroupedRow
                title="Send Read Receipts"
                trailing={
                  <OrbiaIosSwitch
                    checked={state.readReceiptsEnabled}
                    onCheckedChange={(next) => repository.setReadReceipts(next)}
                  />
                }
              />

              <div className="orbia-hairline-divider" />
              <OrbiaInsetGroupedRow
                title="Auto-Delete Messages (24h)"
                trailing={
                  <OrbiaIosSwitch
                    checked={state.privacySettings?.autoDelete24h}
                    onCheckedChange={(next) =>
                      repository.updatePrivacySettings({
                        ...state.privacySettings,
                        autoDelete24h: next
                      })
                    }
                  />
                }
              />
            </>
          )}

          <div className="orbia-hairline-divider" />
          <OrbiaInsetGroupedRow
            title="Chat Background"
            valueText={
              activeWallpaperId.startsWith('data:image')
                ? 'Custom Photo'
                : activeWallpaperId.toLowerCase() === 'none'
                ? 'Default'
                : activeWallpaperId.charAt(0).toUpperCase() + activeWallpaperId.slice(1)
            }
            showChevron={true}
            onClick={() => setShowWallpaperPicker((s) => !s)}
          />

          {showWallpaperPicker && (
            <>
              <div className="orbia-hairline-divider" />
              <div className="orbia-row-scroll" style={{ padding: '14px', gap: '10px' }}>
                {WallpaperSwatchOptions.map((opt) => {
                  const isSelected = activeWallpaperId.toLowerCase() === opt.id.toLowerCase();
                  return (
                    <div
                      key={opt.id}
                      onClick={() => {
                        OrbiaHaptics.lightTick();
                        repository.setChatWallpaper(peerId, opt.id);
                      }}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        cursor: 'pointer',
                        flexShrink: 0
                      }}
                    >
                      <div
                        style={{
                          position: 'relative',
                          width: '64px',
                          height: '64px',
                          borderRadius: '50%',
                          padding: isSelected ? '3px' : 0,
                          border: isSelected ? '2.5px solid var(--accent)' : '0.5px solid var(--separator)',
                          overflow: 'hidden'
                        }}
                      >
                        <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: '50%', overflow: 'hidden' }}>
                          <OrbiaChatWallpaper wallpaperId={opt.id} isDark={document.documentElement.dataset.theme === 'dark'} />
                        </div>
                      </div>
                      <span
                        className="orbia-caption"
                        style={{
                          marginTop: '5px',
                          color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)'
                        }}
                      >
                        {opt.label}
                      </span>
                    </div>
                  );
                })}
                <div
                  onClick={() =>
                    onPickImage &&
                    onPickImage((dataUrl) => {
                      repository.setChatWallpaper(peerId, dataUrl);
                    })
                  }
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    cursor: 'pointer'
                  }}
                >
                  <div
                    style={{
                      width: '58px',
                      height: '78px',
                      borderRadius: '12px',
                      background: 'var(--raised-surface)',
                      border: '0.5px solid var(--separator)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    <OrbiaIcon name="Photo" size={22} color="var(--accent)" />
                  </div>
                  <span className="orbia-caption" style={{ marginTop: '4px', color: 'var(--text-secondary)' }}>
                    Photo
                  </span>
                </div>
              </div>
            </>
          )}
        </OrbiaInsetGroupedSection>

        {/* Segmented Tabs: Photos | Links | Documents + 3-Column Grid */}
        <div style={{ padding: '0 16px 18px 16px' }}>
          <OrbiaSegmentedControl
            options={['Photos', 'Links', 'Documents']}
            selectedOption={selectedMediaTab}
            onSelect={setSelectedMediaTab}
          />
          <div style={{ height: '12px' }} />

          {selectedMediaTab === 'Photos' &&
            (sharedPhotos.length === 0 ? (
              <EmptySharedMediaCard text="No Shared Photos" />
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4px' }}>
                {sharedPhotos.map(({url: photoUrl, message}, idx) => (
                  <div
                    key={idx}
                    onClick={() => onOpenPhotoViewer(photoUrl, message)}
                    style={{
                      aspectRatio: '1 / 1',
                      borderRadius: '12px',
                      background: 'var(--grouped-surface)',
                      overflow: 'hidden',
                      cursor: 'pointer'
                    }}
                  >
                    <img
                      src={photoUrl}
                      alt="Shared"
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  </div>
                ))}
              </div>
            ))}

          {selectedMediaTab === 'Links' &&
            (sharedLinks.length === 0 ? (
              <EmptySharedMediaCard text="No Shared Links" />
            ) : (
              <div className="orbia-grouped-card">
                {sharedLinks.map((item, idx) => {
                  let domain = item.url;
                  try {
                    domain = new URL(item.url).hostname.replace(/^www\./, '');
                  } catch {}
                  return (
                    <React.Fragment key={item.key || idx}>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          padding: '11px 14px',
                          textDecoration: 'none',
                          color: 'inherit'
                        }}
                      >
                        <OrbiaIcon name="Link" size={18} color="var(--accent)" />
                        <div style={{ marginLeft: '12px', flex: 1, minWidth: 0 }}>
                          <div className="orbia-body-semibold">{domain}</div>
                          <div
                            className="orbia-caption"
                            style={{
                              color: 'var(--text-secondary)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {item.url}
                          </div>
                        </div>
                        <OrbiaIcon name="ChevronRight" size={16} color="var(--text-secondary)" />
                      </a>
                      {idx < sharedLinks.length - 1 && <div className="orbia-hairline-divider" />}
                    </React.Fragment>
                  );
                })}
              </div>
            ))}

          {selectedMediaTab === 'Documents' &&
            (sharedDocs.length === 0 ? (
              <EmptySharedMediaCard text="No Shared Documents" />
            ) : (
              <div className="orbia-grouped-card">
                {sharedDocs.map((docMsg, idx) => {
                  const label = docMsg.text.startsWith(OrbiaConstants.AUDIO_MSG_PREFIX)
                    ? 'Voice Message'
                    : docMsg.text.startsWith(OrbiaConstants.POLL_MSG_PREFIX)
                    ? 'Group Poll'
                    : docMsg.text.replace(/^📄\s*/, '').trim();
                  return (
                    <React.Fragment key={docMsg.key || idx}>
                      <OrbiaInsetGroupedRow title={label} />
                      {idx < sharedDocs.length - 1 && <div className="orbia-hairline-divider" />}
                    </React.Fragment>
                  );
                })}
              </div>
            ))}
        </div>

        {/* Destructive Actions Card */}
        <OrbiaInsetGroupedSection>
          <OrbiaInsetGroupedRow
            title="Clear Chat History"
            isDestructive={true}
            onClick={() => {
              OrbiaHaptics.warningDestructive();
              setShowClearChatConfirm(true);
            }}
          />

          {isGroup ? (
            <>
              <div className="orbia-hairline-divider" />
              <OrbiaInsetGroupedRow
                title="Leave Group"
                isDestructive={true}
                onClick={() => {
                  OrbiaHaptics.warningDestructive();
                  setShowLeaveGroupConfirm(true);
                }}
              />
              {isGroupAdmin && (
                <>
                  <div className="orbia-hairline-divider" />
                  <OrbiaInsetGroupedRow
                    title="Delete Group"
                    isDestructive={true}
                    onClick={() => {
                      OrbiaHaptics.warningDestructive();
                      setShowDeleteGroupConfirm(true);
                    }}
                  />
                </>
              )}
              <div className="orbia-hairline-divider" />
              <OrbiaInsetGroupedRow
                title="Report Group"
                isDestructive={true}
                onClick={() => {
                  OrbiaHaptics.warningDestructive();
                  onOpenReport('group', peerId, peerId);
                }}
              />
            </>
          ) : (
            <>
              <div className="orbia-hairline-divider" />
              <OrbiaInsetGroupedRow
                title={isBlocked ? 'Unblock Contact' : 'Block Contact'}
                isDestructive={!isBlocked}
                isAccent={isBlocked}
                onClick={() => {
                  OrbiaHaptics.warningDestructive();
                  repository.toggleBlockUser(peerId);
                }}
              />
              <div className="orbia-hairline-divider" />
              <OrbiaInsetGroupedRow
                title="Report"
                isDestructive={true}
                onClick={() => {
                  OrbiaHaptics.warningDestructive();
                  onOpenReport('user', peerId, peerId);
                }}
              />
            </>
          )}
        </OrbiaInsetGroupedSection>
      </div>

      {/* Edit Group Sheet */}
      {showEditGroupSheet && groupInfo && (
        <OrbiaSheetModal onDismiss={() => setShowEditGroupSheet(false)}>
          <div style={{ padding: '14px 20px 22px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button type="button" onClick={() => setShowEditGroupSheet(false)} className="orbia-body" style={{ color: 'var(--accent)' }}>
                Cancel
              </button>
              <span className="orbia-headline">Group Details</span>
              <button
                type="button"
                onClick={async () => {
                  const res = await repository.updateGroupDetails(peerId, editName, editUsername, editPhoto);
                  if (res.ok) setShowEditGroupSheet(false);
                  else setEditError(res.error);
                }}
                className="orbia-body-semibold"
                style={{ color: 'var(--accent)' }}
              >
                Done
              </button>
            </div>

            <div style={{ height: '18px' }} />

            <OrbiaAvatar
              name={editName || 'Group'}
              photoDataUrl={editPhoto}
              size={84}
              isGroup={true}
              onClick={() => onPickImage && onPickImage((url) => setEditPhoto(url))}
            />
            <button
              type="button"
              onClick={() => onPickImage && onPickImage((url) => setEditPhoto(url))}
              className="orbia-subhead-medium"
              style={{ color: 'var(--accent)', marginTop: '8px' }}
            >
              Set New Photo
            </button>

            <div style={{ height: '16px' }} />

            <div className="orbia-grouped-card" style={{ width: '100%' }}>
              <div style={{ padding: '14px 16px' }}>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => {
                    setEditName(e.target.value);
                    setEditError(null);
                  }}
                  placeholder="Group Name"
                  className="orbia-body"
                  style={{ width: '100%' }}
                />
              </div>
              <div className="orbia-hairline-divider" />
              <div style={{ padding: '14px 16px' }}>
                <input
                  type="text"
                  value={editUsername}
                  onChange={(e) => {
                    setEditUsername(e.target.value);
                    setEditError(null);
                  }}
                  placeholder="Group @username (optional)"
                  className="orbia-body"
                  style={{ width: '100%' }}
                />
              </div>
            </div>

            {editError && (
              <div className="orbia-footnote" style={{ color: 'var(--danger)', marginTop: '8px' }}>
                {editError}
              </div>
            )}
          </div>
        </OrbiaSheetModal>
      )}

      {/* Add Member Sheet */}
      {showAddGroupMemberSheet && groupInfo && (
        <OrbiaSheetModal onDismiss={() => setShowAddGroupMemberSheet(false)}>
          <div style={{ padding: '12px 16px 20px 16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button
                type="button"
                onClick={() => setShowAddGroupMemberSheet(false)}
                className="orbia-body"
                style={{ color: 'var(--accent)' }}
              >
                Cancel
              </button>
              <span className="orbia-headline">Add Member</span>
              <div style={{ width: '48px' }} />
            </div>
            <div style={{ height: '14px' }} />

            <OrbiaInsetGroupedSection style={{ padding: 0 }}>
              {(() => {
                const candidateContacts = Object.keys(state.contacts || {}).filter(
                  (uid) => !groupInfo.members?.[uid]
                );
                if (candidateContacts.length === 0) {
                  return (
                    <div className="orbia-footnote" style={{ padding: '16px', color: 'var(--text-secondary)' }}>
                      All your contacts are already in this group.
                    </div>
                  );
                }
                return candidateContacts.map((friendUid, idx) => (
                  <React.Fragment key={friendUid}>
                    <div
                      onClick={() => {
                        OrbiaHaptics.reactionSuccess();
                        repository.addFriendToGroup(peerId, friendUid);
                        setShowAddGroupMemberSheet(false);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        padding: '10px 16px',
                        cursor: 'pointer'
                      }}
                    >
                      <OrbiaAvatar
                        name={repository.displayNameOf(friendUid)}
                        photoDataUrl={state.photos[friendUid]}
                        size={38}
                      />
                      <span className="orbia-body" style={{ marginLeft: '12px', flex: 1 }}>
                        {repository.displayNameOf(friendUid)}
                      </span>
                      <OrbiaIcon name="Plus" size={20} color="var(--accent)" />
                    </div>
                    {idx < candidateContacts.length - 1 && <div className="orbia-hairline-divider" />}
                  </React.Fragment>
                ));
              })()}
            </OrbiaInsetGroupedSection>
          </div>
        </OrbiaSheetModal>
      )}

      {/* Group Member Admin Action Sheet */}
      {selectedMemberForAdminSheet && (
        <OrbiaActionSheet
          title={repository.displayNameOf(selectedMemberForAdminSheet)}
          message={`Manage group permissions for ${repository.displayNameOf(selectedMemberForAdminSheet)}.`}
          actions={[
            {
              label:
                groupInfo?.members?.[selectedMemberForAdminSheet] === 'admin'
                  ? 'Dismiss as Admin'
                  : 'Make Group Admin',
              onClick: () => {
                const nextRole =
                  groupInfo?.members?.[selectedMemberForAdminSheet] === 'admin' ? 'member' : 'admin';
                repository.setGroupMemberRole(peerId, selectedMemberForAdminSheet, nextRole);
              }
            },
            {
              label: 'Remove from Group',
              isDestructive: true,
              onClick: () => {
                repository.removeGroupMember(peerId, selectedMemberForAdminSheet);
              }
            }
          ]}
          onDismiss={() => setSelectedMemberForAdminSheet(null)}
        />
      )}

      {showClearChatConfirm && (
        <OrbiaActionSheet
          title="Clear Chat History?"
          message="All messages in this conversation will be cleared on your device."
          actions={[
            {
              label: 'Clear Chat History',
              isDestructive: true,
              onClick: () => repository.clearChatHistory(peerId)
            }
          ]}
          onDismiss={() => setShowClearChatConfirm(false)}
        />
      )}

      {showLeaveGroupConfirm && (
        <OrbiaActionSheet
          title="Leave Group?"
          message={`You will no longer receive messages from ${displayName}.`}
          actions={[
            {
              label: 'Leave Group',
              isDestructive: true,
              onClick: async () => {
                await repository.removeGroupMember(peerId, myUid);
                onConversationDeletedOrLeft();
              }
            }
          ]}
          onDismiss={() => setShowLeaveGroupConfirm(false)}
        />
      )}

      {showDeleteGroupConfirm && (
        <OrbiaActionSheet
          title="Delete Group for Everyone?"
          message={`This will permanently delete ${displayName} and its messages for all members.`}
          actions={[
            {
              label: 'Delete Group',
              isDestructive: true,
              onClick: async () => {
                await repository.deleteConversation(peerId);
                onConversationDeletedOrLeft();
              }
            }
          ]}
          onDismiss={() => setShowDeleteGroupConfirm(false)}
        />
      )}
    </div>
  );
}

function DetailsQuickActionTile({ label, icon, enabled, onClick }) {
  const tint = enabled ? 'var(--accent)' : 'rgba(142, 142, 147, 0.4)';
  return (
    <button
      type="button"
      disabled={!enabled}
      onClick={() => {
        if (enabled) {
          OrbiaHaptics.lightTick();
          onClick();
        }
      }}
      style={{
        flex: 1,
        borderRadius: '12px',
        background: 'var(--grouped-surface)',
        padding: '12px 0',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '4px'
      }}
    >
      <OrbiaIcon name={icon} size={22} color={tint} />
      <span className="orbia-caption" style={{ color: tint }}>
        {label}
      </span>
    </button>
  );
}

function EmptySharedMediaCard({ text }) {
  return (
    <div
      style={{
        width: '100%',
        borderRadius: '12px',
        background: 'var(--grouped-surface)',
        padding: '28px 0',
        textAlign: 'center',
        color: 'var(--text-secondary)'
      }}
      className="orbia-footnote"
    >
      {text}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. SETTINGS & PROFILE SHEET (Exact 1:1 port of SettingsSheet.kt — Section 9)
   ═══════════════════════════════════════════════════════════════════════════ */

function formatVisibilityLabel(raw) {
  const v = (raw || '').toLowerCase();
  if (v === 'contacts') return 'Contacts';
  if (v === 'only_me' || v === 'nobody') return 'Nobody';
  return 'Everyone';
}

export function SettingsSheet({
  repository,
  state,
  onPickProfilePhoto,
  onOpenPostStatus,
  onOpenAdminPanel,
  onDismiss
}) {
  const myUid = state.currentUser?.uid || '';
  const myName = state.currentUser?.name || 'Orbia User';
  const myUsername = state.currentUser?.username || '';
  const myEmail = state.currentUser?.email || '';
  const myPhoto = state.photos[myUid];
  const myVerified = !!(state.currentUser?.verified || state.currentUser?.badge);
  const defaultWallpaper = state.chatWallpapers['default'] || 'moonlake';

  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [showPhotoActionSheet, setShowPhotoActionSheet] = useState(false);
  const [showWallpaperRowPicker, setShowWallpaperRowPicker] = useState(false);

  const [showPhotoVisibilitySheet, setShowPhotoVisibilitySheet] = useState(false);
  const [showEmailVisibilitySheet, setShowEmailVisibilitySheet] = useState(false);
  const [showBlockedContactsModal, setShowBlockedContactsModal] = useState(false);
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);
  const [showDeleteAccountConfirm, setShowDeleteAccountConfirm] = useState(false);

  const myBio = state.currentUser?.bio || '';
  const [draftBio, setDraftBio] = useState(myBio);
  const [draftName, setDraftName] = useState(myName);
  const [draftUsername, setDraftUsername] = useState(myUsername);
  const [statusError, setStatusError] = useState(null);

  useEffect(() => {
    setDraftName(myName);
    setDraftUsername(myUsername);
  }, [myName, myUsername]);

  const incomingReqKeys = Object.keys(state.incomingRequests || {});
  const blockedKeys = Object.keys(state.blocked || {});

  const cooldownRemainingDays = useMemo(() => {
    const changedAt = state.currentUser?.usernameChangedAt || 0;
    if (state.isAdmin || changedAt <= 0) return 0;
    const elapsed = repository.nowServerMs() - changedAt;
    if (elapsed >= OrbiaConstants.USERNAME_COOLDOWN_MS) return 0;
    return Math.floor((OrbiaConstants.USERNAME_COOLDOWN_MS - elapsed) / 86400000) + 1;
  }, [state.currentUser?.usernameChangedAt, state.isAdmin]);

  const currentThemeLabel =
    state.themePref === 'light' ? 'Light' : state.themePref === 'dark' ? 'Dark' : 'System';

  const isDarkTheme = currentThemeLabel === 'Dark' || (currentThemeLabel === 'System' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const atmosphericBg = 'var(--grouped-bg)';

  return (
    <OrbiaSheetModal onDismiss={onDismiss} fullHeight={true}>
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, background: atmosphericBg }}>
        {/* Non-overlapping Top Bar: Circular < on Left, Settings Center, Liquid Glass Edit Pill on Right */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 16px'
          }}
        >
          <OrbiaGlassCircleButton
            icon="ChevronLeft"
            size={40}
            iconSize={20}
            contentDescription="Close Settings"
            onClick={() => {
              OrbiaHaptics.lightTick();
              onDismiss();
            }}
          />
          <span className="orbia-headline" style={{ color: isDarkTheme ? '#FFFFFF' : 'var(--text-primary)' }}>
            Settings
          </span>
          <button
            type="button"
            onClick={() => {
              OrbiaHaptics.lightTick();
              setDraftBio(myBio);
              setDraftName(myName);
              setDraftUsername(myUsername);
              setStatusError(null);
              setShowEditProfileModal(true);
            }}
            className="stealth-glass-thin orbia-body-semibold"
            style={{
              height: '40px',
              padding: '0 18px',
              borderRadius: '999px',
              color: isDarkTheme ? '#FFFFFF' : 'var(--text-primary)'
            }}
          >
            Edit
          </button>
        </div>

      <div className="orbia-scroll" style={{ flex: 1, paddingBottom: '44px' }}>
        {/* Centered Hero Profile Header */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            padding: '10px 16px 14px'
          }}
        >
          <div style={{ position: 'relative', display: 'inline-flex' }}>
            <OrbiaAvatar
              name={myName}
              photoDataUrl={myPhoto}
              size={84}
              isOnline={false}
              onClick={() => {
                OrbiaHaptics.lightTick();
                setShowPhotoActionSheet(true);
              }}
            />
            <button
              type="button"
              aria-label="Change profile photo"
              onClick={() => setShowPhotoActionSheet(true)}
              style={{
                position: 'absolute',
                right: 0,
                bottom: 0,
                width: '26px',
                height: '26px',
                borderRadius: '50%',
                background: 'var(--accent)',
                border: '2px solid #1A3A5F',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <OrbiaIcon name="Camera" size={13} color="#FFFFFF" />
            </button>
          </div>

          <div style={{ height: '10px' }} />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
            <span
              className="orbia-title"
              style={{
                fontSize: '24px',
                fontWeight: 700,
                color: isDarkTheme ? '#FFFFFF' : 'var(--text-primary)'
              }}
            >
              {myName}
            </span>
            {myVerified && <OrbiaVerifiedBadge size={18} />}
          </div>
          {myUsername && (
            <div
              className="orbia-subhead"
              style={{ color: isDarkTheme ? 'rgba(255,255,255,0.72)' : 'var(--text-secondary)' }}
            >
              @{myUsername}
            </div>
          )}
          {myBio && <p className="profile-bio">{myBio}</p>}
          {myEmail && (
            <div
              className="orbia-caption"
              style={{ color: isDarkTheme ? 'rgba(255,255,255,0.58)' : 'var(--text-secondary)', marginTop: '2px' }}
            >
              {myEmail}
            </div>
          )}
        </div>

        {/* Incoming Follow Requests */}
        {incomingReqKeys.length > 0 && (
          <OrbiaInsetGroupedSection
            headerTitle={`Follow Requests (${incomingReqKeys.length})`}
            style={{ paddingBottom: '16px' }}
          >
            {incomingReqKeys.map((fromUid, idx) => (
              <React.Fragment key={fromUid}>
                <div style={{ display: 'flex', alignItems: 'center', padding: '10px 16px' }}>
                  <OrbiaAvatar
                    name={repository.displayNameOf(fromUid)}
                    photoDataUrl={state.photos[fromUid]}
                    size={40}
                  />
                  <span className="orbia-body-semibold" style={{ marginLeft: '12px', flex: 1 }}>
                    {repository.displayNameOf(fromUid)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      OrbiaHaptics.reactionSuccess();
                      repository.acceptFollowRequest(fromUid);
                    }}
                    className="orbia-caption-semibold"
                    style={{
                      borderRadius: '999px',
                      background: 'var(--accent)',
                      color: '#FFFFFF',
                      padding: '6px 12px'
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
                      marginLeft: '8px',
                      borderRadius: '999px',
                      background: 'var(--raised-surface)',
                      color: 'var(--text-secondary)',
                      padding: '6px 10px'
                    }}
                  >
                    Decline
                  </button>
                </div>
                {idx < incomingReqKeys.length - 1 && <div className="orbia-hairline-divider" />}
              </React.Fragment>
            ))}
          </OrbiaInsetGroupedSection>
        )}

        {/* Section 1: Appearance, Chat Background, Send Read Receipts, Post Status Update */}
        <OrbiaInsetGroupedSection headerTitle="Appearance & Messaging" style={{ paddingBottom: '16px' }}>
          <div style={{ padding: '12px 16px' }}>
            <div className="orbia-body" style={{ marginBottom: '8px' }}>
              Appearance
            </div>
            <OrbiaSegmentedControl
              options={['System', 'Light', 'Dark']}
              selectedOption={currentThemeLabel}
              onSelect={(sel) => repository.setThemePref(sel.toLowerCase())}
            />
          </div>

          <div className="orbia-hairline-divider" />
          <OrbiaInsetGroupedRow
            title="Chat Background"
            valueText={
              defaultWallpaper.startsWith('data:image')
                ? 'Custom Photo'
                : defaultWallpaper.toLowerCase() === 'none'
                ? 'Default'
                : defaultWallpaper.charAt(0).toUpperCase() + defaultWallpaper.slice(1)
            }
            showChevron={true}
            onClick={() => setShowWallpaperRowPicker((s) => !s)}
          />

          {showWallpaperRowPicker && (
            <>
              <div className="orbia-hairline-divider" />
              <div className="orbia-row-scroll" style={{ padding: '14px', gap: '10px' }}>
                {WallpaperSwatchOptions.map((opt) => {
                  const selected = defaultWallpaper.toLowerCase() === opt.id.toLowerCase();
                  return (
                    <div
                      key={opt.id}
                      onClick={() => {
                        OrbiaHaptics.lightTick();
                        repository.setChatWallpaper('default', opt.id);
                      }}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        cursor: 'pointer',
                        flexShrink: 0
                      }}
                    >
                      <div
                        style={{
                          width: '64px',
                          height: '64px',
                          borderRadius: '50%',
                          padding: selected ? '3px' : 0,
                          border: selected ? '2.5px solid var(--accent)' : '0.5px solid var(--separator)',
                          overflow: 'hidden'
                        }}
                      >
                        <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: '50%', overflow: 'hidden' }}>
                          <OrbiaChatWallpaper wallpaperId={opt.id} isDark={document.documentElement.dataset.theme === 'dark'} />
                        </div>
                      </div>
                      <span
                        className="orbia-caption"
                        style={{
                          marginTop: '5px',
                          color: selected ? 'var(--accent)' : 'var(--text-secondary)'
                        }}
                      >
                        {opt.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          <div className="orbia-hairline-divider" />
          <OrbiaInsetGroupedRow
            title="Send Read Receipts"
            trailing={
              <OrbiaIosSwitch
                checked={state.readReceiptsEnabled}
                onCheckedChange={(next) => repository.setReadReceipts(next)}
              />
            }
          />

          <div className="orbia-hairline-divider" />
          <OrbiaInsetGroupedRow
            title="Post 24h Status Update"
            isAccent={true}
            showChevron={true}
            onClick={() => {
              onDismiss();
              onOpenPostStatus();
            }}
          />
        </OrbiaInsetGroupedSection>

        {/* Section 2: Notifications (Sound, Vibrate, Show Previews) */}
        <OrbiaInsetGroupedSection headerTitle="Notifications" style={{ paddingBottom: '16px' }}>
          <OrbiaInsetGroupedRow
            title="Sound"
            trailing={
              <OrbiaIosSwitch
                checked={state.soundEnabled}
                onCheckedChange={(next) => repository.setSoundEnabled(next)}
              />
            }
          />
          <div className="orbia-hairline-divider" />
          <OrbiaInsetGroupedRow
            title="Vibrate"
            trailing={
              <OrbiaIosSwitch
                checked={state.vibrateEnabled}
                onCheckedChange={(next) => repository.setVibrateEnabled(next)}
              />
            }
          />
          <div className="orbia-hairline-divider" />
          <OrbiaInsetGroupedRow
            title="Show Previews"
            trailing={
              <OrbiaIosSwitch
                checked={state.showPreviews}
                onCheckedChange={(next) => repository.setShowPreviews(next)}
              />
            }
          />
        </OrbiaInsetGroupedSection>

        {/* Section 3: Privacy */}
        <OrbiaInsetGroupedSection headerTitle="Privacy" style={{ paddingBottom: '16px' }}>
          <OrbiaInsetGroupedRow title="Last seen and typing" valueText="Off" />
          <details className="device-info">
            <summary>Message encryption</summary>
            <p>New chat messages are encrypted for registered browsers. Clearing browser data removes your private key. A new browser cannot open earlier encrypted messages.</p>
            <strong>This browser’s fingerprint</strong>
            <code>{state.deviceId || 'Key pending'}</code>
            <p>Ask your contact to compare this code with the one in your chat details. Use a separate trusted channel.</p>
            {state.currentUser.chatKeys?.[state.deviceId]?.excluded
              ? <p>This browser is excluded. Enable it from another browser.</p>
              : Object.entries(state.currentUser.chatKeys || {}).filter(([id]) => id !== state.deviceId).map(([id, record]) => (
                <div key={id} className="other-device">
                  <strong>{record.excluded ? 'Excluded browser' : 'Other browser'}</strong>
                  <code>{id}</code>
                  <button type="button" onClick={() => repository.setBrowserExcluded(id, !record.excluded)}>
                    {record.excluded ? 'Enable browser' : 'Exclude from future messages'}
                  </button>
                </div>
              ))}

          </details>
          <div className="orbia-hairline-divider" />
          <OrbiaInsetGroupedRow
            title="Profile Photo"
            valueText={formatVisibilityLabel(state.privacySettings?.photoVisibility)}
            showChevron={true}
            onClick={() => setShowPhotoVisibilitySheet(true)}
          />
          <div className="orbia-hairline-divider" />
          <OrbiaInsetGroupedRow
            title="Email"
            valueText={formatVisibilityLabel(state.privacySettings?.emailVisibility)}
            showChevron={true}
            onClick={() => setShowEmailVisibilitySheet(true)}
          />
          <div className="orbia-hairline-divider" />
          <OrbiaInsetGroupedRow
            title="Blocked Contacts"
            valueText={`${blockedKeys.length}`}
            showChevron={true}
            onClick={() => setShowBlockedContactsModal(true)}
          />
          <div className="orbia-hairline-divider" />
          <OrbiaInsetGroupedRow
            title="Auto-Delete Messages After 24 Hours"
            trailing={
              <OrbiaIosSwitch
                checked={state.privacySettings?.autoDelete24h}
                onCheckedChange={(next) =>
                  repository.updatePrivacySettings({
                    ...state.privacySettings,
                    autoDelete24h: next
                  })
                }
              />
            }
          />
        </OrbiaInsetGroupedSection>

        {/* Section 4: Admin Panel (only if Admin) */}
        {state.isAdmin && (
          <OrbiaInsetGroupedSection headerTitle="Administration" style={{ paddingBottom: '16px' }}>
            <OrbiaInsetGroupedRow
              title="Admin Panel"
              valueText={
                (state.adminReports || []).length > 0 ? `${state.adminReports.length} Open` : 'Active'
              }
              isAccent={true}
              showChevron={true}
              leading={<OrbiaVerifiedBadge size={18} />}
              onClick={() => {
                OrbiaHaptics.lightTick();
                onDismiss();
                onOpenAdminPanel();
              }}
            />
          </OrbiaInsetGroupedSection>
        )}

        {/* Section 5: Account Pill Glass Buttons */}
        <div style={{ padding: '6px 16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <button
            type="button"
            onClick={() => {
              OrbiaHaptics.warningDestructive();
              setShowSignOutConfirm(true);
            }}
            className="orbia-body stealth-glass-thin"
            style={{
              width: '100%',
              textAlign: 'left',
              padding: '14px 20px',
              borderRadius: '999px',
              color: 'var(--danger)'
            }}
          >
            Sign Out
          </button>
          <button
            type="button"
            onClick={() => {
              OrbiaHaptics.warningDestructive();
              setShowDeleteAccountConfirm(true);
            }}
            className="orbia-body stealth-glass-thin"
            style={{
              width: '100%',
              textAlign: 'left',
              padding: '14px 20px',
              borderRadius: '999px',
              color: 'var(--danger)'
            }}
          >
            Delete Account
          </button>
        </div>
      </div>
      </div>

      {/* Photo Action Sheet */}
      {showPhotoActionSheet && (
        <OrbiaActionSheet
          title="Profile Photo"
          actions={[
            {
              label: 'Choose from Photos',
              onClick: () =>
                onPickProfilePhoto &&
                onPickProfilePhoto((dataUrl) => repository.updateMyProfilePhoto(dataUrl))
            },
            ...(myPhoto
              ? [
                  {
                    label: 'Remove Profile Photo',
                    isDestructive: true,
                    onClick: () => repository.updateMyProfilePhoto(null)
                  }
                ]
              : [])
          ]}
          onDismiss={() => setShowPhotoActionSheet(false)}
        />
      )}

      {/* Edit Profile Modal */}
      {showEditProfileModal && (
        <OrbiaSheetModal onDismiss={() => setShowEditProfileModal(false)}>
          <div style={{ padding: '14px 18px 22px 18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button
                type="button"
                onClick={() => setShowEditProfileModal(false)}
                className="orbia-body"
                style={{ color: 'var(--accent)' }}
              >
                Cancel
              </button>
              <span className="orbia-headline">Edit Profile</span>
              <button
                type="button"
                onClick={async () => {
                  if (draftName.trim().length >= 2 && draftName.trim() !== myName) {
                    await repository.updateMyProfileName(draftName.trim());
                  }
                  const cleanUn = draftUsername.trim().replace(/^@/, '').toLowerCase();
                  if (cleanUn && cleanUn !== myUsername) {
                    const res = await repository.updateUsernameWithCooldown(myUid, cleanUn, state.isAdmin);
                    if (!res.ok) {
                      setStatusError(res.error);
                      return;
                    }
                  }
                  if (draftBio.trim() !== myBio) {
                    try { await repository.updateMyBio(draftBio); }
                    catch { setStatusError('Could not save your bio. Please retry.'); return; }
                  }
                  setShowEditProfileModal(false);
                }}
                className="orbia-body-semibold"
                style={{ color: 'var(--accent)' }}
              >
                Save
              </button>
            </div>

            <div style={{ height: '16px' }} />

            <OrbiaInsetGroupedSection
              headerTitle="Display Name & Username"
              footerText={
                state.isAdmin
                  ? 'Admin account: 14-day @username change cooldown is bypassed.'
                  : cooldownRemainingDays > 0
                  ? `Your @username can be changed again in ${cooldownRemainingDays} day(s) (14-day cooldown).`
                  : 'Use 3–20 lowercase letters, numbers or underscores.'
              }
              style={{ padding: 0 }}
            >
              <div style={{ padding: '14px 16px' }}>
                <input
                  type="text"
                  value={draftName}
                  onChange={(e) => {
                    setDraftName(e.target.value);
                    setStatusError(null);
                  }}
                  placeholder="Display Name"
                  className="orbia-body"
                  style={{ width: '100%' }}
                />
              </div>
              <div className="orbia-hairline-divider" />
              <div style={{ padding: '14px 16px' }}>
                <input
                  type="text"
                  value={draftUsername}
                  onChange={(e) => {
                    setDraftUsername(e.target.value);
                    setStatusError(null);
                  }}
                  placeholder="@username"
                  className="orbia-body"
                  style={{ width: '100%' }}
                />
              </div>
            </OrbiaInsetGroupedSection>

            <label className="bio-field">Public bio
              <textarea rows={3} value={draftBio} maxLength={160} placeholder="A little about you"
                onChange={e => setDraftBio(e.target.value)} />
              <small>{draftBio.length} / 160</small>
            </label>
            {statusError && (
              <div className="orbia-footnote" style={{ color: 'var(--danger)', marginTop: '10px' }}>
                {statusError}
              </div>
            )}
          </div>
        </OrbiaSheetModal>
      )}

      {/* Profile Photo Visibility Sheet */}
      {showPhotoVisibilitySheet && (
        <OrbiaActionSheet
          title="Who Can See My Profile Photo"
          actions={[
            {
              label: 'Everyone',
              onClick: () =>
                repository.updatePrivacySettings({
                  ...state.privacySettings,
                  photoVisibility: 'everyone'
                })
            },
            {
              label: 'My Contacts',
              onClick: () =>
                repository.updatePrivacySettings({
                  ...state.privacySettings,
                  photoVisibility: 'contacts'
                })
            },
            {
              label: 'Nobody',
              onClick: () =>
                repository.updatePrivacySettings({
                  ...state.privacySettings,
                  photoVisibility: 'only_me'
                })
            }
          ]}
          onDismiss={() => setShowPhotoVisibilitySheet(false)}
        />
      )}

      {showEmailVisibilitySheet && (
        <OrbiaActionSheet
          title="Who Can See My Email"
          actions={[
            {
              label: 'Everyone',
              onClick: () =>
                repository.updatePrivacySettings({
                  ...state.privacySettings,
                  emailVisibility: 'everyone'
                })
            },
            {
              label: 'My Contacts',
              onClick: () =>
                repository.updatePrivacySettings({
                  ...state.privacySettings,
                  emailVisibility: 'contacts'
                })
            },
            {
              label: 'Nobody',
              onClick: () =>
                repository.updatePrivacySettings({
                  ...state.privacySettings,
                  emailVisibility: 'only_me'
                })
            }
          ]}
          onDismiss={() => setShowEmailVisibilitySheet(false)}
        />
      )}

      {/* Blocked Contacts Modal */}
      {showBlockedContactsModal && (
        <OrbiaSheetModal onDismiss={() => setShowBlockedContactsModal(false)}>
          <div style={{ padding: '14px 16px 22px 16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ width: '48px' }} />
              <span className="orbia-headline">Blocked Contacts</span>
              <button
                type="button"
                onClick={() => setShowBlockedContactsModal(false)}
                className="orbia-body-semibold"
                style={{ color: 'var(--accent)' }}
              >
                Done
              </button>
            </div>
            <div style={{ height: '14px' }} />
            <OrbiaInsetGroupedSection style={{ padding: 0 }}>
              {blockedKeys.length === 0 ? (
                <div className="orbia-footnote" style={{ padding: '16px', color: 'var(--text-secondary)' }}>
                  No blocked contacts.
                </div>
              ) : (
                blockedKeys.map((bUid, idx) => (
                  <React.Fragment key={bUid}>
                    <div style={{ display: 'flex', alignItems: 'center', padding: '10px 16px' }}>
                      <OrbiaAvatar
                        name={repository.displayNameOf(bUid)}
                        photoDataUrl={state.photos[bUid]}
                        size={36}
                      />
                      <span className="orbia-body" style={{ marginLeft: '12px', flex: 1 }}>
                        {repository.displayNameOf(bUid)}
                      </span>
                      <button
                        type="button"
                        onClick={() => repository.toggleBlockUser(bUid)}
                        className="orbia-subhead-medium"
                        style={{ color: 'var(--accent)' }}
                      >
                        Unblock
                      </button>
                    </div>
                    {idx < blockedKeys.length - 1 && <div className="orbia-hairline-divider" />}
                  </React.Fragment>
                ))
              )}
            </OrbiaInsetGroupedSection>
          </div>
        </OrbiaSheetModal>
      )}

      {showSignOutConfirm && (
        <OrbiaActionSheet
          title="Sign Out of Stealth?"
          message="You can sign back in anytime with your email or @username."
          actions={[
            {
              label: 'Sign Out',
              isDestructive: true,
              onClick: () => {
                onDismiss();
                repository.signOut();
              }
            }
          ]}
          onDismiss={() => setShowSignOutConfirm(false)}
        />
      )}

      {showDeleteAccountConfirm && (
        <OrbiaActionSheet
          title="Delete Account?"
          message="This will sign you out and remove your active presence and push tokens."
          actions={[
            {
              label: 'Delete Account',
              isDestructive: true,
              onClick: () => {
                onDismiss();
                repository.signOut();
              }
            }
          ]}
          onDismiss={() => setShowDeleteAccountConfirm(false)}
        />
      )}
    </OrbiaSheetModal>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. CALL SCREENS & MINI CALL TOP BAR (Exact 1:1 port of CallScreens.kt — Section 10)
   ═══════════════════════════════════════════════════════════════════════════ */

function formatCallDurationTabular(sec = 0) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function MiniCallTopBar({ peerName, durationSec = 0, isVideo = false, onReturnToCall, onEndCall }) {
  return (
    <div style={{ padding: '6px 16px', width: '100%' }}>
      <div
        onClick={onReturnToCall}
        style={{
          borderRadius: '999px',
          background: 'var(--success)',
          padding: '8px 14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          cursor: 'pointer'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
          <OrbiaIcon name={isVideo ? 'Video' : 'Phone'} size={16} color="#FFFFFF" />
          <span
            className="orbia-subhead-medium"
            style={{ color: '#FFFFFF', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
          >
            {peerName} · {formatCallDurationTabular(durationSec)}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span className="orbia-caption-semibold" style={{ color: 'rgba(255,255,255,0.9)' }}>
            Tap to return
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEndCall();
            }}
            style={{
              width: '24px',
              height: '24px',
              borderRadius: '50%',
              background: '#FF453A',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <OrbiaIcon name="Xmark" size={13} color="#FFFFFF" />
          </button>
        </div>
      </div>
    </div>
  );
}

function StreamVideo({ stream, local = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.muted = true;
    el.srcObject = new MediaStream(stream.getVideoTracks());
    return () => { el.srcObject = null; };
  }, [stream]);
  const mirror = local && stream.getVideoTracks()[0]?.getSettings().facingMode !== 'environment';
  return <video autoPlay muted playsInline ref={ref} className={local ? 'self-view' : 'remote-view'}
    style={{ transform: mirror ? 'scaleX(-1)' : undefined }} />;
}

export function FullScreenCallOverlay({
  session, peerName, peerPhotoDataUrl, isVerified, callManager, onAccept, onDecline, onEnd, onMinimize
}) {
  const { remoteStream, localStream } = callManager;
  const remoteAudio = remoteStream?.getAudioTracks()[0];
  const audio = useRef(null);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    const el = audio.current;
    if (!remoteAudio) return;
    const playback = new MediaStream([remoteAudio]);
    el.srcObject = playback;
    el.play().catch(() => { if (el.srcObject === playback) setBlocked(true); });
    return () => { el.srcObject = null; };
  }, [remoteAudio]);

  const incoming = session.state === 'INCOMING_RINGING';
  const status = {
    INCOMING_RINGING: session.isVideo ? 'Incoming video call' : 'Incoming voice call',
    OUTGOING_CALLING: 'Calling…', CONNECTING: 'Connecting…', RECONNECTING: 'Reconnecting…',
    CONNECTED: formatCallDurationTabular(session.durationSec)
  }[session.state];
  const video = session.isVideo && remoteStream?.getVideoTracks().length > 0;
  function control(icon, label, action, tone = '') {
    return <button className={tone} onClick={action}>
      <span><OrbiaIcon name={icon} size={24} color="white" /></span>{label}
    </button>;
  }
  return <>
    <audio ref={audio} autoPlay onPlaying={() => setBlocked(false)} />
    {blocked && <button className="audio-retry" onClick={() => audio.current.play().catch(() => setBlocked(true))}>Tap to hear call</button>}
    {!session.isMinimized && <section className="call-screen" role="dialog" aria-label="Call">
      {video && <StreamVideo stream={remoteStream} />}
      {!incoming && <button className="minimize" aria-label="Minimize call" onClick={onMinimize}>
        <OrbiaIcon name="ChevronDown" color="white" size={24} />
      </button>}
      <div className="call-person">
        {!video && <OrbiaAvatar name={peerName} size={108} photoDataUrl={peerPhotoDataUrl} />}
        <h2>{peerName} {isVerified && <OrbiaVerifiedBadge size={18} />}</h2>
        <div>{status}</div>
      </div>
      {session.isCameraEnabled && localStream && <StreamVideo stream={localStream} local />}
      <div className="call-controls">
        {incoming ? <>
          {control('PhoneHangup', 'Decline', onDecline, 'hangup')}
          {control(session.isVideo ? 'Video' : 'Phone', 'Accept', onAccept, 'accept')}
        </> : <>
          {localStream && control(session.isMicMuted ? 'MicSlash' : 'Mic', session.isMicMuted ? 'Unmute' : 'Mute', callManager.toggleMuteMic)}
          {localStream && session.isVideo && <>
            {control(session.isCameraEnabled ? 'Video' : 'VideoSlash', 'Camera', callManager.toggleCameraEnabled)}
            {control('CameraFlipArrows', 'Flip', callManager.switchCamera)}
          </>}
          {control('PhoneHangup', 'End', onEnd, 'hangup')}
        </>}
      </div>
    </section>}
  </>;
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. ADMIN, REPORT, DISABLED ACCOUNT & FORCE UPDATE SCREENS (AdminScreens.kt — Section 12)
   ═══════════════════════════════════════════════════════════════════════════ */

const StandardReportReasons = ['Spam', 'Harassment', 'Inappropriate Content', 'Impersonation', 'Other'];

export function ReportSheet({ targetType, targetId, peerUid, repository, state, onDismiss }) {
  const peerDisplayName = repository.displayNameOf(peerUid || targetId);
  const canBlockPeer = Boolean(peerUid && !OrbiaConstants.isGroup(peerUid) && !state.blocked[peerUid]);

  const [selectedReason, setSelectedReason] = useState(StandardReportReasons[0]);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [didBlockAfterReport, setDidBlockAfterReport] = useState(false);

  return (
    <OrbiaSheetModal onDismiss={onDismiss}>
      <div style={{ padding: '14px 18px 22px 18px', overflowY: 'auto' }}>
        {!isSubmitted ? (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button type="button" onClick={onDismiss} className="orbia-body" style={{ color: 'var(--accent)' }}>
                Cancel
              </button>
              <span className="orbia-headline">Report</span>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={async () => {
                  setIsSubmitting(true);
                  OrbiaHaptics.warningDestructive();
                  const sent = await repository.submitReport(targetType, targetId, peerUid, selectedReason, notes);
                  setIsSubmitting(false);
                  setIsSubmitted(Boolean(sent));
                }}
                className="orbia-body-semibold"
                style={{ color: 'var(--danger)' }}
              >
                {isSubmitting ? 'Sending…' : 'Submit'}
              </button>
            </div>

            <div style={{ height: '16px' }} />

            <OrbiaInsetGroupedSection
              headerTitle="Select a Reason"
              footerText="Reports are sent confidentially to Orbia moderation."
              style={{ padding: 0 }}
            >
              {StandardReportReasons.map((reason, idx) => {
                const isChosen = selectedReason === reason;
                return (
                  <React.Fragment key={reason}>
                    <div
                      onClick={() => {
                        OrbiaHaptics.lightTick();
                        setSelectedReason(reason);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        minHeight: '48px',
                        padding: '12px 16px',
                        cursor: 'pointer'
                      }}
                    >
                      <span className="orbia-body">{reason}</span>
                      {isChosen && (
                        <span style={{ fontSize: '17px', fontWeight: 700, color: 'var(--accent)' }}>✓</span>
                      )}
                    </div>
                    {idx < StandardReportReasons.length - 1 && <div className="orbia-hairline-divider" />}
                  </React.Fragment>
                );
              })}
            </OrbiaInsetGroupedSection>

            <div style={{ height: '16px' }} />

            <OrbiaInsetGroupedSection headerTitle="Additional Details (Optional)" style={{ padding: 0 }}>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value.slice(0, 300))}
                placeholder="Add an optional note for moderators…"
                className="orbia-body"
                style={{
                  width: '100%',
                  minHeight: '84px',
                  padding: '12px 16px',
                  resize: 'none',
                  color: 'var(--text-primary)'
                }}
              />
            </OrbiaInsetGroupedSection>
          </>
        ) : (
          <div style={{ padding: '18px 0', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                background: 'rgba(48, 209, 88, 0.16)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '26px',
                fontWeight: 700,
                color: 'var(--success)'
              }}
            >
              ✓
            </div>

            <div style={{ height: '14px' }} />
            <div className="orbia-title">Report Submitted</div>
            <div
              className="orbia-subhead"
              style={{
                color: 'var(--text-secondary)',
                textAlign: 'center',
                marginTop: '6px',
                padding: '0 16px'
              }}
            >
              Thank you for helping keep Orbia safe. Our administrators have been notified and will review this report shortly.
            </div>

            <div style={{ height: '22px' }} />

            <OrbiaInsetGroupedSection style={{ padding: 0 }}>
              {canBlockPeer && !didBlockAfterReport ? (
                <>
                  <OrbiaInsetGroupedRow
                    title={`Also Block ${peerDisplayName}`}
                    isDestructive={true}
                    onClick={() => {
                      OrbiaHaptics.warningDestructive();
                      setDidBlockAfterReport(true);
                      repository.toggleBlockUser(peerUid);
                    }}
                  />
                  <div className="orbia-hairline-divider" />
                </>
              ) : didBlockAfterReport ? (
                <>
                  <OrbiaInsetGroupedRow title={`${peerDisplayName} Blocked`} valueText="✓" />
                  <div className="orbia-hairline-divider" />
                </>
              ) : null}

              <OrbiaInsetGroupedRow title="Done" isAccent={true} onClick={onDismiss} />
            </OrbiaInsetGroupedSection>
          </div>
        )}
      </div>
    </OrbiaSheetModal>
  );
}

export function AdminPanelScreen({ repository, state, onClose }) {
  const [routeStack, setRouteStack] = useState([{ type: 'Home' }]);
  const [showAppUpdatePublisher, setShowAppUpdatePublisher] = useState(false);

  useEffect(() => {
    return repository.watchAdminPanel();
  }, []);

  const currentRoute = routeStack[routeStack.length - 1];
  const popAdminRoute = () => {
    if (routeStack.length > 1) setRouteStack((s) => s.slice(0, -1));
  };

  return (
    <div className="admin-panel">
      {currentRoute.type === 'Home' && (
        <AdminHomeScreen
          repository={repository}
          state={state}
          onBack={onClose}
          onOpenReportsInbox={() => setRouteStack((s) => [...s, { type: 'ReportsInbox' }])}
          onOpenAppUpdateSheet={() => setShowAppUpdatePublisher(true)}
          onSelectUser={(uid) => setRouteStack((s) => [...s, { type: 'UserDetail', uid }])}
        />
      )}

      {currentRoute.type === 'ReportsInbox' && (
        <AdminReportsScreen
          repository={repository}
          state={state}
          onBack={popAdminRoute}
          onOpenReportedUser={(targetUid) => setRouteStack((s) => [...s, { type: 'UserDetail', uid: targetUid }])}
        />
      )}

      {currentRoute.type === 'UserDetail' && (
        <AdminUserDetailScreen
          targetUid={currentRoute.uid}
          repository={repository}
          state={state}
          onBack={popAdminRoute}
        />
      )}

      {showAppUpdatePublisher && (
        <AdminAppUpdateSheet
          repository={repository}
          state={state}
          onDismiss={() => setShowAppUpdatePublisher(false)}
        />
      )}
    </div>
  );
}

function AdminHomeScreen({
  repository,
  state,
  onBack,
  onOpenReportsInbox,
  onOpenAppUpdateSheet,
  onSelectUser
}) {
  const [relayStatus, setRelayStatus] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('All');

  const reportedUserSet = useMemo(() => {
    return new Set((state.adminReports || []).map((r) => r.peerUid || r.targetId));
  }, [state.adminReports]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return Object.values(state.users || {})
      .filter((u) => {
        const matchesSearch =
          !q ||
          (u.name || '').toLowerCase().includes(q) ||
          (u.username || '').toLowerCase().includes(q) ||
          (u.email || '').toLowerCase().includes(q);
        const isUserAdmin =
          state.adminUids?.[u.uid] === true;
        const isUserDisabled = Boolean(state.disabledUids?.[u.uid]);
        const matchesPill =
          activeFilter === 'Verified'
            ? !!(u.verified || u.badge)
            : activeFilter === 'Admins'
            ? isUserAdmin
            : activeFilter === 'Disabled'
            ? isUserDisabled
            : activeFilter === 'Reported'
            ? reportedUserSet.has(u.uid)
            : true;
        return matchesSearch && matchesPill;
      })
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [state.users, searchQuery, activeFilter, state.adminUids, state.disabledUids, reportedUserSet]);

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'var(--glass-surface)',
          padding: '10px 12px'
        }}
      >
        <button
          type="button"
          onClick={() => {
            OrbiaHaptics.lightTick();
            onBack();
          }}
          style={{ minHeight: '44px', padding: '0 6px', display: 'flex', alignItems: 'center', color: 'var(--accent)' }}
        >
          <OrbiaIcon name="ChevronLeft" size={24} color="var(--accent)" />
          <span className="orbia-body">Back</span>
        </button>
        <span className="orbia-headline">Admin Panel</span>
        <button
          type="button"
          onClick={() => {
            OrbiaHaptics.lightTick();
            onOpenAppUpdateSheet();
          }}
          className="orbia-subhead-medium"
          style={{ color: 'var(--accent)', padding: '6px 8px' }}
        >
          App Update
        </button>
      </div>

      <div className="orbia-full-divider" />

      <div className="orbia-scroll" style={{ flex: 1, paddingBottom: '44px' }}>
        <OrbiaInsetGroupedSection headerTitle="Moderation & Releases" style={{ paddingTop: '14px', paddingBottom: '14px' }}>
          <OrbiaInsetGroupedRow
            title="Reports Inbox"
            showChevron={true}
            onClick={onOpenReportsInbox}
            trailing={
              (state.adminReports || []).length > 0 ? (
                <div
                  className="orbia-caption-semibold"
                  style={{
                    borderRadius: '999px',
                    background: 'var(--danger)',
                    color: '#FFFFFF',
                    padding: '2px 8px'
                  }}
                >
                  {state.adminReports.length}
                </div>
              ) : (
                <span className="orbia-body" style={{ color: 'var(--text-secondary)' }}>
                  0 Open
                </span>
              )
            }
          />
          <div className="orbia-hairline-divider" />
          <OrbiaInsetGroupedRow
            title="Test call relay"
            subtitle={relayStatus || 'Check TURN connectivity without calling anyone'}
            onClick={async () => {
              if (relayStatus === 'Checking…') return;
              setRelayStatus('Checking…');
              setRelayStatus(await checkRelay());
            }}
          />
          <div className="orbia-hairline-divider" />
          <OrbiaInsetGroupedRow
            title="App Update (OTA)"
            valueText={state.appUpdate?.versionName ? `v${state.appUpdate.versionName}` : 'None'}
            showChevron={true}
            onClick={onOpenAppUpdateSheet}
          />
        </OrbiaInsetGroupedSection>

        <div style={{ padding: '4px 16px 12px 16px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              borderRadius: '12px',
              background: 'var(--grouped-surface)',
              padding: '10px 12px',
              gap: '8px'
            }}
          >
            <OrbiaIcon name="Search" size={18} color="var(--text-secondary)" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search user"
              className="orbia-body"
              style={{ flex: 1, color: 'var(--text-primary)' }}
            />
            {searchQuery && (
              <button type="button" onClick={() => setSearchQuery('')}>
                <OrbiaIcon name="Xmark" size={16} color="var(--text-secondary)" />
              </button>
            )}
          </div>

          <div style={{ height: '10px' }} />

          <div className="admin-filters">
            {['All', 'Verified', 'Admins', 'Disabled', 'Reported'].map((pill) => {
              const isSelected = activeFilter === pill;
              return (
                <button
                  key={pill}
                  type="button"
                  aria-pressed={isSelected}
                  className="orbia-caption-semibold"
                  onClick={() => {
                    OrbiaHaptics.lightTick();
                    setActiveFilter(pill);
                  }}
                >
                  {pill}
                </button>
              );
            })}
          </div>
        </div>

        <OrbiaInsetGroupedSection headerTitle={`${filteredUsers.length} ${filteredUsers.length === 1 ? 'User' : 'Users'}`}>
          {filteredUsers.length === 0 ? (
            <div className="orbia-footnote" style={{ padding: '16px', color: 'var(--text-secondary)' }}>
              No matching users found.
            </div>
          ) : (
            filteredUsers.map((user, idx) => {
              const isUserAdmin =
                state.adminUids?.[user.uid] === true;
              const isUserDisabled = Boolean(state.disabledUids?.[user.uid]);
              const isUserReported = reportedUserSet.has(user.uid);

              return (
                <React.Fragment key={user.uid}>
                  <div
                    onClick={() => {
                      OrbiaHaptics.lightTick();
                      onSelectUser(user.uid);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      minHeight: '58px',
                      padding: '9px 16px',
                      cursor: 'pointer'
                    }}
                  >
                    <OrbiaAvatar
                      name={user.name || user.username}
                      photoDataUrl={state.photos[user.uid]}
                      size={42}
                      isOnline={repository.isUserOnline(user.uid)}
                    />
                    <div style={{ marginLeft: '12px', flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center' }}>
                        <span
                          className="orbia-body-semibold"
                          style={{
                            color: isUserDisabled ? 'var(--text-secondary)' : 'var(--text-primary)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          {user.name || 'Orbia User'}
                        </span>
                        {(user.verified || user.badge) && (
                          <span style={{ marginLeft: '4px', display: 'flex' }}>
                            <OrbiaVerifiedBadge size={15} />
                          </span>
                        )}
                      </div>
                      <div
                        className="orbia-caption"
                        style={{
                          color: 'var(--text-secondary)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {user.username ? `@${user.username}` : ''}
                        {user.username && user.email ? ' · ' : ''}
                        {user.email || ''}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      {isUserAdmin && <StatusBadgePill text="Admin" color="var(--accent)" />}
                      {isUserDisabled && <StatusBadgePill text="Disabled" color="var(--danger)" />}
                      {isUserReported && <StatusBadgePill text="Reported" color="var(--warning)" />}
                      <OrbiaIcon name="ChevronRight" size={16} color="var(--text-secondary)" />
                    </div>
                  </div>
                  {idx < filteredUsers.length - 1 && <div className="orbia-hairline-divider" />}
                </React.Fragment>
              );
            })
          )}
        </OrbiaInsetGroupedSection>
      </div>
    </div>
  );
}

function AdminUserDetailScreen({ targetUid, repository, state, onBack }) {
  useEffect(() => {
    repository.watchUser(targetUid);
  }, [targetUid]);

  const user = state.users[targetUid] || { uid: targetUid, name: repository.displayNameOf(targetUid) };
  const isVerified = !!(user.verified || user.badge);
  const isUserAdmin =
    state.adminUids?.[targetUid] === true;
  const isDisabled = Boolean(state.disabledUids?.[targetUid]);
  const userReports = (state.adminReports || []).filter(
    (r) => r.peerUid === targetUid || r.targetId === targetUid
  );

  const [newUsernameInput, setNewUsernameInput] = useState(user.username || '');
  const [usernameFeedback, setUsernameFeedback] = useState(null);
  const [usernameFeedbackSuccess, setUsernameFeedbackSuccess] = useState(false);

  useEffect(() => {
    setNewUsernameInput(user.username || '');
  }, [user.username]);

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'var(--glass-surface)',
          padding: '10px 12px'
        }}
      >
        <button
          type="button"
          onClick={() => {
            OrbiaHaptics.lightTick();
            onBack();
          }}
          style={{ minHeight: '44px', padding: '0 6px', display: 'flex', alignItems: 'center', color: 'var(--accent)' }}
        >
          <OrbiaIcon name="ChevronLeft" size={24} color="var(--accent)" />
          <span className="orbia-body">Users</span>
        </button>
        <span className="orbia-headline">User Detail</span>
        <div style={{ width: '64px' }} />
      </div>

      <div className="orbia-full-divider" />

      <div className="orbia-scroll" style={{ flex: 1, paddingBottom: '44px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '20px 16px' }}>
          <OrbiaAvatar
            name={user.name || user.username}
            photoDataUrl={state.photos[targetUid]}
            size={88}
            isOnline={repository.isUserOnline(targetUid)}
          />
          <div style={{ height: '12px' }} />
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <span className="orbia-title">{user.name || 'Orbia User'}</span>
            {isVerified && (
              <span style={{ marginLeft: '6px', display: 'flex' }}>
                <OrbiaVerifiedBadge size={18} />
              </span>
            )}
          </div>
          {user.username && (
            <div className="orbia-subhead" style={{ color: 'var(--text-secondary)', marginTop: '2px' }}>
              @{user.username}
            </div>
          )}
          {user.email && (
            <div className="orbia-footnote" style={{ color: 'var(--text-secondary)', marginTop: '2px' }}>
              {user.email}
            </div>
          )}
        </div>

        <OrbiaInsetGroupedSection
          headerTitle="Verification & Moderation"
          footerText="Disabling an account immediately blocks sign-in and shows the Disabled Account notice."
          style={{ paddingBottom: '16px' }}
        >
          <OrbiaInsetGroupedRow
            title="Verified Badge"
            leading={<OrbiaVerifiedBadge size={18} />}
            trailing={
              <OrbiaIosSwitch
                checked={isVerified}
                onCheckedChange={(next) => repository.setUserVerifiedBadge(targetUid, next)}
              />
            }
          />
          <div className="orbia-hairline-divider" />
          <OrbiaInsetGroupedRow
            title="Admin Role"
            trailing={
              <OrbiaIosSwitch
                disabled={targetUid === state.currentUser.uid}
                checked={isUserAdmin}
                onCheckedChange={(next) => {
                  if (window.confirm(next ? 'Grant this user admin access?' : 'Remove admin access?')) {
                    repository.setUserAdminRole(targetUid, next);
                  }
                }}
              />
            }
          />
          <div className="orbia-hairline-divider" />
          <OrbiaInsetGroupedRow
            title="Disable Account"
            isDestructive={isDisabled}
            trailing={
              <OrbiaIosSwitch
                disabled={targetUid === state.currentUser.uid}
                checked={isDisabled}
                onCheckedChange={(next) => {
                  OrbiaHaptics.warningDestructive();
                  if (!next || window.confirm('Disable this account?')) repository.setUserDisabled(targetUid, next);
                }}
              />
            }
          />
        </OrbiaInsetGroupedSection>

        <OrbiaInsetGroupedSection
          headerTitle="Change @username Immediately"
          footerText="Admin override updates usernames/{u}, users/{uid}/username, and email lookup nodes while bypassing the 14-day cooldown."
          style={{ paddingBottom: '16px' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', padding: '12px 16px' }}>
            <span className="orbia-body-semibold" style={{ color: 'var(--text-secondary)' }}>
              @
            </span>
            <input
              type="text"
              value={newUsernameInput}
              onChange={(e) => {
                setNewUsernameInput(e.target.value.replace(/^@/, '').toLowerCase());
                setUsernameFeedback(null);
              }}
              placeholder="new_username"
              className="orbia-body"
              style={{ marginLeft: '4px', flex: 1, color: 'var(--text-primary)' }}
            />
            <button
              type="button"
              onClick={async () => {
                const res = await repository.updateUsernameWithCooldown(targetUid, newUsernameInput, true);
                if (res.ok) {
                  OrbiaHaptics.reactionSuccess();
                  setUsernameFeedbackSuccess(true);
                  setUsernameFeedback(`Updated to @${res.username}`);
                } else {
                  OrbiaHaptics.warningDestructive();
                  setUsernameFeedbackSuccess(false);
                  setUsernameFeedback(res.error);
                }
              }}
              className="orbia-caption-semibold"
              style={{
                borderRadius: '999px',
                background: 'var(--accent)',
                color: '#FFFFFF',
                padding: '7px 14px',
                marginLeft: '10px'
              }}
            >
              Update Now
            </button>
          </div>

          {usernameFeedback && (
            <>
              <div className="orbia-hairline-divider" />
              <div
                className="orbia-footnote"
                style={{
                  padding: '10px 16px',
                  color: usernameFeedbackSuccess ? 'var(--success)' : 'var(--danger)'
                }}
              >
                {usernameFeedback}
              </div>
            </>
          )}
        </OrbiaInsetGroupedSection>

        {userReports.length > 0 && (
          <OrbiaInsetGroupedSection headerTitle={`Reports Against User (${userReports.length})`}>
            {userReports.map((rep, idx) => (
              <React.Fragment key={rep.id}>
                <div style={{ padding: '12px 16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <StatusBadgePill text={rep.reason || 'Report'} color="var(--danger)" />
                    <span className="orbia-caption" style={{ color: 'var(--text-secondary)' }}>
                      {formatLastSeenText(rep.ts)}
                    </span>
                  </div>
                  <div className="orbia-subhead-medium" style={{ marginTop: '6px' }}>
                    Reported by {rep.reporterName || rep.reporterUn}
                  </div>
                  {rep.notes && (
                    <div className="orbia-footnote" style={{ color: 'var(--text-secondary)', marginTop: '2px' }}>
                      "{rep.notes}"
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => repository.dismissAdminReport(rep.id)}
                    className="orbia-caption-semibold"
                    style={{ color: 'var(--accent)', marginTop: '8px' }}
                  >
                    Dismiss Report
                  </button>
                </div>
                {idx < userReports.length - 1 && <div className="orbia-hairline-divider" />}
              </React.Fragment>
            ))}
          </OrbiaInsetGroupedSection>
        )}
      </div>
    </div>
  );
}

function AdminReportsScreen({ repository, state, onBack, onOpenReportedUser }) {
  const reports = state.adminReports || [];

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'var(--glass-surface)',
          padding: '10px 12px'
        }}
      >
        <button
          type="button"
          onClick={() => {
            OrbiaHaptics.lightTick();
            onBack();
          }}
          style={{ minHeight: '44px', padding: '0 6px', display: 'flex', alignItems: 'center', color: 'var(--accent)' }}
        >
          <OrbiaIcon name="ChevronLeft" size={24} color="var(--accent)" />
          <span className="orbia-body">Admin</span>
        </button>
        <span className="orbia-headline">Reports ({reports.length})</span>
        <div style={{ width: '64px' }} />
      </div>

      <div className="orbia-full-divider" />

      <div className="orbia-scroll" style={{ flex: 1, paddingTop: '14px', paddingBottom: '44px' }}>
        {reports.length === 0 ? (
          <OrbiaInsetGroupedSection>
            <div style={{ padding: '32px 16px', textAlign: 'center' }}>
              <div className="orbia-headline">No Open Reports</div>
              <div className="orbia-footnote" style={{ color: 'var(--text-secondary)', marginTop: '4px' }}>
                All moderation reports have been reviewed.
              </div>
            </div>
          </OrbiaInsetGroupedSection>
        ) : (
          reports.map((report) => {
            const targetUid = report.peerUid || report.targetId;
            const targetName = report.targetName || repository.displayNameOf(targetUid);
            return (
              <OrbiaInsetGroupedSection key={report.id}>
                <div style={{ padding: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    <OrbiaAvatar name={targetName} photoDataUrl={state.photos[targetUid]} size={42} />
                    <div style={{ marginLeft: '12px', flex: 1 }}>
                      <div className="orbia-body-semibold">{targetName}</div>
                      <div className="orbia-caption" style={{ color: 'var(--text-secondary)' }}>
                        Reported by {report.reporterName || `@${report.reporterUn}`} · {formatLastSeenText(report.ts)}
                      </div>
                    </div>
                    <StatusBadgePill text={report.reason || 'Report'} color="var(--danger)" />
                  </div>

                  {report.notes && (
                    <div className="orbia-subhead" style={{ marginTop: '10px' }}>
                      "{report.notes}"
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: '8px', marginTop: '14px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        OrbiaHaptics.lightTick();
                        repository.dismissAdminReport(report.id);
                      }}
                      className="orbia-caption-semibold"
                      style={{
                        flex: 1,
                        borderRadius: '12px',
                        background: 'var(--raised-surface)',
                        padding: '9px 0',
                        color: 'var(--text-primary)'
                      }}
                    >
                      Dismiss
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        OrbiaHaptics.warningDestructive();
                        if (!targetUid || !window.confirm('Disable this account and close the report?')) return;
                        if (!await repository.setUserDisabled(targetUid, true)) return;
                        await repository.dismissAdminReport(report.id);
                      }}
                      className="orbia-caption-semibold"
                      style={{
                        flex: 1,
                        borderRadius: '12px',
                        background: 'rgba(255, 69, 58, 0.16)',
                        padding: '9px 0',
                        color: 'var(--danger)'
                      }}
                    >
                      Disable User
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        OrbiaHaptics.lightTick();
                        if (targetUid) onOpenReportedUser(targetUid);
                      }}
                      className="orbia-caption-semibold"
                      style={{
                        flex: 1,
                        borderRadius: '12px',
                        background: 'rgba(10, 132, 255, 0.16)',
                        padding: '9px 0',
                        color: 'var(--accent)'
                      }}
                    >
                      Open User
                    </button>
                  </div>
                </div>
              </OrbiaInsetGroupedSection>
            );
          })
        )}
      </div>
    </div>
  );
}

function AdminAppUpdateSheet({ repository, state, onDismiss }) {
  const existingUpdate = state.appUpdate;
  const [versionCodeStr, setVersionCodeStr] = useState(String(existingUpdate?.versionCode || 14));
  const [versionName, setVersionName] = useState(existingUpdate?.versionName || '2.1.0');
  const [apkUrl, setApkUrl] = useState(existingUpdate?.apkUrl || '');
  const [notes, setNotes] = useState(existingUpdate?.notes || '');
  const [forceUpdate, setForceUpdate] = useState(Boolean(existingUpdate?.force));
  const [errorMsg, setErrorMsg] = useState(null);

  return (
    <OrbiaSheetModal onDismiss={onDismiss}>
      <div style={{ padding: '14px 18px 22px 18px', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button type="button" onClick={onDismiss} className="orbia-body" style={{ color: 'var(--accent)' }}>
            Cancel
          </button>
          <span className="orbia-headline">App Update</span>
          <button
            type="button"
            onClick={async () => {
              const code = parseInt(versionCodeStr.trim(), 10);
              if (!code || code <= 0) {
                setErrorMsg('Enter a valid numeric version code.');
                return;
              }
              if (!versionName.trim() || !/^https:\/\/[^\s/]+/i.test(apkUrl.trim())) {
                setErrorMsg('Enter a version name and a valid https:// APK URL.');
                return;
              }
              OrbiaHaptics.reactionSuccess();
              if (await repository.publishAppUpdate(code, versionName.trim(), apkUrl.trim(), notes.trim(), forceUpdate)) onDismiss();
            }}
            className="orbia-body-semibold"
            style={{ color: 'var(--accent)' }}
          >
            Publish
          </button>
        </div>

        <div style={{ height: '16px' }} />

        <OrbiaInsetGroupedSection headerTitle="Release Metadata (RTDB /appUpdate)" style={{ padding: 0 }}>
          <AdminFormFieldRow
            label="Version Code"
            value={versionCodeStr}
            placeholder="e.g. 14"
            onChange={(v) => {
              setVersionCodeStr(v);
              setErrorMsg(null);
            }}
          />
          <div className="orbia-hairline-divider" />
          <AdminFormFieldRow
            label="Version Name"
            value={versionName}
            placeholder="e.g. 2.1.0"
            onChange={(v) => {
              setVersionName(v);
              setErrorMsg(null);
            }}
          />
          <div className="orbia-hairline-divider" />
          <AdminFormFieldRow
            label="APK URL"
            value={apkUrl}
            placeholder="https://…/orbia-release.apk"
            onChange={(v) => {
              setApkUrl(v);
              setErrorMsg(null);
            }}
          />
          <div className="orbia-hairline-divider" />
          <AdminFormFieldRow
            label="Release Notes"
            value={notes}
            placeholder="What's new in this update…"
            onChange={(v) => {
              setNotes(v);
              setErrorMsg(null);
            }}
          />
          <div className="orbia-hairline-divider" />
          <OrbiaInsetGroupedRow
            title="Force Update"
            trailing={<OrbiaIosSwitch checked={forceUpdate} onCheckedChange={setForceUpdate} />}
          />
        </OrbiaInsetGroupedSection>

        {errorMsg && (
          <div className="orbia-footnote" style={{ color: 'var(--danger)', marginTop: '10px' }}>
            {errorMsg}
          </div>
        )}

        {existingUpdate && (
          <div style={{ marginTop: '14px' }}>
            <OrbiaInsetGroupedSection style={{ padding: 0 }}>
              <OrbiaInsetGroupedRow
                title="Clear Active App Update"
                isDestructive={true}
                onClick={async () => {
                  OrbiaHaptics.warningDestructive();
                  if (await repository.clearAppUpdate()) onDismiss();
                }}
              />
            </OrbiaInsetGroupedSection>
          </div>
        )}
      </div>
    </OrbiaSheetModal>
  );
}

function AdminFormFieldRow({ label, value, placeholder, onChange }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', minHeight: '48px', padding: '10px 16px' }}>
      <span className="orbia-body" style={{ width: '118px', flexShrink: 0 }}>
        {label}
      </span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="orbia-body"
        style={{ flex: 1, color: 'var(--text-primary)' }}
      />
    </div>
  );
}

export function DisabledAccountScreen({ onSignOut }) {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: 'var(--grouped-bg)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0 24px'
      }}
    >
      <div className="orbia-grouped-card" style={{ maxWidth: '420px', padding: '32px 24px', textAlign: 'center' }}>
        <div
          style={{
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            background: 'rgba(255, 69, 58, 0.15)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '18px'
          }}
        >
          <OrbiaIcon name="Flag" size={28} color="var(--danger)" />
        </div>

        <div className="orbia-title">Account Disabled</div>
        <div className="orbia-body" style={{ color: 'var(--text-secondary)', marginTop: '8px' }}>
          Your Orbia account has been disabled by an administrator due to a policy violation or security review.
        </div>

        <button
          type="button"
          onClick={() => {
            OrbiaHaptics.warningDestructive();
            onSignOut();
          }}
          className="orbia-headline"
          style={{
            marginTop: '26px',
            width: '100%',
            borderRadius: '12px',
            background: 'var(--danger)',
            color: '#FFFFFF',
            padding: '13px 0'
          }}
        >
          Sign Out
        </button>
      </div>
    </div>
  );
}

export function ForceAppUpdateModal({ updateInfo }) {
  return (
    <div
      className="orbia-overlay-backdrop"
      style={{ background: 'rgba(0,0,0,0.72)', justifyContent: 'center', padding: '0 28px' }}
    >
      <div className="orbia-grouped-card" style={{ maxWidth: '380px', padding: '24px', textAlign: 'center' }}>
        <div className="orbia-title">Update Required</div>
        <div className="orbia-subhead-medium" style={{ color: 'var(--accent)', marginTop: '6px' }}>
          Orbia v{updateInfo.versionName} is required to continue.
        </div>
        {updateInfo.notes && (
          <div className="orbia-footnote" style={{ color: 'var(--text-secondary)', marginTop: '10px' }}>
            {updateInfo.notes}
          </div>
        )}
        <a
          href={updateInfo.apkUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="orbia-headline"
          style={{
            marginTop: '20px',
            display: 'block',
            width: '100%',
            borderRadius: '12px',
            background: 'var(--accent)',
            color: '#FFFFFF',
            padding: '12px 0',
            textDecoration: 'none'
          }}
        >
          Download Update
        </a>
      </div>
    </div>
  );
}

function StatusBadgePill({ text, color }) {
  return (
    <span
      className="orbia-caption-semibold"
      style={{
        borderRadius: '999px',
        padding: '3px 8px',
        background: 'rgba(142, 142, 147, 0.16)',
        color
      }}
    >
      {text}
    </span>
  );
}
