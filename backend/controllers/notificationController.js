import mongoose from 'mongoose';
import Notification from '../models/Notification.js';
import Project from '../models/Project.js';
import { addMemberToMemoryProject } from './projectController.js';

// In-memory fallback store when MongoDB is not connected
const memoryNotifications = [];

const isDbConnected = () => mongoose.connection.readyState === 1;

const serializeNotification = (doc) => {
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    _id: String(plain._id || plain.id),
    recipientId: plain.recipientId,
    recipientEmail: plain.recipientEmail || '',
    senderId: plain.senderId,
    senderName: plain.senderName,
    senderEmail: plain.senderEmail || '',
    senderAvatar: plain.senderAvatar || '',
    projectId: plain.projectId,
    projectTitle: plain.projectTitle,
    type: plain.type,
    status: plain.status,
    read: Boolean(plain.read),
    createdAt: plain.createdAt || new Date().toISOString()
  };
};

const getIdentityFromRequest = (req) => {
  const userId = req.user?._id ? String(req.user._id) : String(req.headers['x-user-id'] || req.query.userId || '');
  const email = req.user?.email || String(req.headers['x-user-email'] || req.query.email || '');
  return { userId, email };
};

const emitToUser = (io, recipientId, recipientEmail, event, payload) => {
  if (!io) return;
  if (recipientId) io.to(`user:${recipientId}`).emit(event, payload);
  if (recipientEmail) io.to(`user:${recipientEmail}`).emit(event, payload);
};

