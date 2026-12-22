import mongoose from 'mongoose';

const NotificationSchema = new mongoose.Schema(
  {
    recipientId: {
      type: String,
      required: true,
      index: true
    },
    recipientEmail: {
      type: String,
      default: '',
      index: true
    },
    senderId: {
      type: String,
      required: true
    },
    senderName: {
      type: String,
      required: true
    },
    senderEmail: {
      type: String,
      default: ''
    },
    senderAvatar: {
      type: String,
      default: ''
    },
    projectId: {
      type: String,
      required: true
    },
    projectTitle: {
      type: String,
      required: true
    },
    type: {
      type: String,
      enum: ['join_request', 'request_accepted', 'request_declined'],
      default: 'join_request'
    },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'declined', 'info'],
      default: 'pending'
    },
    read: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

const Notification = mongoose.model('Notification', NotificationSchema);
export default Notification;
