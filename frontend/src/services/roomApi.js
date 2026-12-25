import { API_URL } from '../context/AuthContext';

const LOCAL_ROOMS_KEY = 'devsync_coding_rooms';

const DEFAULT_SANDBOX = {
  roomId: 'sandbox',
  title: 'DevSync Public Sandbox',
  description: 'Open collaborative playground for quick pair programming and testing.',
  visibility: 'public',
  inviteToken: 'public-sandbox',
  ownerId: 'system',
  ownerName: 'DevSync',
  ownerEmail: '',
  ownerAvatar: '',
  members: [],
  isOwner: false,
  createdAt: new Date().toISOString()
};

const getHeaders = (token, user) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token && !token.startsWith('mock-')) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (user?.id || user?._id) headers['x-user-id'] = String(user._id || user.id);
  if (user?.name) headers['x-user-name'] = user.name;
  if (user?.email) headers['x-user-email'] = user.email;
  return headers;
};

const readLocalRooms = () => {
  try {
    const raw = localStorage.getItem(LOCAL_ROOMS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!parsed.some((r) => r.roomId === 'sandbox')) {
      return [DEFAULT_SANDBOX, ...parsed];
    }
    return parsed;
  } catch {
    return [DEFAULT_SANDBOX];
  }
};

const writeLocalRooms = (rooms) => {
  try {
    localStorage.setItem(LOCAL_ROOMS_KEY, JSON.stringify(rooms));
  } catch {
    // ignore storage errors
  }
};

const fetchWithTimeout = (url, options = {}, timeoutMs = 4500) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
};

const randomHex = (len = 12) => {
  const arr = new Uint8Array(Math.ceil(len / 2));
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i += 1) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('').slice(0, len);
};

export const buildRoomInviteUrl = (room) => {
  if (!room?.roomId) return window.location.href;
  const origin = window.location.origin;
  const base = `${origin}/editor/${encodeURIComponent(room.roomId)}`;
  if (room.visibility === 'private' && room.inviteToken) {
    return `${base}?invite=${encodeURIComponent(room.inviteToken)}`;
  }
  return base;
};

export const listRoomsApi = async (token, user) => {
  try {
    const res = await fetchWithTimeout(`${API_URL}/rooms`, {
      headers: getHeaders(token, user)
    });
    if (res.ok) {
      const data = await res.json();
      const rooms = data.rooms || [DEFAULT_SANDBOX];
      writeLocalRooms(rooms);
      return rooms;
    }
  } catch {
    // fall back to local cache
  }
  const local = readLocalRooms();
  const uid = String(user?._id || user?.id || '');
  const mail = String(user?.email || '').toLowerCase();
  return local
    .filter(
      (r) =>
        r.visibility === 'public' ||
        (uid && String(r.ownerId) === uid) ||
        (mail && String(r.ownerEmail || '').toLowerCase() === mail) ||
        (r.members || []).some((m) => (uid && String(m.id) === uid) || (mail && String(m.email || '').toLowerCase() === mail))
    )
    .map((r) => ({
      ...r,
      isOwner: (uid && String(r.ownerId) === uid) || (mail && String(r.ownerEmail || '').toLowerCase() === mail)
    }));
};

export const createRoomApi = async ({ title, description = '', visibility = 'public' }, token, user) => {
  try {
    const res = await fetchWithTimeout(`${API_URL}/rooms`, {
      method: 'POST',
      headers: getHeaders(token, user),
      body: JSON.stringify({ title, description, visibility })
    });
    if (res.ok) {
      const data = await res.json();
      const existing = readLocalRooms().filter((r) => r.roomId !== data.room.roomId);
      writeLocalRooms([data.room, ...existing]);
      return data.room;
    }
  } catch {
    // offline fallback
  }

  const slug = String(title || 'room')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 20);
  const ownerId = String(user?._id || user?.id || 'local-user');
  const now = new Date().toISOString();
  const newRoom = {
    roomId: `${slug || 'room'}-${randomHex(6)}`,
    title: String(title || 'Untitled Room').trim(),
    description: String(description || '').trim(),
    visibility: visibility === 'private' ? 'private' : 'public',
    inviteToken: randomHex(20),
    ownerId,
    ownerName: user?.name || 'Developer',
    ownerEmail: user?.email || '',
    ownerAvatar: user?.avatar || '',
    members: [{ id: ownerId, name: user?.name || 'Developer', email: user?.email || '', avatar: user?.avatar || '', joinedAt: now }],
    isOwner: true,
    createdAt: now,
    updatedAt: now
  };
  writeLocalRooms([newRoom, ...readLocalRooms()]);
  return newRoom;
};

