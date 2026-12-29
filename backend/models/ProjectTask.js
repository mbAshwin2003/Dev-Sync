import mongoose from 'mongoose';

const ProjectTaskSchema = new mongoose.Schema(
  {
    projectId: {
      type: String,
      required: true,
      index: true
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    description: {
      type: String,
      default: ''
    },
    status: {
      type: String,
      enum: ['todo', 'in_progress', 'review', 'done'],
      default: 'todo'
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium'
    },
    labels: {
      type: [String],
      default: []
    },
    assignees: {
      type: [
        {
          login: String,
          avatarUrl: String
        }
      ],
      default: []
    },
    source: {
      type: String,
      enum: ['devsync', 'github'],
      default: 'devsync'
    },
    githubIssue: {
      id: { type: String, default: null },
      number: { type: Number, default: null },
      htmlUrl: { type: String, default: '' },
      state: { type: String, enum: ['open', 'closed', ''], default: '' },
      repoFullName: { type: String, default: '' },
      lastSyncedAt: { type: Date, default: null }
    },
    createdBy: {
      type: String,
      default: 'Developer'
    }
  },
  {
    timestamps: true
  }
);

// Prevent importing the same GitHub issue twice into the same project
ProjectTaskSchema.index(
  { projectId: 1, 'githubIssue.id': 1 },
  {
    unique: true,
    partialFilterExpression: { 'githubIssue.id': { $type: 'string' } }
  }
);

const ProjectTask = mongoose.model('ProjectTask', ProjectTaskSchema);
export default ProjectTask;
