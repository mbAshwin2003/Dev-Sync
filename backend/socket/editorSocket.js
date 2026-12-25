import { cacheFileContentInMemory } from '../services/workspaceStore.js';
import { saveChatMessage } from '../services/chatStore.js';
import {
  getStateVector,
  getDiffUpdate,
  applyClientUpdate,
  seedFileTextIfEmpty,
  syncFileTextSnapshotToMemory
} from '../services/yjsStore.js';

const getRoomName = (projectId) => `workspace:${projectId || 'sandbox'}`;

// Map<roomName, Map<socketId, collaborator>>
const roomPresence = new Map();
// Map<roomName, Map<userId, { ...collaborator, status: 'offline', lastSeen: number }>>
const roomOfflineHistory = new Map();

const getCollaborators = (roomName) => {
  const room = roomPresence.get(roomName);
  const onlineList = room ? Array.from(room.values()).map((c) => ({ ...c, status: 'online' })) : [];
  const onlineIds = new Set(onlineList.map((c) => String(c.id)));

  const offlineMap = roomOfflineHistory.get(roomName);
  const offlineList = offlineMap
    ? Array.from(offlineMap.values())
        .filter((c) => !onlineIds.has(String(c.id)) && Date.now() - c.lastSeen < 1000 * 60 * 30)
        .sort((a, b) => b.lastSeen - a.lastSeen)
        .slice(0, 8)
    : [];

  return { online: onlineList, offline: offlineList };
};

const emitPresence = (io, roomName) => {
  const { online, offline } = getCollaborators(roomName);
  io.to(roomName).emit('presence:update', {
    collaborators: online,
    offlineCollaborators: offline
  });
};

const COLOR_PALETTE = [
  '#8b5cf6',
  '#06b6d4',
  '#ec4899',
  '#10b981',
  '#f59e0b',
  '#3b82f6',
  '#ef4444',
  '#14b8a6'
];

const pickColor = (seed = '') => {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return COLOR_PALETTE[Math.abs(hash) % COLOR_PALETTE.length];
};

