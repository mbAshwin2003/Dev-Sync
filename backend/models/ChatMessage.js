import mongoose from 'mongoose';

const ChatMessageSchema = new mongoose.Schema(
  {
    conversationKey: {
      type: String,
      required: true,
      index: true
    },
    messageId: {
      type: String,
      required: true,
      unique: true
    },
    participants: {
      type: [String],
      default: [],
      index: true
    },
    participantEmails: {
      type: [String],
      default: [],
      index: true
    },
    from: {
      id: { type: String, required: true },
      name: { type: String, default: 'Developer' },
      email: { type: String, default: '' },
      avatar: { type: String, default: '' }
    },
    to: {
      id: { type: String, default: '' },
      name: { type: String, default: 'Developer' },
      email: { type: String, default: '' },
      avatar: { type: String, default: '' }
    },
    text: {
      type: String,
      required: true
    },
    readBy: {
      type: [String],
      default: []
    },
    timestamp: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

const ChatMessage = mongoose.model('ChatMessage', ChatMessageSchema);
export default ChatMessage;
