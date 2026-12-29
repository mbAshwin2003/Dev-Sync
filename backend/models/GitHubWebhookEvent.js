import mongoose from 'mongoose';

const GitHubWebhookEventSchema = new mongoose.Schema(
  {
    deliveryId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    projectId: {
      type: String,
      default: '',
      index: true
    },
    repoFullName: {
      type: String,
      required: true,
      index: true
    },
    eventType: {
      type: String,
      required: true
    },
    action: {
      type: String,
      default: ''
    },
    actor: {
      type: String,
      default: ''
    },
    actorAvatar: {
      type: String,
      default: ''
    },
    summary: {
      type: String,
      required: true
    },
    url: {
      type: String,
      default: ''
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    receivedAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

const GitHubWebhookEvent = mongoose.model('GitHubWebhookEvent', GitHubWebhookEventSchema);
export default GitHubWebhookEvent;
