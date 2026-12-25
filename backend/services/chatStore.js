import mongoose from 'mongoose';
import ChatMessage from '../models/ChatMessage.js';

// In-memory fallback store used when MongoDB is not connected
const memoryMessages = [];

const isDbConnected = () => mongoose.connection.readyState === 1;

export const makeConversationKey = (a, b) => {
  return [String(a || '').trim().toLowerCase(), String(b || '').trim().toLowerCase()].sort().join('::');
};

const serializeMessage = (doc) => {
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    messageId: plain.messageId,
    conversationKey: plain.conversationKey,
    from: plain.from || {},
    to: plain.to || {},
    text: plain.text,
    readBy: plain.readBy || [],
    timestamp: plain.timestamp ? new Date(plain.timestamp).toISOString() : new Date().toISOString()
  };
};

export const saveChatMessage = async ({ messageId, from, to, text, timestamp }) => {
  const fromKey = String(from?.id || from?.email || '').trim();
  const toKey = String(to?.id || to?.email || '').trim();
  const conversationKey = makeConversationKey(fromKey, toKey);

  const msgObj = {
    conversationKey,
    messageId: messageId || `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    participants: [String(from?.id || ''), String(to?.id || '')].filter(Boolean),
    participantEmails: [String(from?.email || '').toLowerCase(), String(to?.email || '').toLowerCase()].filter(Boolean),
    from: {
      id: String(from?.id || ''),
      name: from?.name || 'Developer',
      email: from?.email || '',
      avatar: from?.avatar || ''
    },
    to: {
      id: String(to?.id || ''),
      name: to?.name || 'Developer',
      email: to?.email || '',
      avatar: to?.avatar || ''
    },
    text: String(text || '').trim(),
    readBy: [fromKey].filter(Boolean),
    timestamp: timestamp ? new Date(timestamp) : new Date()
  };

  if (isDbConnected()) {
    const existing = await ChatMessage.findOne({ messageId: msgObj.messageId });
    if (existing) return serializeMessage(existing);
    const created = await ChatMessage.create(msgObj);
    return serializeMessage(created);
  }

  const existingMem = memoryMessages.find((m) => m.messageId === msgObj.messageId);
  if (existingMem) return serializeMessage(existingMem);
  memoryMessages.push(msgObj);
  return serializeMessage(msgObj);
};

export const getConversationsForUser = async (userId, email) => {
  const uid = String(userId || '').trim();
  const mail = String(email || '').trim().toLowerCase();
  if (!uid && !mail) return [];

  let messages = [];
  if (isDbConnected()) {
    const orCond = [];
    if (uid) orCond.push({ participants: uid });
    if (mail) orCond.push({ participantEmails: mail });
    const docs = await ChatMessage.find({ $or: orCond }).sort({ timestamp: 1 }).limit(500);
    messages = docs.map(serializeMessage);
  } else {
    messages = memoryMessages
      .filter(
        (m) =>
          (uid && m.participants.includes(uid)) ||
          (mail && m.participantEmails.includes(mail))
      )
      .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
      .map(serializeMessage);
  }

  const convMap = new Map();
  for (const msg of messages) {
    const isFromMe =
      (uid && String(msg.from?.id) === uid) ||
      (mail && String(msg.from?.email || '').toLowerCase() === mail);
    const other = isFromMe ? msg.to : msg.from;
    const otherKey = String(other?.id || other?.email || '').toLowerCase();
    if (!otherKey) continue;

    if (!convMap.has(msg.conversationKey)) {
      convMap.set(msg.conversationKey, {
        id: msg.conversationKey,
        otherId: String(other?.id || ''),
        otherName: other?.name || 'Developer',
        otherEmail: other?.email || '',
        otherAvatar: other?.avatar || '',
        messages: [],
        updatedAt: msg.timestamp,
        unreadCount: 0
      });
    }

    const conv = convMap.get(msg.conversationKey);
    // Keep freshest partner profile info
    if (other?.name && other.name !== 'Developer') conv.otherName = other.name;
    if (other?.avatar) conv.otherAvatar = other.avatar;
    if (other?.email) conv.otherEmail = other.email;
    if (other?.id) conv.otherId = String(other.id);

    conv.messages.push(msg);
    conv.updatedAt = msg.timestamp;

    const myReaderKeys = [uid, mail].filter(Boolean);
    const readByMe = (msg.readBy || []).some((r) => myReaderKeys.includes(String(r).toLowerCase()) || myReaderKeys.includes(String(r)));
    if (!isFromMe && !readByMe) {
      conv.unreadCount += 1;
    }
  }

  return Array.from(convMap.values()).sort(
    (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)
  );
};

export const markConversationRead = async (conversationKey, userId, email) => {
  const readerKeys = [String(userId || '').trim(), String(email || '').trim().toLowerCase()].filter(Boolean);
  if (!conversationKey || readerKeys.length === 0) return 0;

  if (isDbConnected()) {
    const res = await ChatMessage.updateMany(
      { conversationKey },
      { $addToSet: { readBy: { $each: readerKeys } } }
    );
    return res.modifiedCount || 0;
  }

  let updated = 0;
  for (const msg of memoryMessages) {
    if (msg.conversationKey !== conversationKey) continue;
    for (const key of readerKeys) {
      if (!msg.readBy.includes(key)) {
        msg.readBy.push(key);
        updated += 1;
      }
    }
  }
  return updated;
};