export const getNotifications = async (req, res) => {
  try {
    const { userId, email } = getIdentityFromRequest(req);
    if (!userId && !email) {
      return res.status(200).json({ incoming: [], sent: [] });
    }

    if (isDbConnected()) {
      const incomingOr = [];
      const sentOr = [];
      if (userId) {
        incomingOr.push({ recipientId: userId });
        sentOr.push({ senderId: userId });
      }
      if (email) {
        incomingOr.push({ recipientEmail: email });
        sentOr.push({ senderEmail: email });
      }

      const [incoming, sent] = await Promise.all([
        Notification.find({ $or: incomingOr }).sort({ createdAt: -1 }).limit(50),
        Notification.find({ $or: sentOr, type: 'join_request' }).sort({ createdAt: -1 }).limit(50)
      ]);
      return res.status(200).json({
        incoming: incoming.map(serializeNotification),
        sent: sent.map(serializeNotification)
      });
    }

    const incoming = memoryNotifications
      .filter((n) => (userId && n.recipientId === userId) || (email && n.recipientEmail === email))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const sent = memoryNotifications
      .filter(
        (n) =>
          n.type === 'join_request' &&
          ((userId && n.senderId === userId) || (email && n.senderEmail === email))
      )
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return res.status(200).json({
      incoming: incoming.map(serializeNotification),
      sent: sent.map(serializeNotification)
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const createJoinRequestNotification = async (req, res) => {
  try {
    const {
      projectId,
      projectTitle,
      recipientId,
      recipientEmail,
      senderId,
      senderName,
      senderEmail,
      senderAvatar
    } = req.body;

    const resolvedSenderId = req.user?._id ? String(req.user._id) : String(senderId || '');
    const resolvedSenderName = req.user?.name || senderName || 'Developer';
    const resolvedSenderEmail = req.user?.email || senderEmail || '';
    const resolvedSenderAvatar = req.user?.avatar || senderAvatar || '';

    if (!projectId || !recipientId) {
      return res.status(400).json({ message: 'projectId and recipientId are required' });
    }

    const io = req.app.get('io');

    if (isDbConnected()) {
      const existing = await Notification.findOne({
        projectId: String(projectId),
        senderId: resolvedSenderId,
        type: 'join_request',
        status: 'pending'
      });

      if (existing) {
        return res.status(200).json({ notification: serializeNotification(existing), duplicate: true });
      }

      const created = await Notification.create({
        recipientId: String(recipientId),
        recipientEmail: recipientEmail || '',
        senderId: resolvedSenderId,
        senderName: resolvedSenderName,
        senderEmail: resolvedSenderEmail,
        senderAvatar: resolvedSenderAvatar,
        projectId: String(projectId),
        projectTitle: projectTitle || 'Untitled Project',
        type: 'join_request',
        status: 'pending',
        read: false
      });

      const serialized = serializeNotification(created);
      emitToUser(io, serialized.recipientId, serialized.recipientEmail, 'notification:new', serialized);
      return res.status(201).json({ notification: serialized });
    }

    const existingMem = memoryNotifications.find(
      (n) =>
        n.projectId === String(projectId) &&
        n.senderId === resolvedSenderId &&
        n.type === 'join_request' &&
        n.status === 'pending'
    );
    if (existingMem) {
      return res.status(200).json({ notification: serializeNotification(existingMem), duplicate: true });
    }

    const memItem = {
      _id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      recipientId: String(recipientId),
      recipientEmail: recipientEmail || '',
      senderId: resolvedSenderId,
      senderName: resolvedSenderName,
      senderEmail: resolvedSenderEmail,
      senderAvatar: resolvedSenderAvatar,
      projectId: String(projectId),
      projectTitle: projectTitle || 'Untitled Project',
      type: 'join_request',
      status: 'pending',
      read: false,
      createdAt: new Date().toISOString()
    };

    memoryNotifications.unshift(memItem);
    emitToUser(io, memItem.recipientId, memItem.recipientEmail, 'notification:new', memItem);
    return res.status(201).json({ notification: memItem });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const respondToNotification = async (req, res) => {
  try {
    const { id } = req.params;
    const { action } = req.body; // 'accept' | 'decline'
    if (action !== 'accept' && action !== 'decline') {
      return res.status(400).json({ message: 'Action must be "accept" or "decline"' });
    }

    const nextStatus = action === 'accept' ? 'accepted' : 'declined';
    const responseType = action === 'accept' ? 'request_accepted' : 'request_declined';
    const io = req.app.get('io');

    if (isDbConnected() && mongoose.Types.ObjectId.isValid(id)) {
      const notif = await Notification.findById(id);
      if (!notif) {
        return res.status(404).json({ message: 'Notification not found' });
      }

      notif.status = nextStatus;
      notif.read = true;
      await notif.save();

      if (action === 'accept' && mongoose.Types.ObjectId.isValid(notif.projectId) && mongoose.Types.ObjectId.isValid(notif.senderId)) {
        await Project.findByIdAndUpdate(notif.projectId, {
          $addToSet: { members: notif.senderId }
        }).catch(() => {});
      }

      const replyNotif = await Notification.create({
        recipientId: notif.senderId,
        recipientEmail: notif.senderEmail || '',
        senderId: notif.recipientId,
        senderName: req.user?.name || 'Project Owner',
        senderEmail: req.user?.email || notif.recipientEmail || '',
        senderAvatar: req.user?.avatar || '',
        projectId: notif.projectId,
        projectTitle: notif.projectTitle,
        type: responseType,
        status: 'info',
        read: false
      });

      const serializedReply = serializeNotification(replyNotif);
      emitToUser(io, serializedReply.recipientId, serializedReply.recipientEmail, 'notification:new', serializedReply);

      return res.status(200).json({ notification: serializeNotification(notif) });
    }

    const idx = memoryNotifications.findIndex((n) => String(n._id) === String(id));
    if (idx === -1) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    memoryNotifications[idx] = {
      ...memoryNotifications[idx],
      status: nextStatus,
      read: true
    };

    const target = memoryNotifications[idx];
    if (action === 'accept') {
      addMemberToMemoryProject(target.projectId, {
        id: target.senderId,
        name: target.senderName,
        email: target.senderEmail,
        avatar: target.senderAvatar
      });
    }
    const replyMem = {
      _id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      recipientId: target.senderId,
      recipientEmail: target.senderEmail || '',
      senderId: target.recipientId,
      senderName: req.user?.name || 'Project Owner',
      senderEmail: req.user?.email || target.recipientEmail || '',
      senderAvatar: req.user?.avatar || '',
      projectId: target.projectId,
      projectTitle: target.projectTitle,
      type: responseType,
      status: 'info',
      read: false,
      createdAt: new Date().toISOString()
    };
    memoryNotifications.unshift(replyMem);
    emitToUser(io, replyMem.recipientId, replyMem.recipientEmail, 'notification:new', replyMem);

    return res.status(200).json({ notification: memoryNotifications[idx] });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const markAllNotificationsRead = async (req, res) => {
  try {
    const { userId, email } = getIdentityFromRequest(req);
    if (!userId && !email) {
      return res.status(200).json({ updated: 0 });
    }

    if (isDbConnected()) {
      const orConditions = [];
      if (userId) orConditions.push({ recipientId: userId });
      if (email) orConditions.push({ recipientEmail: email });

      const result = await Notification.updateMany({ $or: orConditions, read: false }, { $set: { read: true } });
      return res.status(200).json({ updated: result.modifiedCount || 0 });
    }

    let count = 0;
    memoryNotifications.forEach((n) => {
      if (((userId && n.recipientId === userId) || (email && n.recipientEmail === email)) && !n.read) {
        n.read = true;
        count += 1;
      }
    });
    return res.status(200).json({ updated: count });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};
