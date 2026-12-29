import express from 'express';
import passport from 'passport';
import {
  getGitHubStatus,
  startGitHubAuth,
  handleGitHubCallback,
  disconnectGitHub,
  listRepositories,
  linkRepositoryToProject,
  getProjectLink,
  unlinkProjectRepository,
  getRepositoryCommits,
  getRepositoryPullRequests,
  getRepositoryIssues,
  createGitHubIssue,
  listProjectTasks,
  createProjectTask,
  importIssueAsTask,
  linkTaskToIssue,
  updateProjectTask,
  deleteProjectTask,
  getProjectGitHubActivity,
  handleGitHubWebhook
} from '../controllers/githubController.js';

const router = express.Router();

// Attaches req.user when a valid JWT is sent; falls back to x-user-* headers for mock demo sessions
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

// Public GitHub callbacks (authenticated via signed OAuth state / HMAC webhook signature)
router.get('/callback', handleGitHubCallback);
router.post('/webhooks', handleGitHubWebhook);

// User-scoped GitHub endpoints
router.use(optionalAuth);

router.get('/status', getGitHubStatus);
router.get('/auth', startGitHubAuth);
router.delete('/disconnect', disconnectGitHub);
router.get('/repositories', listRepositories);
router.post('/connect', linkRepositoryToProject);

router.get('/projects/:projectId/link', getProjectLink);
router.delete('/projects/:projectId/link', unlinkProjectRepository);
router.get('/projects/:projectId/activity', getProjectGitHubActivity);

router.get('/commits/:repoId', getRepositoryCommits);
router.get('/pull-requests/:repoId', getRepositoryPullRequests);
router.get('/issues/:repoId', getRepositoryIssues);
router.post('/issues', createGitHubIssue);

// Kanban Task & GitHub Issue sync routes
router.get('/projects/:projectId/tasks', listProjectTasks);
router.post('/projects/:projectId/tasks', createProjectTask);
router.post('/projects/:projectId/tasks/import-issue', importIssueAsTask);
router.post('/projects/:projectId/tasks/:taskId/link-issue', linkTaskToIssue);
router.patch('/projects/:projectId/tasks/:taskId', updateProjectTask);
router.delete('/projects/:projectId/tasks/:taskId', deleteProjectTask);

export default router;
