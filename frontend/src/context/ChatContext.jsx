import React, { createContext, useContext, useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { io } from 'socket.io-client';
import { useAuth, API_URL } from './AuthContext';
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

export const makeChatKey = (a, b) =>
  [String(a || '').trim().toLowerCase(), String(b || '').trim().toLowerCase()].sort().join('::');

const fetchWithTimeout = (url, options = {}, timeoutMs = 4500) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
};

const upsertMessage = (messages = [], incoming) => {
  if (!incoming) return messages;
  const idx = messages.findIndex((m) => m.messageId && incoming.messageId && m.messageId === incoming.messageId);
  if (idx !== -1) {
    const next = [...messages];
    next[idx] = { ...next[idx], ...incoming, temp: false };
    return next;
  }
  return [...messages, incoming].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
};

const mergeConversationMaps = (localMap, serverList) => {
  const next = { ...localMap };
  for (const conv of serverList || []) {
    if (!conv?.id) continue;
    const existing = next[conv.id];
    let mergedMessages = existing?.messages || [];
    for (const msg of conv.messages || []) {
      mergedMessages = upsertMessage(mergedMessages, msg);
    }
    next[conv.id] = {
      id: conv.id,
      otherId: conv.otherId || existing?.otherId || '',
      otherEmail: conv.otherEmail || existing?.otherEmail || '',
      otherName: conv.otherName || existing?.otherName || 'Developer',
      otherAvatar: conv.otherAvatar || existing?.otherAvatar || '',
      messages: mergedMessages,
      updatedAt: conv.updatedAt || existing?.updatedAt || new Date().toISOString(),
      unreadCount: Math.max(conv.unreadCount || 0, 0)
    };
  }
  return next;
};

