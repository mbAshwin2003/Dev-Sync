import React, { useState, useEffect } from 'react';
import {
  X,
  Globe,
  Lock,
  Copy,
  Check,
  RefreshCw,
  Plus,
  Users,
  Link2,
  ArrowRight
} from 'lucide-react';
import {
  listRoomsApi,
  createRoomApi,
  buildRoomInviteUrl,
  regenerateRoomInviteApi,
  updateRoomVisibilityApi
} from '../../services/roomApi';

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=80&h=80&q=80';

const formatLastSeen = (ts) => {
  if (!ts) return 'recently';
  const secs = Math.max(1, Math.floor((Date.now() - ts) / 1000));
  if (secs < 60) return `${secs}s ago`;
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  return `${Math.floor(mins / 60)}h ago`;
};

const RoomManagerModal = ({
  open,
  onClose,
  currentRoom,
  currentProjectId,
  token,
  user,
  onlineCollaborators = [],
  offlineCollaborators = [],
  onSwitchRoom,
  onRoomUpdated,
  isMobile = false
}) => {
  const [tab, setTab] = useState('share'); // 'share' | 'rooms'
  const [rooms, setRooms] = useState([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  // Create room form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState('public');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!open) return;
    setLoadingRooms(true);
    listRoomsApi(token, user)
      .then((list) => setRooms(list))
      .finally(() => setLoadingRooms(false));
  }, [open, token, user]);

  if (!open) return null;

  const activeRoom = currentRoom || {
    roomId: currentProjectId || 'sandbox',
    title: currentProjectId === 'sandbox' ? 'DevSync Public Sandbox' : 'Active Workspace',
    visibility: 'public',
    isOwner: false
  };

  const inviteUrl = buildRoomInviteUrl(activeRoom);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleRegenerateInvite = async () => {
    setBusy(true);
    try {
      const updated = await regenerateRoomInviteApi(activeRoom.roomId, token, user);
      if (updated) {
        onRoomUpdated?.(updated);
        setRooms((prev) => prev.map((r) => (r.roomId === updated.roomId ? updated : r)));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleToggleVisibility = async () => {
    const nextVis = activeRoom.visibility === 'private' ? 'public' : 'private';
    setBusy(true);
    try {
      const updated = await updateRoomVisibilityApi(activeRoom.roomId, nextVis, token, user);
      if (updated) {
        onRoomUpdated?.(updated);
        setRooms((prev) => prev.map((r) => (r.roomId === updated.roomId ? updated : r)));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRoom = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Please enter a room name.');
      return;
    }
    setFormError('');
    setBusy(true);
    try {
      const created = await createRoomApi({ title: title.trim(), description, visibility }, token, user);
      setTitle('');
      setDescription('');
      setVisibility('public');
      onClose();
      onSwitchRoom?.(created);
    } catch (err) {
      setFormError(err.message || 'Could not create room');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`ide-modal-backdrop ${isMobile ? 'ide-modal-mobile' : ''}`} onClick={onClose}>
      <div className={`ide-modal ${isMobile ? 'ide-modal-mobile-content' : ''}`} onClick={(e) => e.stopPropagation()}>
        <div className="ide-modal-header">
          <div>
            <h3>Collaboration & Rooms</h3>
            <p className="ide-modal-sub">Manage public/private coding rooms, invite links, and live presence.</p>
          </div>
          <button type="button" className="ide-icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        <div className="ide-modal-tabs">
          <button
            type="button"
            className={tab === 'share' ? 'active' : ''}
            onClick={() => setTab('share')}
          >
            <Link2 size={14} /> Share & Presence ({onlineCollaborators.length})
          </button>
          <button
            type="button"
            className={tab === 'rooms' ? 'active' : ''}
            onClick={() => setTab('rooms')}
          >
            <Globe size={14} /> Public & Private Rooms
          </button>
        </div>

        {tab === 'share' ? (
          <div className="ide-modal-body">
            <div className="ide-room-card-active">
              <div className="ide-room-card-top">
                <div>
                  <div className="ide-room-badge-row">
                    <span className={`ide-vis-badge ${activeRoom.visibility}`}>
                      {activeRoom.visibility === 'private' ? <Lock size={11} /> : <Globe size={11} />}
                      {activeRoom.visibility === 'private' ? 'Private Room' : 'Public Room'}
                    </span>
                    <span className="ide-room-id-pill">#{activeRoom.roomId}</span>
                  </div>
                  <h4>{activeRoom.title}</h4>
                </div>
                {activeRoom.isOwner && activeRoom.roomId !== 'sandbox' && (
                  <button
                    type="button"
                    className="ide-toolbar-btn"
                    onClick={handleToggleVisibility}
                    disabled={busy}
                  >
                    {activeRoom.visibility === 'private' ? <Globe size={13} /> : <Lock size={13} />}
                    Make {activeRoom.visibility === 'private' ? 'Public' : 'Private'}
                  </button>
                )}
              </div>

              <label className="ide-invite-label">Shareable Invitation Link</label>
              <div className="ide-invite-row">
                <input type="text" readOnly value={inviteUrl} className="ide-invite-input" />
                <button type="button" className="ide-toolbar-btn primary" onClick={handleCopy}>
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? 'Copied!' : 'Copy'}
                </button>
                {activeRoom.isOwner && activeRoom.visibility === 'private' && (
                  <button
                    type="button"
                    className="ide-icon-btn"
                    title="Regenerate private invite link"
                    onClick={handleRegenerateInvite}
                    disabled={busy}
                  >
                    <RefreshCw size={14} />
                  </button>
                )}
              </div>
              {activeRoom.visibility === 'private' && !activeRoom.isOwner && (
                <p className="ide-invite-hint">
                  Only the room owner can generate or reset private invitation tokens.
                </p>
              )}
            </div>

            <div className="ide-presence-section">
              <h5>
                <span className="ide-presence-dot online" /> Online Collaborators ({onlineCollaborators.length})
              </h5>
              <div className="ide-presence-list">
                {onlineCollaborators.map((peer) => (
                  <div key={peer.socketId || peer.clientId || peer.id} className="ide-presence-row">
                    <div className="ide-presence-avatar-wrap">
                      <img src={peer.avatar || DEFAULT_AVATAR} alt={peer.name} />
                      <span className="ide-presence-dot online avatar-corner" />
                    </div>
                    <div className="ide-presence-meta">
                      <strong>
                        {peer.name} {peer.isSelf ? <span className="ide-you-tag">(You)</span> : null}
                      </strong>
                      <span>
                        {peer.activeFile ? `Editing ${peer.activeFile}` : 'Viewing workspace'}
                      </span>
                    </div>
                    <span
                      className="ide-color-swatch"
                      style={{ backgroundColor: peer.color || '#8b5cf6' }}
                      title="Cursor color"
                    />
                  </div>
                ))}
              </div>
            </div>

            {offlineCollaborators.length > 0 && (
              <div className="ide-presence-section">
                <h5>
                  <span className="ide-presence-dot offline" /> Recently Offline ({offlineCollaborators.length})
                </h5>
                <div className="ide-presence-list">
                  {offlineCollaborators.map((peer) => (
                    <div key={peer.id} className="ide-presence-row offline">
                      <div className="ide-presence-avatar-wrap">
                        <img src={peer.avatar || DEFAULT_AVATAR} alt={peer.name} />
                        <span className="ide-presence-dot offline avatar-corner" />
                      </div>
                      <div className="ide-presence-meta">
                        <strong>{peer.name}</strong>
                        <span>Offline · last seen {formatLastSeen(peer.lastSeen)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="ide-modal-body">
            <form onSubmit={handleCreateRoom} className="ide-create-room-form">
              <h5><Plus size={14} /> Create Coding Room</h5>
              <div className="ide-create-room-grid">
                <input
                  type="text"
                  placeholder="Room title (e.g. React Hooks Sprint)"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
                <div className="ide-vis-toggle">
                  <button
                    type="button"
                    className={visibility === 'public' ? 'active' : ''}
                    onClick={() => setVisibility('public')}
                  >
                    <Globe size={13} /> Public
                  </button>
                  <button
                    type="button"
                    className={visibility === 'private' ? 'active' : ''}
                    onClick={() => setVisibility('private')}
                  >
                    <Lock size={13} /> Private
                  </button>
                </div>
              </div>
              <input
                type="text"
                placeholder="Short description (optional)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              {formError && <p className="ide-form-error">{formError}</p>}
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="glow-btn" style={{ padding: '7px 14px', fontSize: '0.82rem' }} disabled={busy}>
                  <Plus size={14} /> Create & Enter Room
                </button>
              </div>
            </form>

            <div className="ide-rooms-list-section">
              <h5><Users size={14} /> Available Rooms</h5>
              {loadingRooms ? (
                <p className="ide-muted-sm">Loading rooms...</p>
              ) : rooms.length === 0 ? (
                <p className="ide-muted-sm">No rooms available yet. Create one above!</p>
              ) : (
                <div className="ide-rooms-list">
                  {rooms.map((room) => {
                    const isCurrent = room.roomId === currentProjectId;
                    return (
                      <div key={room.roomId} className={`ide-room-list-item ${isCurrent ? 'current' : ''}`}>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div className="ide-room-badge-row">
                            <span className={`ide-vis-badge ${room.visibility}`}>
                              {room.visibility === 'private' ? <Lock size={10} /> : <Globe size={10} />}
                              {room.visibility}
                            </span>
                            <span className="ide-room-id-pill">#{room.roomId}</span>
                            {isCurrent && <span className="ide-current-pill">Active</span>}
                          </div>
                          <strong>{room.title}</strong>
                          {room.description && <p>{room.description}</p>}
                        </div>
                        {!isCurrent && (
                          <button
                            type="button"
                            className="ide-toolbar-btn"
                            onClick={() => {
                              onClose();
                              onSwitchRoom?.(room);
                            }}
                          >
                            Join <ArrowRight size={13} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default RoomManagerModal;
