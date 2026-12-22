import express from 'express';
import passport from 'passport';
import mongoose from 'mongoose';
import Project from '../models/Project.js';
import { findMemoryProjectById } from '../controllers/projectController.js';
import {
  getWorkspaceFiles,
  createWorkspaceFile,
  saveWorkspaceFileContent,
  renameWorkspaceFile,
  removeWorkspaceFile
} from '../controllers/workspaceController.js';

const router = express.Router();

// Attaches req.user when a valid JWT is sent, without blocking mock/offline demo sessions
const optionalAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ') || authHeader.includes('mock-')) {
    return next();
  }
  passport.authenticate('jwt', { session: false }, (err, developer) => {
    if (!err && developer) {
      req.user = developer;
    }
    next();
  })(req, res, next);
};

// Enforce project membership/ownership for non-sandbox workspaces
const requireWorkspaceApproval = async (req, res, next) => {
  const { projectId } = req.params;
  if (!projectId || projectId === 'sandbox') {
    return next();
  }

  const userId = req.user?._id ? String(req.user._id) : String(req.headers['x-user-id'] || '');
  const userEmail = String(req.user?.email || req.headers['x-user-email'] || '').toLowerCase();

  try {
    let project = null;
    if (mongoose.connection.readyState === 1 && mongoose.Types.ObjectId.isValid(projectId)) {
      project = await Project.findById(projectId).populate('owner', 'email').populate('members', 'email');
    } else {
      project = findMemoryProjectById(projectId);
    }

    if (!project) {
      return next();
    }

    const ownerId = String(project.owner?._id || project.owner?.id || project.owner || '');
    const ownerEmail = String(project.owner?.email || '').toLowerCase();
    const isOwner = (userId && ownerId && userId === ownerId) || (userEmail && ownerEmail && userEmail === ownerEmail);

    const members = Array.isArray(project.members) ? project.members : [];
    const isMember = members.some((m) => {
      const mId = String(m?._id || m?.id || m || '');
      const mEmail = String(m?.email || '').toLowerCase();
      return (userId && mId && userId === mId) || (userEmail && mEmail && userEmail === mEmail);
    });

    if (!isOwner && !isMember) {
      return res.status(403).json({
        message: 'Approval from the project owner is required before entering this project.'
      });
    }

    return next();
  } catch (err) {
    return next(err);
  }
};

router.use(optionalAuth);
router.use('/:projectId', requireWorkspaceApproval);

router.get('/:projectId/files', getWorkspaceFiles);
router.post('/:projectId/files', createWorkspaceFile);
router.put('/:projectId/files/content', saveWorkspaceFileContent);
router.put('/:projectId/files/rename', renameWorkspaceFile);
router.delete('/:projectId/files', removeWorkspaceFile);

export default router;
