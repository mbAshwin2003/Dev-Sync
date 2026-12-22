import mongoose from 'mongoose';

const WorkspaceFileSchema = new mongoose.Schema(
  {
    projectId: {
      type: String,
      required: true,
      index: true,
      trim: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    path: {
      type: String,
      required: true,
      trim: true
    },
    parentPath: {
      type: String,
      default: '',
      trim: true
    },
    type: {
      type: String,
      enum: ['file', 'folder'],
      required: true
    },
    language: {
      type: String,
      default: 'plaintext'
    },
    content: {
      type: String,
      default: ''
    },
    updatedBy: {
      type: String,
      default: 'DevSync'
    }
  },
  {
    timestamps: true
  }
);

WorkspaceFileSchema.index({ projectId: 1, path: 1 }, { unique: true });

const WorkspaceFile = mongoose.model('WorkspaceFile', WorkspaceFileSchema);
export default WorkspaceFile;
