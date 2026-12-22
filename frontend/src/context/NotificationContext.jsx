import React, { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { io } from 'socket.io-client';
import { useAuth, API_URL } from './AuthContext';
import { getSocketServerUrl } from '../services/workspaceApi';

const NotificationContext = createContext();

const LOCAL_NOTIFS_KEY = 'devsync_notifications';
const LOCAL_REQUESTS_KEY = 'devsync_sent_join_requests';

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

const fetchWithTimeout = (url, options = {}, timeoutMs = 4500) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
};

export const NotificationProvider = ({ children }) => {
  const { user, token } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [sentRequests, setSentRequests] = useState([]);
  const [requestedIds, setRequestedIds] = useState(() => new Set(readJsonStorage(LOCAL_REQUESTS_KEY, [])));
  const socketRef = useRef(null);
  const channelRef = useRef(null);

  const userId = user?._id || user?.id || '';
  const userEmail = user?.email || '';

  const getHeaders = useCallback(() => {
    const headers = { 'Content-Type': 'application/json' };
    if (token && !token.startsWith('mock-')) {
      headers.Authorization = `Bearer ${token}`;
    }
    if (userId) headers['x-user-id'] = String(userId);
    if (userEmail) headers['x-user-email'] = userEmail;
    return headers;
  }, [token, userId, userEmail]);

  const filterIncomingForUser = useCallback(
    (list) => {
      if (!userId && !userEmail) return [];
      return list.filter(
        (n) => (userId && String(n.recipientId) === String(userId)) || (userEmail && n.recipientEmail === userEmail)
      );
    },
    [userId, userEmail]
  );

  const filterSentForUser = useCallback(
    (list) => {
      if (!userId && !userEmail) return [];
      return list.filter(
        (n) =>
          n.type === 'join_request' &&
          ((userId && String(n.senderId) === String(userId)) || (userEmail && n.senderEmail === userEmail))
      );
    },
    [userId, userEmail]
  );

  const mergeNotifications = useCallback((serverList, localList) => {
    const map = new Map();
    [...serverList, ...localList].forEach((item) => {
      if (item && item._id) {
        map.set(String(item._id), item);
      }
    });
    return Array.from(map.values()).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, []);

  const refreshNotifications = useCallback(async () => {
    if (!user) {
      setNotifications([]);
      setSentRequests([]);
      return;
    }
    const localAll = readJsonStorage(LOCAL_NOTIFS_KEY, []);
    const localIncoming = filterIncomingForUser(localAll);
    const localSent = filterSentForUser(localAll);

    try {
      const res = await fetchWithTimeout(`${API_URL}/notifications`, {
        headers: getHeaders()
      });
      if (res.ok) {
        const data = await res.json();
        const serverIncoming = Array.isArray(data) ? data : (data.incoming || []);
        const serverSent = Array.isArray(data) ? [] : (data.sent || []);
        setNotifications(mergeNotifications(serverIncoming, localIncoming));
        setSentRequests(mergeNotifications(serverSent, localSent));
        return;
      }
    } catch {
      // fall back to local notifications
    }
    setNotifications(localIncoming);
    setSentRequests(localSent);
  }, [user, getHeaders, filterIncomingForUser, filterSentForUser, mergeNotifications]);

  useEffect(() => {
    refreshNotifications();
  }, [refreshNotifications]);

  // Real-time Socket.io + BroadcastChannel listener for notifications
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

    socket.on('notification:new', (notif) => {
      if (!notif) return;
      setNotifications((prev) => mergeNotifications([notif], prev));
      if (notif.type === 'request_accepted' || notif.type === 'request_declined') {
        const status = notif.type === 'request_accepted' ? 'accepted' : 'declined';
        setSentRequests((prev) =>
          prev.map((req) => (String(req.projectId) === String(notif.projectId) ? { ...req, status } : req))
        );
      }
    });

    let channel = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('devsync_notifications');
      channelRef.current = channel;
      channel.onmessage = (event) => {
        const msg = event.data;
        if (!msg || msg.type !== 'notification:new') return;
        const n = msg.notification;
        if (
          (userId && String(n.recipientId) === String(userId)) ||
          (userEmail && n.recipientEmail === userEmail)
        ) {
          setNotifications((prev) => mergeNotifications([n], prev));
          if (n.type === 'request_accepted' || n.type === 'request_declined') {
            const status = n.type === 'request_accepted' ? 'accepted' : 'declined';
            setSentRequests((prev) =>
              prev.map((req) => (String(req.projectId) === String(n.projectId) ? { ...req, status } : req))
            );
          }
        }
      };
    }

    return () => {
      socket.disconnect();
      socketRef.current = null;
      if (channel) {
        channel.close();
        channelRef.current = null;
      }
    };
  }, [user, userId, userEmail, mergeNotifications]);

  const sendJoinRequest = useCallback(
    async (project) => {
      if (!user || !project) return { success: false };

      const ownerId = String(project.owner?._id || project.owner?.id || project.owner || project._id);
      const ownerEmail = project.owner?.email || '';

      const payload = {
        projectId: String(project._id),
        projectTitle: project.title,
        recipientId: ownerId,
        recipientEmail: ownerEmail,
        senderId: String(userId),
        senderName: user.name,
        senderEmail: userEmail,
        senderAvatar: user.avatar || ''
      };

      setRequestedIds((prev) => {
        const next = new Set(prev).add(String(project._id));
        writeJsonStorage(LOCAL_REQUESTS_KEY, Array.from(next));
        return next;
      });

      try {
        const res = await fetchWithTimeout(`${API_URL}/notifications/request-join`, {
          method: 'POST',
          headers: getHeaders(),
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          const data = await res.json();
          if (data.notification) {
            setSentRequests((prev) => mergeNotifications([data.notification], prev));
            channelRef.current?.postMessage({ type: 'notification:new', notification: data.notification });
          }
          return { success: true, duplicate: Boolean(data.duplicate) };
        }
      } catch {
        // offline fallback below
      }

      const localNotif = {
        _id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ...payload,
        type: 'join_request',
        status: 'pending',
        read: false,
        createdAt: new Date().toISOString()
      };
      const all = readJsonStorage(LOCAL_NOTIFS_KEY, []);
      writeJsonStorage(LOCAL_NOTIFS_KEY, [localNotif, ...all]);
      setSentRequests((prev) => mergeNotifications([localNotif], prev));
      channelRef.current?.postMessage({ type: 'notification:new', notification: localNotif });
      return { success: true, local: true };
    },
    [user, userId, userEmail, getHeaders, mergeNotifications]
  );

  const respondToRequest = useCallback(
    async (notificationId, action) => {
      const nextStatus = action === 'accept' ? 'accepted' : 'declined';
      const target = notifications.find((n) => String(n._id) === String(notificationId));

      setNotifications((prev) =>
        prev.map((n) => (String(n._id) === String(notificationId) ? { ...n, status: nextStatus, read: true } : n))
      );

      const allLocal = readJsonStorage(LOCAL_NOTIFS_KEY, []);
      const updatedLocal = allLocal.map((n) =>
        String(n._id) === String(notificationId) ? { ...n, status: nextStatus, read: true } : n
      );

      try {
        const res = await fetchWithTimeout(`${API_URL}/notifications/${encodeURIComponent(notificationId)}/respond`, {
          method: 'PUT',
          headers: getHeaders(),
          body: JSON.stringify({ action })
        });
        if (res.ok) {
          writeJsonStorage(LOCAL_NOTIFS_KEY, updatedLocal);
          return { success: true };
        }
      } catch {
        // offline fallback below
      }

      if (target) {
        const replyNotif = {
          _id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          recipientId: target.senderId,
          recipientEmail: target.senderEmail || '',
          senderId: String(userId),
          senderName: user?.name || 'Project Owner',
          senderEmail: userEmail,
          senderAvatar: user?.avatar || '',
          projectId: target.projectId,
          projectTitle: target.projectTitle,
          type: action === 'accept' ? 'request_accepted' : 'request_declined',
          status: 'info',
          read: false,
          createdAt: new Date().toISOString()
        };
        writeJsonStorage(LOCAL_NOTIFS_KEY, [replyNotif, ...updatedLocal]);
        channelRef.current?.postMessage({ type: 'notification:new', notification: replyNotif });
      }
      return { success: true, local: true };
    },
    [notifications, getHeaders, userId, user, userEmail]
  );

  const markAllRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));

    const allLocal = readJsonStorage(LOCAL_NOTIFS_KEY, []);
    writeJsonStorage(
      LOCAL_NOTIFS_KEY,
      allLocal.map((n) =>
        (userId && String(n.recipientId) === String(userId)) || (userEmail && n.recipientEmail === userEmail)
          ? { ...n, read: true }
          : n
      )
    );

    try {
      await fetchWithTimeout(`${API_URL}/notifications/read-all`, {
        method: 'PUT',
        headers: getHeaders()
      });
    } catch {
      // ignore if offline
    }
  }, [userId, userEmail, getHeaders]);

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  const acceptedProjectIds = useMemo(() => {
    const set = new Set();
    notifications.forEach((n) => {
      if (n.type === 'request_accepted' && n.projectId) {
        set.add(String(n.projectId));
      }
    });
    sentRequests.forEach((r) => {
      if (r.status === 'accepted' && r.projectId) {
        set.add(String(r.projectId));
      }
    });
    return set;
  }, [notifications, sentRequests]);

  const hasRequestedProject = useCallback(
    (projectId) =>
      requestedIds.has(String(projectId)) ||
      sentRequests.some((r) => String(r.projectId) === String(projectId) && r.status === 'pending'),
    [requestedIds, sentRequests]
  );

  const isAcceptedProject = useCallback(
    (projectId) => acceptedProjectIds.has(String(projectId)),
    [acceptedProjectIds]
  );

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        sentRequests,
        unreadCount,
        sendJoinRequest,
        respondToRequest,
        markAllRead,
        refreshNotifications,
        hasRequestedProject,
        isAcceptedProject
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return ctx;
};
