import React, { createContext, useContext, useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { getSocketServerUrl } from '../services/workspaceApi';

const ChatContext = createContext();

const LOCAL_CHAT_KEY = 'devsync_local_chats';

const readJsonStorage = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const writeJsonStorage = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
};

export const ChatProvider = ({ children }) => {
  const { user } = useAuth();
  const socketRef = useRef(null);
  const [chats, setChats] = useState(() => readJsonStorage(LOCAL_CHAT_KEY, {}));
  const [activeChatId, setActiveChatId] = useState(null);

  const userId = user?._id || user?.id || '';
  const userEmail = user?.email || '';
  const userName = user?.name || 'You';
  const userAvatar = user?.avatar || '';

  // Normalize a chat key for two users regardless of direction
  const chatKey = (a, b) => [String(a), String(b)].sort().join('::');

  const ensureChat = useCallback((otherId, otherName, otherEmail, otherAvatar) => {
    setChats((prev) => {
      const key = chatKey(userId || userEmail, otherId || otherEmail);
      if (prev[key]) return prev;
      const next = {
        ...prev,
        [key]: {
          id: key,
          otherId: String(otherId || ''),
          otherEmail: String(otherEmail || ''),
          otherName: otherName || 'User',
          otherAvatar: otherAvatar || '',
          messages: [],
          updatedAt: new Date().toISOString()
        }
      };
      writeJsonStorage(LOCAL_CHAT_KEY, next);
      return next;
    });
    return key;
  }, [userId, userEmail]);

  useEffect(() => {
    if (!user) return undefined;

    const socket = io(getSocketServerUrl(), {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 4,
      timeout: 4000
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('user:register', { userId: String(userId), email: userEmail });
    });

    socket.on('chat:message', (msg) => {
      if (!msg) return;
      const isFromMe = Boolean(msg.fromMe) || String(msg.from.id) === String(userId) || (msg.from.email || '') === userEmail;
      const other = isFromMe ? msg.to : msg.from;
      const key = chatKey(userId || userEmail, other.id || other.email);

      setChats((prev) => {
        const existing = prev[key];
        const messages = existing
          ? [...existing.messages, msg]
          : [msg];
        const next = {
          ...(existing || {
            id: key,
            otherId: String(other.id || ''),
            otherEmail: String(other.email || ''),
            otherName: msg.from && !isFromMe ? msg.from.name : (other && other.name) || 'User',
            otherAvatar: msg.from && !isFromMe ? msg.from.avatar : (other && other.avatar) || '',
            messages: []
          }),
          messages,
          updatedAt: msg.timestamp || new Date().toISOString()
        };
        const nextAll = { ...prev, [key]: next };
        writeJsonStorage(LOCAL_CHAT_KEY, nextAll);
        return nextAll;
      });
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [user, userId, userEmail, chatKey]);

  const sendMessage = useCallback(
    async (otherId, otherName, otherEmail, otherAvatar, text) => {
      if (!text || !text.trim()) return;
      const key = ensureChat(otherId, otherName, otherEmail, otherAvatar);

      const tempId = `temp-${Date.now()}`;
      const tempMsg = {
        messageId: tempId,
        from: { id: userId, name: userName, email: userEmail, avatar: userAvatar },
        to: { id: String(otherId || ''), email: String(otherEmail || '') },
        text: text.trim(),
        timestamp: new Date().toISOString(),
        type: 'direct',
        fromMe: true,
        temp: true
      };

      setChats((prev) => {
        const existing = prev[key];
        const messages = existing ? [...existing.messages, tempMsg] : [tempMsg];
        return {
          ...prev,
          [key]: { ...(existing || { id: key, otherId: String(otherId || ''), otherEmail: String(otherEmail || ''), otherName: otherName || 'User', otherAvatar: otherAvatar || '', messages: [] }), messages, updatedAt: new Date().toISOString() }
        };
      });
      writeJsonStorage(LOCAL_CHAT_KEY, chats);

      const socket = socketRef.current;
      if (socket && socket.connected) {
        socket.emit('chat:send', {
          toUserId: String(otherId || ''),
          toEmail: String(otherEmail || ''),
          from: { id: userId, name: userName, email: userEmail, avatar: userAvatar },
          message: text.trim(),
          messageId: tempId,
          timestamp: new Date().toISOString()
        });
      } else {
        // Offline: keep the temp message locally without server echo
        setChats((prev) => {
          const cur = prev[key];
          if (!cur) return prev;
          return {
            ...prev,
            [key]: {
              ...cur,
              messages: cur.messages.map((m) => (m.messageId === tempId ? { ...m, temp: false, delivered: false } : m))
            }
          };
        });
        writeJsonStorage(LOCAL_CHAT_KEY, chats);
      }
    },
    [userId, userName, userEmail, userAvatar, getHeaders, chats, ensureChat]
  );

  const openChat = useCallback((developer) => {
    const key = ensureChat(
      developer.id || developer._id,
      developer.name,
      developer.email,
      developer.avatar
    );
    setActiveChatId(key);
    return key;
  }, [ensureChat]);

  const myChats = useMemo(() => {
    return Object.values(chats).sort(
      (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)
    );
  }, [chats]);

  const activeChat = useMemo(() => (activeChatId ? chats[activeChatId] : null), [chats, activeChatId]);

  return (
    <ChatContext.Provider
      value={{
        userId,
        userName,
        userEmail,
        userAvatar,
        chats: myChats,
        activeChatId,
        activeChat,
        openChat,
        sendMessage,
        setActiveChatId
      }}
    >
      {children}
    </ChatContext.Provider>
  );
};

export const useChat = () => {
  const ctx = useContext(ChatContext);
  if (!ctx) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return ctx;
};
