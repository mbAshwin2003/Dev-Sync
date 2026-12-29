import mongoose from 'mongoose';

const ProjectGitHubLinkSchema = new mongoose.Schema(
  {
    projectId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    repoId: {
      type: String,
      required: true,
      index: true
    },
    owner: {
      type: String,
      required: true
    },
    name: {
      type: String,
      required: true
    },
    fullName: {
      type: String,
      required: true,
      index: true
    },
    description: {
      type: String,
      default: ''
    },
    htmlUrl: {
      type: String,
      required: true
    },
    private: {
      type: Boolean,
      default: false
    },
    language: {
      type: String,
      default: ''
    },
    defaultBranch: {
      type: String,
      default: 'main'
    },
    openIssuesCount: {
      type: Number,
      default: 0
    },
    starsCount: {
      type: Number,
      default: 0
    },
    forksCount: {
      type: Number,
      default: 0
    },
    pushedAt: {
      type: Date,
      default: null
    },
    linkedByUserId: {
      type: String,
      required: true
    },
    linkedByName: {
      type: String,
      default: 'Developer'
    },
    lastEventAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

const ProjectGitHubLink = mongoose.model('ProjectGitHubLink', ProjectGitHubLinkSchema);
export default ProjectGitHubLink;
