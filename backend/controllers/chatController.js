import { saveChatMessage, getConversationsForUser, markConversationRead } from '../services/chatStore.js';

const getIdentityFromRequest = (req) => {
  const userId = req.user?._id ? String(req.user._id) : String(req.headers['x-user-id'] || req.query.userId || '');
  const email = req.user?.email || String(req.headers['x-user-email'] || req.query.email || '');
  const name = req.user?.name || String(req.headers['x-user-name'] || 'Developer');
  const avatar = req.user?.avatar || '';
  return { userId, email, name, avatar };
};

export const listConversations = async (req, res) => {
  try {
    const { userId, email } = getIdentityFromRequest(req);
    const conversations = await getConversationsForUser(userId, email);
    return res.status(200).json({ conversations });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const sendMessageRest = async (req, res) => {
  try {
    const { userId, email, name, avatar } = getIdentityFromRequest(req);
    const { to, text, messageId, from } = req.body;

    if (!text || !String(text).trim()) {
      return res.status(400).json({ message: 'Message text is required' });
    }
    if (!to?.id && !to?.email) {
      return res.status(400).json({ message: 'Recipient id or email is required' });
    }

    const saved = await saveChatMessage({
      messageId,
      from: {
        id: userId || from?.id || email,
        name: name || from?.name || 'Developer',
        email: email || from?.email || '',
        avatar: avatar || from?.avatar || ''
      },
      to,
      text: String(text).trim()
    });

    const io = req.app.get('io');
    if (io) {
      if (saved.to?.id) io.to(`user:${saved.to.id}`).emit('chat:message', saved);
      if (saved.to?.email) io.to(`user:${saved.to.email}`).emit('chat:message', saved);
      if (saved.from?.id) io.to(`user:${saved.from.id}`).emit('chat:message', { ...saved, fromMe: true });
      if (saved.from?.email) io.to(`user:${saved.from.email}`).emit('chat:message', { ...saved, fromMe: true });
    }

    return res.status(201).json({ message: saved });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const markChatRead = async (req, res) => {
  try {
    const { userId, email } = getIdentityFromRequest(req);
    const { conversationKey } = req.body;
    const updated = await markConversationRead(conversationKey, userId, email);
    return res.status(200).json({ updated });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};
