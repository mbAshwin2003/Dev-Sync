import express from 'express';
import passport from 'passport';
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

router.use(optionalAuth);

router.get('/:projectId/files', getWorkspaceFiles);
router.post('/:projectId/files', createWorkspaceFile);
router.put('/:projectId/files/content', saveWorkspaceFileContent);
router.put('/:projectId/files/rename', renameWorkspaceFile);
router.delete('/:projectId/files', removeWorkspaceFile);

export default router;
