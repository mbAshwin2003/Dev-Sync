import mongoose from 'mongoose';

const GitHubConnectionSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    userEmail: {
      type: String,
      default: '',
      index: true
    },
    githubId: {
      type: String,
      required: true
    },
    username: {
      type: String,
      required: true
    },
    displayName: {
      type: String,
      default: ''
    },
    avatarUrl: {
      type: String,
      default: ''
    },
    profileUrl: {
      type: String,
      default: ''
    },
    scopes: {
      type: [String],
      default: []
    },
    accessTokenEncrypted: {
      type: String,
      required: true,
      select: false
    },
    connectedAt: {
      type: Date,
      default: Date.now
    },
    lastSyncedAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

const GitHubConnection = mongoose.model('GitHubConnection', GitHubConnectionSchema);
export default GitHubConnection;
