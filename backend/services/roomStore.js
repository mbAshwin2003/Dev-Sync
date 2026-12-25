import crypto from 'crypto';
import mongoose from 'mongoose';
import CodingRoom from '../models/CodingRoom.js';

const memoryRooms = new Map();

const isDbConnected = () => mongoose.connection.readyState === 1;

const generateRoomId = (title = '') => {
  const slug = String(title)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 20);
  const suffix = crypto.randomBytes(3).toString('hex');
  return slug ? `${slug}-${suffix}` : `room-${suffix}`;
};

const generateInviteToken = () => crypto.randomBytes(12).toString('hex');

const DEFAULT_SANDBOX_ROOM = {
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
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};

memoryRooms.set('sandbox', DEFAULT_SANDBOX_ROOM);

const serializeRoom = (doc) => {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    roomId: plain.roomId,
    title: plain.title,
    description: plain.description || '',
    visibility: plain.visibility || 'public',
    inviteToken: plain.inviteToken,
    ownerId: plain.ownerId,
    ownerName: plain.ownerName || 'Developer',
    ownerEmail: plain.ownerEmail || '',
    ownerAvatar: plain.ownerAvatar || '',
    members: plain.members || [],
    createdAt: plain.createdAt || new Date().toISOString(),
    updatedAt: plain.updatedAt || new Date().toISOString()
  };
};

const isOwner = (room, userId, email) => {
  const uid = String(userId || '').trim();
  const mail = String(email || '').trim().toLowerCase();
  if (uid && room.ownerId && String(room.ownerId) === uid) return true;
  if (mail && room.ownerEmail && String(room.ownerEmail).toLowerCase() === mail) return true;
  return false;
};

const isMember = (room, userId, email) => {
  const uid = String(userId || '').trim();
  const mail = String(email || '').trim().toLowerCase();
  return (room.members || []).some((m) => {
    const mId = String(m?.id || '');
    const mMail = String(m?.email || '').toLowerCase();
    return (uid && mId && mId === uid) || (mail && mMail && mMail === mail);
  });
};

export const listAccessibleRooms = async ({ userId, email }) => {
  let rooms = [];
  if (isDbConnected()) {
    const docs = await CodingRoom.find({}).sort({ updatedAt: -1 }).limit(100);
    rooms = docs.map(serializeRoom);
    if (!rooms.some((r) => r.roomId === 'sandbox')) {
      rooms.unshift(DEFAULT_SANDBOX_ROOM);
    }
  } else {
    rooms = Array.from(memoryRooms.values()).map(serializeRoom);
  }

  return rooms
    .filter((room) => room.visibility === 'public' || isOwner(room, userId, email) || isMember(room, userId, email))
    .map((room) => {
      const canManage = isOwner(room, userId, email);
      return {
        ...room,
        // Hide private inviteToken from non-owners in the listing
        inviteToken: room.visibility === 'private' && !canManage ? undefined : room.inviteToken,
        isOwner: canManage
      };
    });
};

export const getRoomById = async (roomId) => {
  const rid = String(roomId || 'sandbox').trim();
  if (rid === 'sandbox') return DEFAULT_SANDBOX_ROOM;

  if (isDbConnected()) {
    const doc = await CodingRoom.findOne({ roomId: rid });
    if (doc) return serializeRoom(doc);
  }
  return memoryRooms.get(rid) ? serializeRoom(memoryRooms.get(rid)) : null;
};

export const createRoom = async ({ title, description = '', visibility = 'public', owner }) => {
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) {
    const err = new Error('Room title is required');
    err.statusCode = 400;
    throw err;
  }

  const vis = visibility === 'private' ? 'private' : 'public';
  const roomId = generateRoomId(cleanTitle);
  const inviteToken = generateInviteToken();
  const ownerId = String(owner?.id || owner?._id || owner?.email || 'anon');
  const ownerName = owner?.name || 'Developer';
  const ownerEmail = owner?.email || '';
  const ownerAvatar = owner?.avatar || '';

  const roomData = {
    roomId,
    title: cleanTitle,
    description: String(description || '').trim(),
    visibility: vis,
    inviteToken,
    ownerId,
    ownerName,
    ownerEmail,
    ownerAvatar,
    members: [
      {
        id: ownerId,
        name: ownerName,
        email: ownerEmail,
        avatar: ownerAvatar,
        joinedAt: new Date().toISOString()
      }
    ]
  };

  if (isDbConnected()) {
    const created = await CodingRoom.create(roomData);
    return { ...serializeRoom(created), isOwner: true };
  }

  const now = new Date().toISOString();
  const memRoom = { ...roomData, createdAt: now, updatedAt: now };
  memoryRooms.set(roomId, memRoom);
  return { ...serializeRoom(memRoom), isOwner: true };
};