export const initEditorSocket = (io) => {
  io.on('connection', (socket) => {
    let activeRoom = null;

    const leaveCurrentRoom = () => {
      if (!activeRoom) return;
      const room = roomPresence.get(activeRoom);
      if (room) {
        const departing = room.get(socket.id);
        room.delete(socket.id);

        if (departing) {
          if (!roomOfflineHistory.has(activeRoom)) {
            roomOfflineHistory.set(activeRoom, new Map());
          }
          roomOfflineHistory.get(activeRoom).set(String(departing.id), {
            ...departing,
            status: 'offline',
            lastSeen: Date.now()
          });
        }

        if (room.size === 0) {
          roomPresence.delete(activeRoom);
        } else {
          emitPresence(io, activeRoom);
        }
      }
      socket.leave(activeRoom);
      activeRoom = null;
    };

    socket.on('user:register', ({ userId, email }) => {
      if (userId) socket.join(`user:${userId}`);
      if (email) socket.join(`user:${email}`);
    });

    socket.on('workspace:join', ({ projectId, user }) => {
      leaveCurrentRoom();

      const roomName = getRoomName(projectId);
      activeRoom = roomName;
      socket.join(roomName);

      if (!roomPresence.has(roomName)) {
        roomPresence.set(roomName, new Map());
      }

      const collaborator = {
        socketId: socket.id,
        id: user?.id || socket.id,
        name: user?.name || 'Anonymous Dev',
        avatar: user?.avatar || '',
        color: user?.color || pickColor(user?.id || user?.name || socket.id),
        activeFile: user?.activeFile || '',
        joinedAt: Date.now()
      };

      roomPresence.get(roomName).set(socket.id, collaborator);
      roomOfflineHistory.get(roomName)?.delete(String(collaborator.id));

      emitPresence(io, roomName);

      // Immediately initiate Yjs CRDT state-vector handshake for sync recovery
      try {
        const serverStateVector = getStateVector(projectId);
        socket.emit('yjs:sync-step-1', {
          projectId,
          stateVector: Array.from(serverStateVector)
        });
      } catch (err) {
        console.error('Yjs initial sync error:', err.message);
      }
    });

    socket.on('presence:file', ({ projectId, path }) => {
      const roomName = getRoomName(projectId);
      const room = roomPresence.get(roomName);
      if (!room || !room.has(socket.id)) return;

      const current = room.get(socket.id);
      room.set(socket.id, { ...current, activeFile: path || '' });
      emitPresence(io, roomName);
    });

    // Yjs CRDT Synchronization Events (conflict-free concurrent editing & recovery)
    socket.on('yjs:sync-step-1', ({ projectId, stateVector }) => {
      try {
        if (!stateVector) return;
        const diffUpdate = getDiffUpdate(projectId, stateVector);
        socket.emit('yjs:sync-step-2', {
          projectId,
          update: Array.from(diffUpdate)
        });
      } catch (err) {
        console.error('Yjs sync-step-1 error:', err.message);
      }
    });

    socket.on('yjs:sync-step-2', ({ projectId, update }) => {
      try {
        if (!update || !update.length) return;
        const roomName = getRoomName(projectId);
        const binary = applyClientUpdate(projectId, update);
        socket.to(roomName).emit('yjs:update', {
          projectId,
          update: Array.from(binary)
        });
      } catch (err) {
        console.error('Yjs sync-step-2 error:', err.message);
      }
    });

    socket.on('yjs:update', ({ projectId, update, filePath }) => {
      try {
        if (!update || !update.length) return;
        const roomName = getRoomName(projectId);
        const binary = applyClientUpdate(projectId, update);
        if (filePath) {
          syncFileTextSnapshotToMemory(projectId, filePath);
        }
        socket.to(roomName).emit('yjs:update', {
          projectId,
          update: Array.from(binary),
          filePath
        });
      } catch (err) {
        console.error('Yjs update error:', err.message);
      }
    });

    socket.on('yjs:seed-file', ({ projectId, filePath, content }) => {
      try {
        if (!filePath) return;
        const roomName = getRoomName(projectId);
        const seedUpdate = seedFileTextIfEmpty(projectId, filePath, content || '');
        if (seedUpdate) {
          io.to(roomName).emit('yjs:update', {
            projectId,
            update: Array.from(seedUpdate),
            filePath
          });
        }
      } catch (err) {
        console.error('Yjs seed-file error:', err.message);
      }
    });

    socket.on('yjs:awareness-update', ({ projectId, update }) => {
      if (!update) return;
      const roomName = getRoomName(projectId);
      socket.to(roomName).emit('yjs:awareness-update', {
        projectId,
        update
      });
    });

    socket.on('room:visibility-changed', ({ projectId, visibility }) => {
      const roomName = getRoomName(projectId);
      io.to(roomName).emit('room:visibility-changed', { projectId, visibility });
    });

    socket.on('file:change', ({ projectId, path, content, senderId, senderName }) => {
      if (!path) return;
      const roomName = getRoomName(projectId);
      cacheFileContentInMemory(projectId, path, content, senderName || 'Collaborator');

      socket.to(roomName).emit('file:change', {
        path,
        content,
        senderId: senderId || socket.id,
        senderName: senderName || 'Collaborator',
        timestamp: Date.now()
      });
    });

    socket.on('file:saved', ({ projectId, path, updatedBy, updatedAt }) => {
      if (!path) return;
      const roomName = getRoomName(projectId);
      socket.to(roomName).emit('file:saved', {
        path,
        updatedBy: updatedBy || 'Collaborator',
        updatedAt: updatedAt || new Date().toISOString()
      });
    });

    socket.on('cursor:move', ({ projectId, path, position, selection }) => {
      if (!path || !position) return;
      const roomName = getRoomName(projectId);
      const room = roomPresence.get(roomName);
      const user = room?.get(socket.id);
      if (!user) return;

      socket.to(roomName).emit('cursor:move', {
        socketId: socket.id,
        path,
        position,
        selection: selection || null,
        user: {
          id: user.id,
          name: user.name,
          color: user.color
        }
      });
    });

    socket.on('tree:update', ({ projectId, action, files, oldPath, newPath, deletedPath, actor }) => {
      const roomName = getRoomName(projectId);
      socket.to(roomName).emit('tree:update', {
        action,
        files,
        oldPath,
        newPath,
        deletedPath,
        actor: actor || 'Collaborator',
        timestamp: Date.now()
      });
    });

    socket.on('workspace:leave', () => {
      leaveCurrentRoom();
    });

    // Private direct-message chat between developers (FindPartners "Connect" & /chats)
    socket.on('chat:send', async ({ toUserId, toEmail, toName, toAvatar, from, message, messageId, timestamp }) => {
      const text = String(message || '').trim();
      if (!text) return;

      const sender = {
        id: String(from?.id || from?._id || socket.id),
        name: from?.name || from?.email || 'Developer',
        email: from?.email || '',
        avatar: from?.avatar || ''
      };
      const recipient = {
        id: String(toUserId || ''),
        name: toName || 'Developer',
        email: toEmail || '',
        avatar: toAvatar || ''
      };

      let saved;
      try {
        saved = await saveChatMessage({
          messageId,
          from: sender,
          to: recipient,
          text,
          timestamp
        });
      } catch {
        saved = {
          messageId: messageId || `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          from: sender,
          to: recipient,
          text,
          timestamp: timestamp || new Date().toISOString()
        };
      }

      const payload = { ...saved, type: 'direct' };

      if (toUserId) io.to(`user:${String(toUserId)}`).emit('chat:message', payload);
      if (toEmail) io.to(`user:${String(toEmail)}`).emit('chat:message', payload);
      // echo back to sender so their own window reflects the persisted message
      socket.emit('chat:message', { ...payload, fromMe: true });
    });

    socket.on('disconnect', () => {
      leaveCurrentRoom();
    });
  });
};