export const verifyRoomAccessApi = async (roomId, inviteToken, token, user) => {
  if (!roomId || roomId === 'sandbox') {
    return { allowed: true, room: DEFAULT_SANDBOX };
  }
  const qs = inviteToken ? `?invite=${encodeURIComponent(inviteToken)}` : '';
  try {
    const res = await fetchWithTimeout(`${API_URL}/rooms/${encodeURIComponent(roomId)}${qs}`, {
      headers: getHeaders(token, user)
    });
    if (res.ok) {
      return await res.json();
    }
    if (res.status === 403) {
      const data = await res.json().catch(() => ({}));
      return { allowed: false, room: data.room || null, message: data.message };
    }
  } catch {
    // offline fallback
  }

  const localRoom = readLocalRooms().find((r) => r.roomId === roomId);
  if (!localRoom) return { allowed: true, room: null };
  const uid = String(user?._id || user?.id || '');
  const mail = String(user?.email || '').toLowerCase();
  const isOwner = (uid && String(localRoom.ownerId) === uid) || (mail && String(localRoom.ownerEmail || '').toLowerCase() === mail);
  const isMember = (localRoom.members || []).some((m) => (uid && String(m.id) === uid) || (mail && String(m.email || '').toLowerCase() === mail));

  if (localRoom.visibility === 'public' || isOwner || isMember || (inviteToken && inviteToken === localRoom.inviteToken)) {
    return { allowed: true, room: { ...localRoom, isOwner } };
  }
  return { allowed: false, room: localRoom, message: 'This is a private coding room. Use a valid invitation link to join.' };
};

export const regenerateRoomInviteApi = async (roomId, token, user) => {
  try {
    const res = await fetchWithTimeout(`${API_URL}/rooms/${encodeURIComponent(roomId)}/invite/regenerate`, {
      method: 'POST',
      headers: getHeaders(token, user)
    });
    if (res.ok) {
      const data = await res.json();
      const updated = readLocalRooms().map((r) => (r.roomId === roomId ? data.room : r));
      writeLocalRooms(updated);
      return data.room;
    }
  } catch {
    // offline fallback
  }

  const nextToken = randomHex(20);
  let target = null;
  const updated = readLocalRooms().map((r) => {
    if (r.roomId === roomId) {
      target = { ...r, inviteToken: nextToken, updatedAt: new Date().toISOString() };
      return target;
    }
    return r;
  });
  writeLocalRooms(updated);
  return target;
};

export const updateRoomVisibilityApi = async (roomId, visibility, token, user) => {
  try {
    const res = await fetchWithTimeout(`${API_URL}/rooms/${encodeURIComponent(roomId)}/visibility`, {
      method: 'PATCH',
      headers: getHeaders(token, user),
      body: JSON.stringify({ visibility })
    });
    if (res.ok) {
      const data = await res.json();
      const updated = readLocalRooms().map((r) => (r.roomId === roomId ? data.room : r));
      writeLocalRooms(updated);
      return data.room;
    }
  } catch {
    // offline fallback
  }

  let target = null;
  const updated = readLocalRooms().map((r) => {
    if (r.roomId === roomId) {
      target = { ...r, visibility, updatedAt: new Date().toISOString() };
      return target;
    }
    return r;
  });
  writeLocalRooms(updated);
  return target;
};