export const verifyRoomAccess = async ({ roomId, inviteToken = '', user }) => {
  const rid = String(roomId || 'sandbox').trim();
  if (rid === 'sandbox') {
    return { allowed: true, room: { ...DEFAULT_SANDBOX_ROOM, isOwner: false } };
  }

  const room = await getRoomById(rid);
  if (!room) {
    // Non-room project IDs (e.g., Dashboard projects) defer to project approval checks
    return { allowed: true, room: null };
  }

  const userId = String(user?.id || user?._id || '');
  const email = String(user?.email || '');
  const ownerFlag = isOwner(room, userId, email);

  if (room.visibility === 'public' || ownerFlag || isMember(room, userId, email)) {
    return {
      allowed: true,
      room: {
        ...room,
        inviteToken: room.visibility === 'private' && !ownerFlag ? undefined : room.inviteToken,
        isOwner: ownerFlag
      }
    };
  }

  if (inviteToken && inviteToken === room.inviteToken) {
    // Grant persistent membership when joining via valid private invite link
    const memberObj = {
      id: userId || email || `guest-${Date.now()}`,
      name: user?.name || 'Collaborator',
      email,
      avatar: user?.avatar || '',
      joinedAt: new Date().toISOString()
    };

    if (isDbConnected()) {
      await CodingRoom.updateOne({ roomId: rid }, { $push: { members: memberObj } });
    } else if (memoryRooms.has(rid)) {
      memoryRooms.get(rid).members.push(memberObj);
    }

    return {
      allowed: true,
      joinedViaInvite: true,
      room: {
        ...room,
        members: [...(room.members || []), memberObj],
        inviteToken: undefined,
        isOwner: false
      }
    };
  }

  return {
    allowed: false,
    room: {
      roomId: room.roomId,
      title: room.title,
      description: room.description,
      visibility: room.visibility,
      ownerName: room.ownerName,
      isOwner: false
    }
  };
};

export const regenerateInviteToken = async ({ roomId, userId, email }) => {
  const room = await getRoomById(roomId);
  if (!room || roomId === 'sandbox') {
    const err = new Error('Room not found');
    err.statusCode = 404;
    throw err;
  }
  if (!isOwner(room, userId, email)) {
    const err = new Error('Only the room owner can regenerate the invite link');
    err.statusCode = 403;
    throw err;
  }

  const nextToken = generateInviteToken();
  if (isDbConnected()) {
    const updated = await CodingRoom.findOneAndUpdate(
      { roomId },
      { $set: { inviteToken: nextToken } },
      { new: true }
    );
    return { ...serializeRoom(updated), isOwner: true };
  }

  const mem = memoryRooms.get(roomId);
  mem.inviteToken = nextToken;
  mem.updatedAt = new Date().toISOString();
  return { ...serializeRoom(mem), isOwner: true };
};

export const updateRoomVisibility = async ({ roomId, visibility, userId, email }) => {
  const room = await getRoomById(roomId);
  if (!room || roomId === 'sandbox') {
    const err = new Error('Room not found');
    err.statusCode = 404;
    throw err;
  }
  if (!isOwner(room, userId, email)) {
    const err = new Error('Only the room owner can change room visibility');
    err.statusCode = 403;
    throw err;
  }

  const nextVis = visibility === 'private' ? 'private' : 'public';
  if (isDbConnected()) {
    const updated = await CodingRoom.findOneAndUpdate(
      { roomId },
      { $set: { visibility: nextVis } },
      { new: true }
    );
    return { ...serializeRoom(updated), isOwner: true };
  }

  const mem = memoryRooms.get(roomId);
  mem.visibility = nextVis;
  mem.updatedAt = new Date().toISOString();
  return { ...serializeRoom(mem), isOwner: true };
};

export const deleteRoom = async ({ roomId, userId, email }) => {
  const room = await getRoomById(roomId);
  if (!room || roomId === 'sandbox') {
    const err = new Error('Room not found or cannot be deleted');
    err.statusCode = 404;
    throw err;
  }
  if (!isOwner(room, userId, email)) {
    const err = new Error('Only the room owner can delete this room');
    err.statusCode = 403;
    throw err;
  }

  if (isDbConnected()) {
    await CodingRoom.deleteOne({ roomId });
  } else {
    memoryRooms.delete(roomId);
  }
  return { deleted: true, roomId };
};
