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
  formatLastSeenText
} from './OrbiaUiKit.jsx';

/* ═══════════════════════════════════════════════════════════════════════════
   1. DETAILS SCREEN (Exact 1:1 port of DetailsScreen.kt — Section 8)
   ═══════════════════════════════════════════════════════════════════════════ */

const WallpaperSwatchOptions = [
  { id: 'none', label: 'Default', topColor: '#1C1C1E', bottomColor: '#000000' },
  { id: 'aurora', label: 'Aurora', topColor: '#0F2547', bottomColor: '#06101E' },
  { id: 'emerald', label: 'Emerald', topColor: '#0D2E22', bottomColor: '#05140E' },
  { id: 'sakura', label: 'Sakura', topColor: '#33142A', bottomColor: '#140710' },
  { id: 'sunset', label: 'Sunset', topColor: '#381D10', bottomColor: '#170B05' }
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
  const displayName = repository.displayNameOf(peerId);
  const avatarDataUrl = state.photos[peerId] || groupInfo?.photo;
  const username = isGroup ? groupInfo?.username || '' : peerProfile?.username || '';
  const isVerified = !isGroup && !!(peerProfile?.verified || peerProfile?.badge);
  const isMuted = state.userChats[peerId]?.muted === true;
  const isBlocked = !!state.blocked[peerId];
  const isFriend = !!state.contacts[peerId];
  const hasIncomingRequest = !!state.incomingRequests[peerId];
  const activeWallpaperId = state.chatWallpapers[peerId] || state.chatWallpapers['default'] || 'aurora';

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
          .forEach((u) => out.push(u));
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
                if (avatarDataUrl) onOpenPhotoViewer(avatarDataUrl);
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
                        cursor: 'pointer'
                      }}
                    >
                      <div
                        style={{
                          width: '58px',
                          height: '78px',
                          borderRadius: '12px',
                          background: `linear-gradient(180deg, ${opt.topColor} 0%, ${opt.bottomColor} 100%)`,
                          border: isSelected ? '2.5px solid var(--accent)' : '0.5px solid var(--separator)'
                        }}
                      />
                      <span
                        className="orbia-caption"
                        style={{
                          marginTop: '4px',
                          color: isSelected ? 'var(--accent)' : 'var(--text-secondary)'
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
                {sharedPhotos.map((photoUrl, idx) => (
                  <div
                    key={idx}
                    onClick={() => onOpenPhotoViewer(photoUrl)}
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
  const myUserRecord = state.users?.[myUid] || {};
  const myName =
    state.currentUser?.name ||
    myUserRecord.name ||
    state.currentUser?.displayName ||
    'Stealth User';
  const myUsername =
    state.currentUser?.username ||
    myUserRecord.username ||
    myUserRecord.un ||
    '';
  const myEmail =
    state.currentUser?.email ||
    myUserRecord.email ||
    '';
  const myPhoto = state.photos?.[myUid] || state.currentUser?.photoDataUrl || null;
  const myVerified = Boolean(
    state.currentUser?.verified ||
      state.currentUser?.badge ||
      myUserRecord.verified ||
      myUserRecord.badge
  );
  const defaultWallpaper = state.chatWallpapers?.['default'] || 'aurora';

  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [showPhotoActionSheet, setShowPhotoActionSheet] = useState(false);
  const [showWallpaperRowPicker, setShowWallpaperRowPicker] = useState(false);
  const [showLastSeenSheet, setShowLastSeenSheet] = useState(false);
  const [showPhotoVisibilitySheet, setShowPhotoVisibilitySheet] = useState(false);
  const [showBlockedContactsModal, setShowBlockedContactsModal] = useState(false);
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);
  const [showDeleteAccountConfirm, setShowDeleteAccountConfirm] = useState(false);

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

  return (
    <OrbiaSheetModal onDismiss={onDismiss} fullHeight={true}>
      {/* Top Sheet Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 18px'
        }}
      >
        <div style={{ width: '48px' }} />
        <span className="orbia-headline">Settings</span>
        <button
          type="button"
          onClick={() => {
            OrbiaHaptics.lightTick();
            onDismiss();
          }}
          className="orbia-body-semibold"
          style={{ color: 'var(--accent)' }}
        >
          Done
        </button>
      </div>

      <div className="orbia-scroll" style={{ flex: 1, paddingBottom: '44px' }}>
        {/* Top Card: My 72dp Avatar, Display Name, @username, Verified Badge & Edit Button */}
        <OrbiaInsetGroupedSection style={{ paddingTop: '6px', paddingBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', padding: '14px 16px' }}>
            <div style={{ position: 'relative', display: 'inline-flex' }}>
              <OrbiaAvatar
                name={myName}
                photoDataUrl={myPhoto}
                size={72}
                isOnline={true}
                onClick={() => {
                  OrbiaHaptics.lightTick();
                  setShowPhotoActionSheet(true);
                }}
              />
              <button
                type="button"
                onClick={() => setShowPhotoActionSheet(true)}
                style={{
                  position: 'absolute',
                  right: 0,
                  bottom: 0,
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  background: 'var(--accent)',
                  border: '2px solid var(--grouped-surface)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <OrbiaIcon name="Camera" size={12} color="#FFFFFF" />
              </button>
            </div>

            <div style={{ marginLeft: '14px', flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <span
                  className="orbia-title"
                  style={{ fontSize: '20px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                >
                  {myName}
                </span>
                {myVerified && (
                  <span style={{ marginLeft: '5px', display: 'flex' }}>
                    <OrbiaVerifiedBadge size={16} />
                  </span>
                )}
              </div>
              {myUsername && (
                <div className="orbia-subhead" style={{ color: 'var(--text-secondary)' }}>
                  @{myUsername}
                </div>
              )}
              {myEmail && (
                <div className="orbia-caption" style={{ color: 'var(--text-secondary)' }}>
                  {myEmail}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                OrbiaHaptics.lightTick();
                setShowEditProfileModal(true);
              }}
              className="orbia-subhead-medium"
              style={{
                borderRadius: '999px',
                background: 'var(--raised-surface)',
                color: 'var(--accent)',
                padding: '7px 14px'
              }}
            >
              Edit
            </button>
          </div>
        </OrbiaInsetGroupedSection>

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
                        cursor: 'pointer'
                      }}
                    >
                      <div
                        style={{
                          width: '54px',
                          height: '72px',
                          borderRadius: '12px',
                          background: `linear-gradient(180deg, ${opt.topColor} 0%, ${opt.bottomColor} 100%)`,
                          border: selected ? '2px solid var(--accent)' : '0.5px solid var(--separator)'
                        }}
                      />
                      <span
                        className="orbia-caption"
                        style={{
                          marginTop: '4px',
                          color: selected ? 'var(--accent)' : 'var(--text-secondary)'
                        }}
                      >
                        {opt.label}
                      </span>
                    </div>
                  );
                })}
                {/* Custom Photo Wallpaper Option (SettingsSheet.kt L409-L445) */}
                {(() => {
                  const isCustomSelected = defaultWallpaper.startsWith('data:image');
                  return (
                    <div
                      onClick={() => {
                        OrbiaHaptics.lightTick();
                        onPickProfilePhoto?.((dataUrl) => {
                          if (dataUrl) repository.setChatWallpaper('default', dataUrl);
                        });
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
                          width: '54px',
                          height: '72px',
                          borderRadius: '12px',
                          overflow: 'hidden',
                          position: 'relative',
                          background: 'var(--raised-surface)',
                          border: isCustomSelected
                            ? '2px solid var(--accent)'
                            : '0.5px solid var(--separator)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        {isCustomSelected ? (
                          <OrbiaChatWallpaper wallpaperId={defaultWallpaper} />
                        ) : (
                          <OrbiaIcon name="Camera" size={22} color="var(--text-secondary)" />
                        )}
                      </div>
                      <span
                        className="orbia-caption"
                        style={{
                          marginTop: '4px',
                          color: isCustomSelected ? 'var(--accent)' : 'var(--text-secondary)'
                        }}
                      >
                        Photo
                      </span>
                    </div>
                  );
                })()}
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
          <OrbiaInsetGroupedRow
            title="Last Seen"
            valueText={formatVisibilityLabel(state.privacySettings?.lastSeenVisibility)}
            showChevron={true}
            onClick={() => setShowLastSeenSheet(true)}
          />
          <div className="orbia-hairline-divider" />
          <OrbiaInsetGroupedRow
            title="Profile Photo"
            valueText={formatVisibilityLabel(state.privacySettings?.photoVisibility)}
            showChevron={true}
            onClick={() => setShowPhotoVisibilitySheet(true)}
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

        {/* Section 5: Account */}
        <OrbiaInsetGroupedSection headerTitle="Account">
          <OrbiaInsetGroupedRow
            title="Sign Out"
            isDestructive={true}
            onClick={() => {
              OrbiaHaptics.warningDestructive();
              setShowSignOutConfirm(true);
            }}
          />
          <div className="orbia-hairline-divider" />
          <OrbiaInsetGroupedRow
            title="Delete Account"
            isDestructive={true}
            onClick={() => {
              OrbiaHaptics.warningDestructive();
              setShowDeleteAccountConfirm(true);
            }}
          />
        </OrbiaInsetGroupedSection>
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
                  : 'Usernames must be 3–20 lowercase letters, numbers, dots, or underscores.'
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

            {statusError && (
              <div className="orbia-footnote" style={{ color: 'var(--danger)', marginTop: '10px' }}>
                {statusError}
              </div>
            )}
          </div>
        </OrbiaSheetModal>
      )}

      {/* Last Seen Visibility Sheet */}
      {showLastSeenSheet && (
        <OrbiaActionSheet
          title="Who Can See My Last Seen"
          actions={[
            {
              label: 'Everyone',
              onClick: () =>
                repository.updatePrivacySettings({
                  ...state.privacySettings,
                  lastSeenVisibility: 'everyone'
                })
            },
            {
              label: 'My Contacts',
              onClick: () =>
                repository.updatePrivacySettings({
                  ...state.privacySettings,
                  lastSeenVisibility: 'contacts'
                })
            },
            {
              label: 'Nobody',
              onClick: () =>
                repository.updatePrivacySettings({
                  ...state.privacySettings,
                  lastSeenVisibility: 'only_me'
                })
            }
          ]}
          onDismiss={() => setShowLastSeenSheet(false)}
        />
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

export function FullScreenCallOverlay({
  session,
  peerName,
  peerPhotoDataUrl,
  isVerified,
  callManager,
  onAccept,
  onDecline,
  onEnd,
  onOpenChat,
  onMinimize,
  onRedial
}) {
  useEffect(() => {
    if (!session.isOutgoing && session.phase === 'RingingIn') {
      OrbiaSounds.startIncomingRingtone();
    } else {
      OrbiaSounds.stopIncomingRingtone();
    }
    return () => {
      OrbiaSounds.stopIncomingRingtone();
    };
  }, [session.phase, session.isOutgoing]);

  const isIncomingRinging = !session.isOutgoing && session.phase === 'RingingIn';
  const isOutgoingRingingOrNoAnswer =
    session.isOutgoing &&
    (session.phase === 'RingingOut' ||
      (session.phase === 'Connecting' && session.durationSec === 0) ||
      (session.phase === 'Ended' && session.endReason === 'MISSED'));

  if (isIncomingRinging) {
    return (
      <IncomingCallScreen
        peerName={peerName}
        peerPhotoDataUrl={peerPhotoDataUrl}
        isVerified={isVerified}
        isVideo={session.isVideo}
        onAccept={() => {
          OrbiaHaptics.reactionSuccess();
          OrbiaSounds.stopIncomingRingtone();
          onAccept();
        }}
        onDecline={(quickReply) => {
          OrbiaHaptics.warningDestructive();
          OrbiaSounds.stopIncomingRingtone();
          onDecline(quickReply);
        }}
      />
    );
  }

  if (isOutgoingRingingOrNoAnswer && !session.isVideo) {
    return (
      <OutgoingCallScreen
        session={session}
        peerName={peerName}
        peerPhotoDataUrl={peerPhotoDataUrl}
        isVerified={isVerified}
        callManager={callManager}
        onEnd={() => {
          OrbiaHaptics.warningDestructive();
          onEnd();
        }}
        onCallAgain={() => {
          OrbiaHaptics.lightTick();
          onRedial(session.isVideo);
        }}
        onMessageInstead={() => {
          OrbiaHaptics.lightTick();
          onEnd();
          onOpenChat(session.peerUid);
        }}
      />
    );
  }

  if (session.isVideo) {
    return (
      <VideoCallScreen
        session={session}
        peerName={peerName}
        peerPhotoDataUrl={peerPhotoDataUrl}
        isVerified={isVerified}
        callManager={callManager}
        onEnd={() => {
          OrbiaHaptics.warningDestructive();
          onEnd();
        }}
        onMinimize={() => {
          OrbiaHaptics.lightTick();
          onMinimize();
        }}
        onOpenChat={() => {
          OrbiaHaptics.lightTick();
          onOpenChat(session.peerUid);
        }}
      />
    );
  }

  return (
    <AudioCallScreen
      session={session}
      peerName={peerName}
      peerPhotoDataUrl={peerPhotoDataUrl}
      isVerified={isVerified}
      callManager={callManager}
      onEnd={() => {
        OrbiaHaptics.warningDestructive();
        onEnd();
      }}
      onMinimize={() => {
        OrbiaHaptics.lightTick();
        onMinimize();
      }}
      onOpenChat={() => {
        OrbiaHaptics.lightTick();
        onOpenChat(session.peerUid);
      }}
    />
  );
}

function IncomingCallScreen({ peerName, peerPhotoDataUrl, isVerified, isVideo, onAccept, onDecline }) {
  const [showRemindSheet, setShowRemindSheet] = useState(false);
  const [showQuickMessageSheet, setShowQuickMessageSheet] = useState(false);

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 990, background: '#000000', overflow: 'hidden' }}>
      {peerPhotoDataUrl ? (
        <>
          <img
            src={peerPhotoDataUrl}
            alt=""
            style={{
              position: 'absolute',
              inset: '-25px',
              width: 'calc(100% + 50px)',
              height: 'calc(100% + 50px)',
              objectFit: 'cover',
              filter: 'blur(42px)'
            }}
          />
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.64)' }} />
        </>
      ) : (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(180deg, #1A2238 0%, #0A0D18 50%, #000000 100%)'
          }}
        />
      )}

      <div
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          height: '100%',
          maxWidth: '480px',
          margin: '0 auto',
          padding: '58px 32px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <OrbiaAvatar name={peerName} photoDataUrl={peerPhotoDataUrl} size={96} />
          <div style={{ height: '16px' }} />
          <div className="orbia-subhead" style={{ color: 'rgba(255,255,255,0.72)' }}>
            {isVideo ? 'Orbia Video' : 'Orbia Audio'}
          </div>
          <div style={{ height: '4px' }} />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span className="orbia-large-title" style={{ color: '#FFFFFF', textAlign: 'center' }}>
              {peerName}
            </span>
            {isVerified && (
              <span style={{ marginLeft: '6px', display: 'flex' }}>
                <OrbiaVerifiedBadge size={20} />
              </span>
            )}
          </div>
        </div>

        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div
            style={{
              width: '100%',
              padding: '0 22px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}
          >
            <SmallIncomingActionColumn
              icon="RemindAlarm"
              label="Remind Me"
              onClick={() => setShowRemindSheet(true)}
            />
            <SmallIncomingActionColumn
              icon="MessageBubble"
              label="Message"
              onClick={() => setShowQuickMessageSheet(true)}
            />
          </div>

          <div style={{ height: '34px' }} />

          <div
            style={{
              width: '100%',
              padding: '0 16px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <button
                type="button"
                onClick={() => onDecline(null)}
                style={{
                  width: '72px',
                  height: '72px',
                  borderRadius: '50%',
                  background: '#FF453A',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <OrbiaIcon name="PhoneHangup" size={30} color="#FFFFFF" />
              </button>
              <span className="orbia-subhead" style={{ color: '#FFFFFF', marginTop: '8px' }}>
                Decline
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <button
                type="button"
                onClick={onAccept}
                style={{
                  width: '72px',
                  height: '72px',
                  borderRadius: '50%',
                  background: '#30D158',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <OrbiaIcon name={isVideo ? 'Video' : 'Phone'} size={30} color="#FFFFFF" />
              </button>
              <span className="orbia-subhead" style={{ color: '#FFFFFF', marginTop: '8px' }}>
                Accept
              </span>
            </div>
          </div>
        </div>
      </div>

      {showRemindSheet && (
        <OrbiaActionSheet
          title={`Remind Me to Call Back ${peerName}`}
          actions={[
            {
              label: 'In 15 Minutes',
              onClick: () => onDecline("Can't talk right now — I'll call you back in 15 minutes.")
            },
            {
              label: 'In 1 Hour',
              onClick: () => onDecline("Can't talk right now — I'll call you back in an hour.")
            },
            {
              label: 'Later Today',
              onClick: () => onDecline("Can't talk right now — I'll call you back later today.")
            }
          ]}
          onDismiss={() => setShowRemindSheet(false)}
        />
      )}

      {showQuickMessageSheet && (
        <OrbiaActionSheet
          title="Respond with a Text"
          actions={[
            { label: "Can't talk right now.", onClick: () => onDecline("Can't talk right now.") },
            { label: "I'm on my way!", onClick: () => onDecline("I'm on my way!") },
            { label: 'Can I call you later?', onClick: () => onDecline('Can I call you later?') }
          ]}
          onDismiss={() => setShowQuickMessageSheet(false)}
        />
      )}
    </div>
  );
}

function SmallIncomingActionColumn({ icon, label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}
    >
      <div
        style={{
          width: '44px',
          height: '44px',
          borderRadius: '50%',
          background: 'rgba(255,255,255,0.14)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        <OrbiaIcon name={icon} size={21} color="#FFFFFF" />
      </div>
      <span className="orbia-caption" style={{ color: 'rgba(255,255,255,0.9)', marginTop: '6px' }}>
        {label}
      </span>
    </button>
  );
}

function OutgoingCallScreen({
  session,
  peerName,
  peerPhotoDataUrl,
  isVerified,
  callManager,
  onEnd,
  onCallAgain,
  onMessageInstead
}) {
  const [timedOut45s, setTimedOut45s] = useState(false);

  useEffect(() => {
    setTimedOut45s(false);
    const t = setTimeout(() => {
      if (session.phase === 'RingingOut') setTimedOut45s(true);
    }, 45000);
    return () => clearTimeout(t);
  }, [session.callId]);

  const isNoAnswer = timedOut45s || (session.phase === 'Ended' && session.endReason === 'MISSED');

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 990, background: '#000000', overflow: 'hidden' }}>
      {peerPhotoDataUrl ? (
        <>
          <img
            src={peerPhotoDataUrl}
            alt=""
            style={{
              position: 'absolute',
              inset: '-25px',
              width: 'calc(100% + 50px)',
              height: 'calc(100% + 50px)',
              objectFit: 'cover',
              filter: 'blur(42px)'
            }}
          />
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.65)' }} />
        </>
      ) : (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(180deg, #1E3A8A 0%, #090D16 50%, #000000 100%)'
          }}
        />
      )}

      <div
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          height: '100%',
          maxWidth: '480px',
          margin: '0 auto',
          padding: '56px 28px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}
      >
        <div style={{ height: '8px' }} />

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {!isNoAnswer && (
              <div
                style={{
                  position: 'absolute',
                  width: '128px',
                  height: '128px',
                  borderRadius: '50%',
                  border: '2.5px solid #FFFFFF',
                  animation: 'orbiaOutgoingCallRing 1.5s cubic-bezier(0.4, 0, 0.2, 1) infinite'
                }}
              />
            )}
            <OrbiaAvatar name={peerName} photoDataUrl={peerPhotoDataUrl} size={120} />
          </div>

          <div style={{ height: '20px' }} />

          <div style={{ display: 'flex', alignItems: 'center' }}>
            <span className="orbia-large-title" style={{ color: '#FFFFFF' }}>
              {peerName}
            </span>
            {isVerified && (
              <span style={{ marginLeft: '6px', display: 'flex' }}>
                <OrbiaVerifiedBadge size={20} />
              </span>
            )}
          </div>

          <div
            className="orbia-body"
            style={{
              marginTop: '6px',
              color: isNoAnswer ? '#FF453A' : 'rgba(255,255,255,0.78)'
            }}
          >
            {isNoAnswer ? 'No Answer' : 'Calling…'}
          </div>
        </div>

        {isNoAnswer ? (
          <div style={{ width: '100%', display: 'flex', justifyContent: 'space-evenly', alignItems: 'center' }}>
            <CallGridCircleButton icon="MessageBubble" label="Message" isActive={false} onClick={onMessageInstead} />
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <button
                type="button"
                onClick={onCallAgain}
                style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '50%',
                  background: '#30D158',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <OrbiaIcon name="Phone" size={26} color="#FFFFFF" />
              </button>
              <span className="orbia-caption" style={{ color: '#FFFFFF', marginTop: '8px' }}>
                Call Again
              </span>
            </div>
            <CallGridCircleButton icon="Xmark" label="Cancel" isActive={false} onClick={onEnd} />
          </div>
        ) : (
          <div style={{ width: '100%', display: 'flex', justifyContent: 'space-evenly', alignItems: 'center' }}>
            <CallGridCircleButton
              icon={session.isMicMuted ? 'MicSlash' : 'Mic'}
              label="Mute"
              isActive={session.isMicMuted}
              onClick={() => callManager.toggleMicMute()}
            />
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <button
                type="button"
                onClick={onEnd}
                style={{
                  width: '72px',
                  height: '72px',
                  borderRadius: '50%',
                  background: '#FF453A',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <OrbiaIcon name="PhoneHangup" size={30} color="#FFFFFF" />
              </button>
              <span className="orbia-caption" style={{ color: '#FFFFFF', marginTop: '6px' }}>
                End
              </span>
            </div>
            <CallGridCircleButton
              icon="SpeakerWave"
              label="Speaker"
              isActive={session.isSpeakerOn}
              onClick={() => callManager.toggleSpeakerphone()}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function AudioCallScreen({
  session,
  peerName,
  peerPhotoDataUrl,
  isVerified,
  callManager,
  onEnd,
  onMinimize,
  onOpenChat
}) {
  const [showDtmfKeypad, setShowDtmfKeypad] = useState(false);
  const [dtmfDigits, setDtmfDigits] = useState('');
  const [infoBanner, setInfoBanner] = useState(null);

  const topHue = useMemo(() => {
    let h = 0;
    for (let i = 0; i < (peerName || '').length; i++) h = (h * 31 + peerName.charCodeAt(i)) | 0;
    const hues = ['#1E3A8A', '#311042', '#064E3B', '#4C1D95'];
    return hues[Math.abs(h) % hues.length];
  }, [peerName]);

  const statusLine =
    session.phase === 'RingingOut'
      ? 'Calling…'
      : session.phase === 'Connecting'
      ? 'Connecting…'
      : session.phase === 'Reconnecting'
      ? 'Reconnecting…'
      : session.phase === 'Connected'
      ? formatCallDurationTabular(session.durationSec)
      : 'Orbia Audio';

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 990,
        background: `linear-gradient(180deg, ${topHue} 0%, #090D16 55%, #000000 100%)`
      }}
    >
      <div
        style={{
          width: '100%',
          height: '100%',
          maxWidth: '480px',
          margin: '0 auto',
          padding: '46px 24px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}
      >
        {/* Top Row: Minimize Chevron */}
        <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <OrbiaGlassCircleButton icon="ChevronDown" contentDescription="Minimize Call" size={38} tint="#FFFFFF" onClick={onMinimize} />
          {infoBanner ? (
            <div
              className="orbia-glass-surface orbia-caption-semibold"
              style={{ borderRadius: '999px', padding: '6px 14px', color: '#FFFFFF' }}
            >
              {infoBanner}
            </div>
          ) : (
            <div style={{ width: '38px' }} />
          )}
          <div style={{ width: '38px' }} />
        </div>

        {/* Hero Caller Avatar, Large Name & Tabular Timer */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <OrbiaAvatar name={peerName} photoDataUrl={peerPhotoDataUrl} size={112} />
          <div style={{ height: '16px' }} />
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <span className="orbia-large-title" style={{ color: '#FFFFFF' }}>
              {peerName}
            </span>
            {isVerified && (
              <span style={{ marginLeft: '6px', display: 'flex' }}>
                <OrbiaVerifiedBadge size={20} />
              </span>
            )}
          </div>
          <div className="orbia-tabular-timer" style={{ color: 'rgba(255,255,255,0.84)', marginTop: '6px' }}>
            {showDtmfKeypad && dtmfDigits ? dtmfDigits : statusLine}
          </div>
        </div>

        {/* 3x2 Glass Grid of 64dp Round Buttons + 72dp Red End Button */}
        <div
          style={{
            width: '100%',
            borderRadius: '28px',
            background: 'rgba(255,255,255,0.11)',
            border: '0.5px solid rgba(255,255,255,0.18)',
            padding: '22px 20px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center'
          }}
        >
          {showDtmfKeypad ? (
            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
              {[
                ['1', '2', '3'],
                ['4', '5', '6'],
                ['7', '8', '9'],
                ['*', '0', '#']
              ].map((row, rIdx) => (
                <div key={rIdx} style={{ width: '100%', display: 'flex', justifyContent: 'space-evenly' }}>
                  {row.map((digit) => (
                    <button
                      key={digit}
                      type="button"
                      onClick={() => {
                        OrbiaHaptics.lightTick();
                        setDtmfDigits((d) => d + digit);
                      }}
                      style={{
                        width: '56px',
                        height: '56px',
                        borderRadius: '50%',
                        background: 'rgba(255,255,255,0.16)',
                        color: '#FFFFFF',
                        fontSize: '22px',
                        fontWeight: 600
                      }}
                    >
                      {digit}
                    </button>
                  ))}
                </div>
              ))}
              <button
                type="button"
                onClick={() => setShowDtmfKeypad(false)}
                className="orbia-subhead-medium"
                style={{ color: '#FFFFFF', marginTop: '4px' }}
              >
                Hide Keypad
              </button>
            </div>
          ) : (
            <>
              <div style={{ width: '100%', display: 'flex', justifyContent: 'space-evenly' }}>
                <CallGridCircleButton
                  icon={session.isMicMuted ? 'MicSlash' : 'Mic'}
                  label="Mute"
                  isActive={session.isMicMuted}
                  onClick={() => callManager.toggleMicMute()}
                />
                <CallGridCircleButton
                  icon="KeypadDots"
                  label="Keypad"
                  isActive={showDtmfKeypad}
                  onClick={() => setShowDtmfKeypad(true)}
                />
                <CallGridCircleButton
                  icon="SpeakerWave"
                  label="Speaker"
                  isActive={session.isSpeakerOn}
                  onClick={() => callManager.toggleSpeakerphone()}
                />
              </div>

              <div style={{ height: '18px' }} />

              <div style={{ width: '100%', display: 'flex', justifyContent: 'space-evenly' }}>
                <CallGridCircleButton
                  icon="PersonAdd"
                  label="Add"
                  isActive={false}
                  onClick={() => setInfoBanner('End-to-end 1:1 call active')}
                />
                <CallGridCircleButton
                  icon="Video"
                  label="Video"
                  isActive={session.isCameraEnabled && session.isVideo}
                  onClick={() => callManager.toggleCameraEnabled()}
                />
                <CallGridCircleButton icon="MessageBubble" label="Chat" isActive={false} onClick={onOpenChat} />
              </div>
            </>
          )}

          <div style={{ height: '22px' }} />

          <button
            type="button"
            onClick={onEnd}
            style={{
              width: '72px',
              height: '72px',
              borderRadius: '50%',
              background: '#FF453A',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <OrbiaIcon name="PhoneHangup" size={30} color="#FFFFFF" />
          </button>
        </div>
      </div>
    </div>
  );
}

function VideoCallScreen({
  session,
  peerName,
  peerPhotoDataUrl,
  isVerified,
  callManager,
  onEnd,
  onMinimize,
  onOpenChat
}) {
  const [controlsVisible, setControlsVisible] = useState(true);
  const remoteVideoRef = useRef(null);
  const localVideoRef = useRef(null);
  const [pipCorner, setPipCorner] = useState('top-right'); // top-left | top-right | bottom-left | bottom-right

  useEffect(() => {
    if (controlsVisible && session.phase === 'Connected') {
      const t = setTimeout(() => setControlsVisible(false), 3000);
      return () => clearTimeout(t);
    }
  }, [controlsVisible, session.phase]);

  useEffect(() => {
    if (remoteVideoRef.current && callManager.remoteStream) {
      remoteVideoRef.current.srcObject = callManager.remoteStream;
      remoteVideoRef.current.play().catch(() => {});
    }
  }, [callManager.remoteStream, session.isRemoteVideoActive]);

  useEffect(() => {
    if (localVideoRef.current && callManager.localStream) {
      localVideoRef.current.srcObject = callManager.localStream;
      localVideoRef.current.play().catch(() => {});
    }
  }, [callManager.localStream, session.isCameraEnabled]);

  const pipPosStyle = {
    'top-right': { top: '88px', right: '16px' },
    'top-left': { top: '88px', left: '16px' },
    'bottom-right': { bottom: '115px', right: '16px' },
    'bottom-left': { bottom: '115px', left: '16px' }
  }[pipCorner];

  return (
    <div
      onClick={() => setControlsVisible((v) => !v)}
      style={{ position: 'fixed', inset: 0, zIndex: 990, background: '#000000', overflow: 'hidden' }}
    >
      {/* 1. Remote Video Full Screen */}
      <video
        ref={remoteVideoRef}
        autoPlay
        playsInline
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          display: session.isRemoteVideoActive ? 'block' : 'none'
        }}
      />

      {!session.isRemoteVideoActive && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(0,0,0,0.56)'
          }}
        >
          <OrbiaAvatar name={peerName} photoDataUrl={peerPhotoDataUrl} size={112} isVerified={isVerified} />
          <div className="orbia-subhead" style={{ color: 'rgba(255,255,255,0.78)', marginTop: '12px' }}>
            {session.phase === 'Connected' ? 'Camera Paused' : 'Connecting Video…'}
          </div>
        </div>
      )}

      {/* 2. Local Video 110x160dp Rounded (16dp) Picture-in-Picture */}
      {session.isCameraEnabled && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            const order = ['top-right', 'bottom-right', 'bottom-left', 'top-left'];
            setPipCorner(order[(order.indexOf(pipCorner) + 1) % order.length]);
          }}
          style={{
            position: 'absolute',
            ...pipPosStyle,
            width: '110px',
            height: '160px',
            borderRadius: '16px',
            border: '1.2px solid rgba(255,255,255,0.38)',
            overflow: 'hidden',
            zIndex: 4,
            background: '#1C1C1E',
            cursor: 'grab',
            transition: 'all 0.28s cubic-bezier(0.22, 1, 0.36, 1)'
          }}
        >
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: session.isFrontCamera ? 'scaleX(-1)' : 'none'
            }}
          />
        </div>
      )}

      {/* 3. Auto-Hiding Top Bar & Bottom Glass Pill */}
      {controlsVisible && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'relative',
            zIndex: 5,
            width: '100%',
            height: '100%',
            maxWidth: '520px',
            margin: '0 auto',
            padding: '44px 18px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between'
          }}
        >
          {/* Top Bar */}
          <div
            className="orbia-glass-surface"
            style={{
              borderRadius: '22px',
              padding: '10px 12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
          >
            <OrbiaGlassCircleButton
              icon="ChevronDown"
              contentDescription="Minimize Video Call"
              size={36}
              iconSize={18}
              tint="#FFFFFF"
              onClick={onMinimize}
            />
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <span className="orbia-body-semibold" style={{ color: '#FFFFFF' }}>
                  {peerName}
                </span>
                {isVerified && (
                  <span style={{ marginLeft: '4px', display: 'flex' }}>
                    <OrbiaVerifiedBadge size={14} />
                  </span>
                )}
              </div>
              <span className="orbia-tabular-timer" style={{ fontSize: '13px', color: 'rgba(255,255,255,0.8)' }}>
                {session.phase === 'Connected'
                  ? formatCallDurationTabular(session.durationSec)
                  : session.phase === 'Reconnecting'
                  ? 'Reconnecting…'
                  : 'Orbia Video…'}
              </span>
            </div>
            <OrbiaGlassCircleButton
              icon="MessageBubble"
              contentDescription="Open Chat"
              size={36}
              iconSize={18}
              tint="#FFFFFF"
              onClick={onOpenChat}
            />
          </div>

          {/* Bottom Glass Pill */}
          <div
            className="orbia-glass-surface"
            style={{
              borderRadius: '28px',
              padding: '12px 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-evenly'
            }}
          >
            <CallPillIconButton
              icon={session.isMicMuted ? 'MicSlash' : 'Mic'}
              isActive={session.isMicMuted}
              onClick={() => callManager.toggleMicMute()}
            />
            <CallPillIconButton
              icon={session.isCameraEnabled ? 'Video' : 'VideoSlash'}
              isActive={!session.isCameraEnabled}
              onClick={() => callManager.toggleCameraEnabled()}
            />
            <CallPillIconButton
              icon="CameraFlipArrows"
              isActive={false}
              onClick={() => callManager.switchCamera()}
            />
            <CallPillIconButton
              icon="SpeakerWave"
              isActive={session.isSpeakerOn}
              onClick={() => callManager.toggleSpeakerphone()}
            />
            <button
              type="button"
              onClick={onEnd}
              style={{
                width: '54px',
                height: '54px',
                borderRadius: '50%',
                background: '#FF453A',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <OrbiaIcon name="PhoneHangup" size={26} color="#FFFFFF" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function CallGridCircleButton({ icon, label, isActive, onClick }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <button
        type="button"
        onClick={() => {
          OrbiaHaptics.lightTick();
          onClick();
        }}
        style={{
          width: '64px',
          height: '64px',
          borderRadius: '50%',
          background: isActive ? '#FFFFFF' : 'rgba(255,255,255,0.16)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        <OrbiaIcon name={icon} size={26} color={isActive ? '#000000' : '#FFFFFF'} />
      </button>
      <span className="orbia-caption" style={{ color: '#FFFFFF', marginTop: '6px' }}>
        {label}
      </span>
    </div>
  );
}

function CallPillIconButton({ icon, isActive, onClick }) {
  return (
    <button
      type="button"
      onClick={() => {
        OrbiaHaptics.lightTick();
        onClick();
      }}
      style={{
        width: '50px',
        height: '50px',
        borderRadius: '50%',
        background: isActive ? '#FFFFFF' : 'rgba(255,255,255,0.18)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}
    >
      <OrbiaIcon name={icon} size={23} color={isActive ? '#000000' : '#FFFFFF'} />
    </button>
  );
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
                  await repository.submitReport(targetType, targetId, peerUid, selectedReason, notes);
                  setIsSubmitting(false);
                  setIsSubmitted(true);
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

function hasUidInCollection(collection, uid) {
  if (!collection || !uid) return false;
  if (typeof collection.has === 'function') return collection.has(uid);
  if (Array.isArray(collection)) return collection.includes(uid);
  return Boolean(collection[uid]);
}

export function AdminPanelScreen({ repository, state, onClose }) {
  const [routeStack, setRouteStack] = useState([{ type: 'Home' }]);
  const [showAppUpdatePublisher, setShowAppUpdatePublisher] = useState(false);

  useEffect(() => {
    repository.watchAllUsersForAdmin();
    repository.loadAdminReportsInbox();
  }, []);

  useEffect(() => {
    Object.keys(state.users || {}).forEach((u) => {
      repository.watchUser(u);
    });
  }, [state.users]);

  const currentRoute = routeStack[routeStack.length - 1];
  const popAdminRoute = () => {
    if (routeStack.length > 1) setRouteStack((s) => s.slice(0, -1));
  };

  return (
    <div style={{ width: '100%', height: '100%', background: 'var(--grouped-bg)', display: 'flex', flexDirection: 'column' }}>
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
          hasUidInCollection(state.adminUids, u.uid) || (u.email || '').toLowerCase() === 'admin@cognito.app';
        const isUserDisabled = hasUidInCollection(state.disabledUids, u.uid);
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
          <span className="orbia-body">Settings</span>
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

          <div className="orbia-row-scroll" style={{ gap: '8px' }}>
            {['All', 'Verified', 'Admins', 'Disabled', 'Reported'].map((pill) => {
              const isSelected = activeFilter === pill;
              return (
                <button
                  key={pill}
                  type="button"
                  onClick={() => {
                    OrbiaHaptics.lightTick();
                    setActiveFilter(pill);
                  }}
                  className="orbia-caption-semibold"
                  style={{
                    borderRadius: '999px',
                    padding: '7px 14px',
                    background: isSelected ? 'var(--accent)' : 'var(--grouped-surface)',
                    color: isSelected ? '#FFFFFF' : 'var(--text-primary)'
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
                hasUidInCollection(state.adminUids, user.uid) || (user.email || '').toLowerCase() === 'admin@cognito.app';
              const isUserDisabled = hasUidInCollection(state.disabledUids, user.uid);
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
                          {user.name || 'Stealth User'}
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
    hasUidInCollection(state.adminUids, targetUid) || (user.email || '').toLowerCase() === 'admin@cognito.app';
  const isDisabled = hasUidInCollection(state.disabledUids, targetUid);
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
            <span className="orbia-title">{user.name || 'Stealth User'}</span>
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
                checked={isUserAdmin}
                onCheckedChange={(next) => repository.setUserAdminRole(targetUid, next)}
              />
            }
          />
          <div className="orbia-hairline-divider" />
          <OrbiaInsetGroupedRow
            title="Disable Account"
            isDestructive={isDisabled}
            trailing={
              <OrbiaIosSwitch
                checked={isDisabled}
                onCheckedChange={(next) => {
                  OrbiaHaptics.warningDestructive();
                  repository.setUserDisabled(targetUid, next);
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
                        if (targetUid) await repository.setUserDisabled(targetUid, true);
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
              if (!versionName.trim() || !apkUrl.startsWith('http')) {
                setErrorMsg('Enter a version name and a valid https:// APK URL.');
                return;
              }
              OrbiaHaptics.reactionSuccess();
              await repository.publishAppUpdate(code, versionName.trim(), apkUrl.trim(), notes.trim(), forceUpdate);
              onDismiss();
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
                  await repository.clearAppUpdate();
                  onDismiss();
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