export const ChatProvider = ({ children }) => {
  const { user, token } = useAuth();
  const socketRef = useRef(null);
  const channelRef = useRef(null);
  const activeChatIdRef = useRef(null);

  const [chats, setChats] = useState(() => readJsonStorage(LOCAL_CHAT_KEY, {}));
  const [activeChatId, setActiveChatId] = useState(null);
  const [socketConnected, setSocketConnected] = useState(false);

  const userId = String(user?._id || user?.id || '');
  const userEmail = String(user?.email || '');
  const userName = user?.name || 'Developer';
  const userAvatar = user?.avatar || '';
  const meKey = userId || userEmail;

  useEffect(() => {
    activeChatIdRef.current = activeChatId;
  }, [activeChatId]);

  const getHeaders = useCallback(() => {
    const headers = { 'Content-Type': 'application/json' };
    if (token && !token.startsWith('mock-')) {
      headers.Authorization = `Bearer ${token}`;
    }
    if (userId) headers['x-user-id'] = userId;
    if (userEmail) headers['x-user-email'] = userEmail;
    if (userName) headers['x-user-name'] = userName;
    return headers;
  }, [token, userId, userEmail, userName]);

  const getChatKeyFor = useCallback(
    (developer) => {
      if (!developer) return '';
      const otherId = String(developer.id || developer._id || developer.otherId || developer.email || developer.otherEmail || '');
      return makeChatKey(meKey, otherId);
    },
    [meKey]
  );

  const refreshChats = useCallback(async () => {
    if (!user) return;
    const localMap = readJsonStorage(LOCAL_CHAT_KEY, {});
    try {
      const res = await fetchWithTimeout(`${API_URL}/chats`, { headers: getHeaders() });
      if (res.ok) {
        const data = await res.json();
        const merged = mergeConversationMaps(localMap, data.conversations || []);
        setChats(merged);
        writeJsonStorage(LOCAL_CHAT_KEY, merged);
        return;
      }
    } catch {
      // fall back to local cache
    }
    setChats(localMap);
  }, [user, getHeaders]);

  useEffect(() => {
    refreshChats();
  }, [refreshChats]);

  const ingestIncomingMessage = useCallback(
    (msg) => {
      if (!msg || !user) return;
      const fromId = String(msg.from?.id || '');
      const fromEmail = String(msg.from?.email || '').toLowerCase();
      const isFromMe =
        Boolean(msg.fromMe) ||
        (userId && fromId && fromId === userId) ||
        (userEmail && fromEmail && fromEmail === userEmail.toLowerCase());

      const other = isFromMe ? msg.to : msg.from;
      const otherKey = String(other?.id || other?.email || '');
      if (!otherKey) return;

      const key = msg.conversationKey || makeChatKey(meKey, otherKey);

      setChats((prev) => {
        const existing = prev[key];
        const messages = upsertMessage(existing?.messages || [], { ...msg, fromMe: isFromMe });
        const isViewingNow = activeChatIdRef.current === key;
        const nextUnread = !isFromMe && !isViewingNow
          ? (existing?.unreadCount || 0) + (existing?.messages?.some((m) => m.messageId === msg.messageId) ? 0 : 1)
          : (existing?.unreadCount || 0);

        const nextConv = {
          id: key,
          otherId: String(other?.id || existing?.otherId || ''),
          otherEmail: String(other?.email || existing?.otherEmail || ''),
          otherName: (other?.name && other.name !== 'Developer' ? other.name : existing?.otherName) || other?.name || 'Developer',
          otherAvatar: other?.avatar || existing?.otherAvatar || '',
          messages,
          updatedAt: msg.timestamp || new Date().toISOString(),
          unreadCount: nextUnread
        };

        const nextAll = { ...prev, [key]: nextConv };
        writeJsonStorage(LOCAL_CHAT_KEY, nextAll);
        return nextAll;
      });
    },
    [user, userId, userEmail, meKey]
  );

  // Socket.io + BroadcastChannel real-time listener
  useEffect(() => {
    if (!user) return undefined;

    const socket = io(getSocketServerUrl(), {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 4,
      timeout: 4000
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setSocketConnected(true);
      socket.emit('user:register', { userId, email: userEmail });
    });

    socket.on('disconnect', () => {
      setSocketConnected(false);
    });

    socket.on('connect_error', () => {
      setSocketConnected(false);
    });

    socket.on('chat:message', (msg) => {
      ingestIncomingMessage(msg);
    });

    let channel = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('devsync_direct_chat');
      channelRef.current = channel;
      channel.onmessage = (event) => {
        const msg = event.data;
        if (!msg || msg.type !== 'chat:message') return;
        const payload = msg.payload;
        if (!payload) return;
        const toId = String(payload.to?.id || '');
        const toEmail = String(payload.to?.email || '').toLowerCase();
        const fromId = String(payload.from?.id || '');
        const fromEmail = String(payload.from?.email || '').toLowerCase();

        const involvesMe =
          (userId && (toId === userId || fromId === userId)) ||
          (userEmail && (toEmail === userEmail.toLowerCase() || fromEmail === userEmail.toLowerCase()));
        if (involvesMe) {
          ingestIncomingMessage(payload);
        }
      };
    }

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setSocketConnected(false);
      if (channel) {
        channel.close();
        channelRef.current = null;
      }
    };
  }, [user, userId, userEmail, ingestIncomingMessage]);

  const ensureChat = useCallback(
    (otherId, otherName, otherEmail, otherAvatar) => {
      const key = makeChatKey(meKey, otherId || otherEmail);
      setChats((prev) => {
        if (prev[key]) {
          const existing = prev[key];
          // Update profile details if we have richer info now
          if (
            (otherName && existing.otherName !== otherName) ||
            (otherAvatar && !existing.otherAvatar)
          ) {
            const nextAll = {
              ...prev,
              [key]: {
                ...existing,
                otherName: otherName || existing.otherName,
                otherAvatar: otherAvatar || existing.otherAvatar,
                otherEmail: otherEmail || existing.otherEmail,
                otherId: String(otherId || existing.otherId || '')
              }
            };
            writeJsonStorage(LOCAL_CHAT_KEY, nextAll);
            return nextAll;
          }
          return prev;
        }
        const nextAll = {
          ...prev,
          [key]: {
            id: key,
            otherId: String(otherId || ''),
            otherEmail: String(otherEmail || ''),
            otherName: otherName || 'Developer',
            otherAvatar: otherAvatar || '',
            messages: [],
            updatedAt: new Date().toISOString(),
            unreadCount: 0
          }
        };
        writeJsonStorage(LOCAL_CHAT_KEY, nextAll);
        return nextAll;
      });
      return key;
    },
    [meKey]
  );

  const markConversationRead = useCallback(
    async (conversationKey) => {
      if (!conversationKey) return;
      setChats((prev) => {
        const cur = prev[conversationKey];
        if (!cur || !cur.unreadCount) return prev;
        const nextAll = { ...prev, [conversationKey]: { ...cur, unreadCount: 0 } };
        writeJsonStorage(LOCAL_CHAT_KEY, nextAll);
        return nextAll;
      });

      try {
        await fetchWithTimeout(`${API_URL}/chats/read`, {
          method: 'PUT',
          headers: getHeaders(),
          body: JSON.stringify({ conversationKey })
        });
      } catch {
        // ignore offline
      }
    },
    [getHeaders]
  );

  const sendMessage = useCallback(
    async (otherId, otherName, otherEmail, otherAvatar, text) => {
      const trimmed = String(text || '').trim();
      if (!trimmed) return;
      const key = ensureChat(otherId, otherName, otherEmail, otherAvatar);

      const messageId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const timestamp = new Date().toISOString();
      const outgoing = {
        messageId,
        conversationKey: key,
        from: { id: userId, name: userName, email: userEmail, avatar: userAvatar },
        to: { id: String(otherId || ''), name: otherName || 'Developer', email: String(otherEmail || ''), avatar: otherAvatar || '' },
        text: trimmed,
        timestamp,
        type: 'direct',
        fromMe: true,
        temp: true
      };

      setChats((prev) => {
        const existing = prev[key];
        const nextAll = {
          ...prev,
          [key]: {
            ...(existing || {
              id: key,
              otherId: String(otherId || ''),
              otherEmail: String(otherEmail || ''),
              otherName: otherName || 'Developer',
              otherAvatar: otherAvatar || '',
              unreadCount: 0
            }),
            messages: upsertMessage(existing?.messages || [], outgoing),
            updatedAt: timestamp
          }
        };
        writeJsonStorage(LOCAL_CHAT_KEY, nextAll);
        return nextAll;
      });

      const socket = socketRef.current;
      if (socket && socket.connected) {
        socket.emit('chat:send', {
          toUserId: String(otherId || ''),
          toEmail: String(otherEmail || ''),
          toName: otherName || 'Developer',
          toAvatar: otherAvatar || '',
          from: { id: userId, name: userName, email: userEmail, avatar: userAvatar },
          message: trimmed,
          messageId,
          timestamp
        });
      } else {
        // Fallback: persist via REST if reachable and broadcast across local tabs
        try {
          const res = await fetchWithTimeout(`${API_URL}/chats/send`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify({
              messageId,
              to: { id: String(otherId || ''), name: otherName || 'Developer', email: String(otherEmail || ''), avatar: otherAvatar || '' },
              from: { id: userId, name: userName, email: userEmail, avatar: userAvatar },
              text: trimmed
            })
          });
          if (res.ok) {
            const data = await res.json();
            if (data.message) ingestIncomingMessage({ ...data.message, fromMe: true });
          } else {
            throw new Error('offline');
          }
        } catch {
          setChats((prev) => {
            const cur = prev[key];
            if (!cur) return prev;
            const nextAll = {
              ...prev,
              [key]: {
                ...cur,
                messages: cur.messages.map((m) => (m.messageId === messageId ? { ...m, temp: false } : m))
              }
            };
            writeJsonStorage(LOCAL_CHAT_KEY, nextAll);
            return nextAll;
          });
        }
      }

      channelRef.current?.postMessage({
        type: 'chat:message',
        payload: { ...outgoing, temp: false, fromMe: false }
      });
    },
    [userId, userName, userEmail, userAvatar, ensureChat, getHeaders, ingestIncomingMessage]
  );

  const openChat = useCallback(
    (developer) => {
      const key = ensureChat(
        developer.id || developer._id || developer.otherId,
        developer.name || developer.otherName,
        developer.email || developer.otherEmail,
        developer.avatar || developer.otherAvatar
      );
      setActiveChatId(key);
      markConversationRead(key);
      return key;
    },
    [ensureChat, markConversationRead]
  );

  const myChats = useMemo(() => {
    const meLower = meKey.toLowerCase();
    return Object.values(chats)
      .filter((c) => {
        if (!c?.id) return false;
        // Only show conversations involving the currently logged-in user
        const parts = c.id.split('::');
        return !meLower || parts.includes(meLower) || parts.includes(userEmail.toLowerCase());
      })
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  }, [chats, meKey, userEmail]);

  const totalUnreadCount = useMemo(
    () => myChats.reduce((sum, c) => sum + (c.unreadCount || 0), 0),
    [myChats]
  );

  const activeChat = useMemo(() => (activeChatId ? chats[activeChatId] : null), [chats, activeChatId]);
  const getChatByKey = useCallback((key) => chats[key] || null, [chats]);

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
        socketConnected,
        totalUnreadCount,
        getChatKeyFor,
        getChatByKey,
        openChat,
        sendMessage,
        markConversationRead,
        refreshChats,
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
