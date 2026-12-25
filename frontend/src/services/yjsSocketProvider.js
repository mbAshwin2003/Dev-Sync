import * as Y from 'yjs';
import * as awarenessProtocol from 'y-protocols/awareness';

/**
 * Generates dynamic CSS rules for live Yjs remote cursors & selections in Monaco.
 * Shows each collaborator's colored caret, semi-transparent selection, and name badge.
 */
export const updateAwarenessCursorStyles = (awareness, styleEl) => {
  if (!awareness || !styleEl) return;
  const states = awareness.getStates();
  const localClientId = awareness.clientID;
  const rules = [];

  states.forEach((state, clientId) => {
    if (clientId === localClientId) return;
    const user = state?.user;
    if (!user) return;
    const color = user.color || '#06b6d4';
    const name = String(user.name || 'Peer').replace(/["\\]/g, '');

    rules.push(`
      .yRemoteSelection-${clientId} {
        background-color: ${color}33;
      }
      .yRemoteSelectionHead-${clientId} {
        position: absolute;
        border-left: 2px solid ${color};
        border-top: 2px solid ${color};
        height: 100%;
        box-sizing: border-box;
      }
      .yRemoteSelectionHead-${clientId}::after {
        content: "${name}";
        position: absolute;
        top: -17px;
        left: -2px;
        background: ${color};
        color: #ffffff;
        font-size: 10px;
        font-weight: 600;
        font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
        line-height: 1.2;
        padding: 1px 6px;
        border-radius: 4px 4px 4px 0;
        white-space: nowrap;
        pointer-events: none;
        z-index: 40;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25);
      }
    `);
  });

  styleEl.textContent = rules.join('\n');
};

/**
 * Lightweight Socket.io + BroadcastChannel synchronization provider for Yjs CRDT docs.
 * Handles:
 * - Conflict-free binary CRDT updates
 * - State-vector handshake on connect/reconnect (full recovery of missed offline edits)
 * - Live Awareness cursors, selections, collaborator names, avatars, and active file
 * - Cross-tab BroadcastChannel sync fallback when server is unreachable
 */
export class YjsSocketProvider {
  constructor({ projectId, socket, doc, user, onStatusChange, onAwarenessUsers }) {
    this.projectId = projectId;
    this.socket = socket;
    this.doc = doc;
    this.user = user;
    this.onStatusChange = onStatusChange;
    this.onAwarenessUsers = onAwarenessUsers;
    this.awareness = new awarenessProtocol.Awareness(doc);
    this.activeFile = '';
    this.destroyed = false;

    // Cross-tab BroadcastChannel fallback for local real-time Yjs collaboration
    this.channel = typeof BroadcastChannel !== 'undefined'
      ? new BroadcastChannel(`devsync_yjs_${projectId}`)
      : null;

    this._setLocalAwareness();
    this._bindDocEvents();
    this._bindAwarenessEvents();
    this._bindSocketEvents();
    this._bindChannelEvents();

    // If socket is already connected, kick off sync immediately
    if (this.socket?.connected) {
      this.performSync();
    } else if (this.channel) {
      this.requestLocalTabSync();
    }
  }

  _setLocalAwareness() {
    this.awareness.setLocalStateField('user', {
      id: this.user?.id || String(this.doc.clientID),
      name: this.user?.name || 'Developer',
      avatar: this.user?.avatar || '',
      color: this.user?.color || '#8b5cf6',
      activeFile: this.activeFile,
      clientId: this.doc.clientID
    });
  }

  setActiveFile(filePath) {
    this.activeFile = filePath || '';
    this._setLocalAwareness();
  }

  updateUser(user) {
    this.user = user;
    this._setLocalAwareness();
  }

  performSync() {
    if (this.destroyed || !this.socket?.connected) return;
    this.onStatusChange?.('syncing');
    const stateVector = Y.encodeStateVector(this.doc);
    this.socket.emit('yjs:sync-step-1', {
      projectId: this.projectId,
      stateVector: Array.from(stateVector)
    });
    const awarenessUpdate = awarenessProtocol.encodeAwarenessUpdate(this.awareness, [this.doc.clientID]);
    this.socket.emit('yjs:awareness-update', {
      projectId: this.projectId,
      update: Array.from(awarenessUpdate)
    });
  }

  requestLocalTabSync() {
    if (!this.channel || this.destroyed) return;
    const stateVector = Y.encodeStateVector(this.doc);
    this.channel.postMessage({
      type: 'yjs:sync-step-1',
      senderClientId: this.doc.clientID,
      stateVector: Array.from(stateVector)
    });
    const awarenessUpdate = awarenessProtocol.encodeAwarenessUpdate(this.awareness, [this.doc.clientID]);
    this.channel.postMessage({
      type: 'yjs:awareness-update',
      senderClientId: this.doc.clientID,
      update: Array.from(awarenessUpdate)
    });
  }

  seedFileIfEmpty(filePath, content) {
    if (!filePath || this.destroyed) return;
    const yText = this.doc.getText(`file:${filePath}`);
    if (this.socket?.connected) {
      this.socket.emit('yjs:seed-file', {
        projectId: this.projectId,
        filePath,
        content: content || ''
      });
    } else if (yText.length === 0 && content) {
      this.doc.transact(() => {
        yText.insert(0, content);
      }, 'local-seed');
    }
  }

  _emitAwarenessList() {
    const list = [];
    this.awareness.getStates().forEach((state, clientId) => {
      if (state?.user) {
        list.push({
          ...state.user,
          clientId,
          isSelf: clientId === this.doc.clientID,
          status: 'online'
        });
      }
    });
    this.onAwarenessUsers?.(list);
  }

  _bindDocEvents() {
    this._onDocUpdate = (update, origin) => {
      if (origin === 'remote-socket' || origin === 'remote-channel') return;
      const arr = Array.from(update);
      const filePath = this.activeFile;

      if (this.socket?.connected) {
        this.socket.emit('yjs:update', {
          projectId: this.projectId,
          update: arr,
          filePath
        });
      }
      if (this.channel) {
        this.channel.postMessage({
          type: 'yjs:update',
          senderClientId: this.doc.clientID,
          update: arr,
          filePath
        });
      }
    };
    this.doc.on('update', this._onDocUpdate);
  }

  _bindAwarenessEvents() {
    this._onAwarenessUpdate = ({ added, updated, removed }, origin) => {
      this._emitAwarenessList();
      if (origin === 'remote-socket' || origin === 'remote-channel') return;

      const changed = added.concat(updated).concat(removed);
      if (changed.length === 0) return;

      const encoded = awarenessProtocol.encodeAwarenessUpdate(this.awareness, changed);
      const arr = Array.from(encoded);

      if (this.socket?.connected) {
        this.socket.emit('yjs:awareness-update', {
          projectId: this.projectId,
          update: arr
        });
      }
      if (this.channel) {
        this.channel.postMessage({
          type: 'yjs:awareness-update',
          senderClientId: this.doc.clientID,
          update: arr
        });
      }
    };
    this.awareness.on('update', this._onAwarenessUpdate);
  }

  _bindSocketEvents() {
    if (!this.socket) return;

    this._onSyncStep1 = ({ stateVector }) => {
      if (!stateVector || this.destroyed) return;
      const diff = Y.encodeStateAsUpdate(this.doc, new Uint8Array(stateVector));
      if (diff.byteLength > 0) {
        this.socket.emit('yjs:sync-step-2', {
          projectId: this.projectId,
          update: Array.from(diff)
        });
      }
      // Also send our state vector so server sends anything we missed
      this.performSync();
    };

    this._onSyncStep2 = ({ update }) => {
      if (this.destroyed) return;
      if (update && update.length > 0) {
        Y.applyUpdate(this.doc, new Uint8Array(update), 'remote-socket');
      }
      this.onStatusChange?.('synced');
    };

    this._onRemoteUpdate = ({ update }) => {
      if (!update || !update.length || this.destroyed) return;
      Y.applyUpdate(this.doc, new Uint8Array(update), 'remote-socket');
      this.onStatusChange?.('synced');
    };

    this._onRemoteAwareness = ({ update }) => {
      if (!update || !update.length || this.destroyed) return;
      awarenessProtocol.applyAwarenessUpdate(
        this.awareness,
        new Uint8Array(update),
        'remote-socket'
      );
    };

    this.socket.on('yjs:sync-step-1', this._onSyncStep1);
    this.socket.on('yjs:sync-step-2', this._onSyncStep2);
    this.socket.on('yjs:update', this._onRemoteUpdate);
    this.socket.on('yjs:awareness-update', this._onRemoteAwareness);
  }

  _bindChannelEvents() {
    if (!this.channel) return;
    this.channel.onmessage = (event) => {
      const msg = event.data;
      if (!msg || msg.senderClientId === this.doc.clientID || this.destroyed) return;

      if (msg.type === 'yjs:sync-step-1') {
        const diff = Y.encodeStateAsUpdate(this.doc, new Uint8Array(msg.stateVector));
        this.channel.postMessage({
          type: 'yjs:sync-step-2',
          senderClientId: this.doc.clientID,
          update: Array.from(diff)
        });
      } else if (msg.type === 'yjs:sync-step-2' || msg.type === 'yjs:update') {
        if (msg.update && msg.update.length > 0) {
          Y.applyUpdate(this.doc, new Uint8Array(msg.update), 'remote-channel');
        }
      } else if (msg.type === 'yjs:awareness-update') {
        if (msg.update && msg.update.length > 0) {
          awarenessProtocol.applyAwarenessUpdate(
            this.awareness,
            new Uint8Array(msg.update),
            'remote-channel'
          );
        }
      }
    };
  }

  destroy() {
    this.destroyed = true;
    try {
      awarenessProtocol.removeAwarenessStates(this.awareness, [this.doc.clientID], 'local-leave');
    } catch {
      // ignore cleanup errors
    }
    this.doc.off('update', this._onDocUpdate);
    this.awareness.off('update', this._onAwarenessUpdate);

    if (this.socket) {
      this.socket.off('yjs:sync-step-1', this._onSyncStep1);
      this.socket.off('yjs:sync-step-2', this._onSyncStep2);
      this.socket.off('yjs:update', this._onRemoteUpdate);
      this.socket.off('yjs:awareness-update', this._onRemoteAwareness);
    }

    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }

    this.awareness.destroy();
  }
}
