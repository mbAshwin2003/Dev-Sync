import mongoose from 'mongoose';
import GitHubConnection from '../models/GitHubConnection.js';
import ProjectGitHubLink from '../models/ProjectGitHubLink.js';
import GitHubWebhookEvent from '../models/GitHubWebhookEvent.js';
import ProjectTask from '../models/ProjectTask.js';
import Project from '../models/Project.js';
import {
  encryptToken,
  decryptToken,
  createOAuthState,
  verifyOAuthState,
  verifyWebhookSignature
} from '../utils/crypto.js';
import {
  isGitHubOAuthConfigured,
  buildGitHubAuthorizeUrl,
  exchangeCodeForToken,
  fetchGitHubUser,
  fetchUserRepositories,
  fetchRepositoryByFullName,
  fetchCommits,
  fetchPullRequests,
  fetchIssues,
  createIssue,
  updateIssueState
} from '../services/githubService.js';

const isDbConnected = () => mongoose.connection.readyState === 1;

// In-memory fallbacks strictly used only when MongoDB is unreachable
const memConnections = new Map();
const memLinks = new Map();
const memEvents = [];
const memDeliveries = new Set();
const memTasks = [];

const getIdentity = (req) => ({
  userId: req.user?._id ? String(req.user._id) : String(req.headers['x-user-id'] || ''),
  email: String(req.user?.email || req.headers['x-user-email'] || '').toLowerCase(),
  name: req.user?.name || String(req.headers['x-user-name'] || 'Developer')
});

const getFrontendOrigin = () => {
  return (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
};

const getCallbackUrl = (req) => {
  if (process.env.GITHUB_CALLBACK_URL) return process.env.GITHUB_CALLBACK_URL;
  const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.get('host');
  return `${protocol}://${host}/api/github/callback`;
};

const sanitizeConnection = (conn) => {
  if (!conn) return null;
  const plain = typeof conn.toObject === 'function' ? conn.toObject() : conn;
  return {
    githubId: plain.githubId,
    username: plain.username,
    displayName: plain.displayName || plain.username,
    avatarUrl: plain.avatarUrl || '',
    profileUrl: plain.profileUrl || '',
    scopes: plain.scopes || [],
    connectedAt: plain.connectedAt,
    lastSyncedAt: plain.lastSyncedAt
  };
};

const getDecryptedTokenForUser = async (userId) => {
  if (!userId) return null;
  let conn = null;
  if (isDbConnected()) {
    conn = await GitHubConnection.findOne({ userId }).select('+accessTokenEncrypted');
  } else {
    conn = memConnections.get(userId) || null;
  }
  if (!conn || !conn.accessTokenEncrypted) return null;
  try {
    const token = decryptToken(conn.accessTokenEncrypted);
    return { token, connection: conn };
  } catch {
    return null;
  }
};

const resolveRepoLink = async (repoIdOrProjectId, queryProjectId = '') => {
  const key = String(queryProjectId || repoIdOrProjectId || '');
  if (isDbConnected()) {
    let link = await ProjectGitHubLink.findOne({
      $or: [{ repoId: String(repoIdOrProjectId) }, { projectId: key }, { fullName: String(repoIdOrProjectId) }]
    });
    return link;
  }
  for (const l of memLinks.values()) {
    if (l.repoId === String(repoIdOrProjectId) || l.projectId === key || l.fullName === String(repoIdOrProjectId)) {
      return l;
    }
  }
  return null;
};

// 1. OAuth Status (never leaks token)
export const getGitHubStatus = async (req, res) => {
  try {
    const { userId } = getIdentity(req);
    const configured = isGitHubOAuthConfigured();
    if (!userId) {
      return res.status(200).json({ configured, connected: false, profile: null });
    }

    const conn = isDbConnected()
      ? await GitHubConnection.findOne({ userId })
      : memConnections.get(userId) || null;

    return res.status(200).json({
      configured,
      connected: Boolean(conn),
      profile: sanitizeConnection(conn)
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// 2. GET /api/github/auth — returns OAuth authorize URL (or redirects if ?redirect=true)
export const startGitHubAuth = async (req, res) => {
  try {
    const { userId, email } = getIdentity(req);
    if (!userId) {
      return res.status(401).json({ message: 'Please sign in to connect your GitHub account.' });
    }

    const returnTo = String(req.query.returnTo || '/profile');
    const state = createOAuthState({ userId, email, returnTo });
    const redirectUri = getCallbackUrl(req);
    const url = buildGitHubAuthorizeUrl({ state, redirectUri });

    if (req.query.redirect === 'true') {
      return res.redirect(url);
    }
    return res.status(200).json({ url });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ message: error.message });
  }
};

// 3. GET /api/github/callback — verifies state, exchanges code, encrypts token
export const handleGitHubCallback = async (req, res) => {
  const frontendOrigin = getFrontendOrigin();
  const { code, state, error: oauthError, error_description: oauthDesc } = req.query;

  if (oauthError) {
    const target = `${frontendOrigin}/profile?github=error&message=${encodeURIComponent(oauthDesc || oauthError)}`;
    return res.redirect(target);
  }

  const parsedState = verifyOAuthState(state);
  if (!parsedState?.userId || !code) {
    return res.redirect(`${frontendOrigin}/profile?github=error&message=${encodeURIComponent('Invalid or expired OAuth state. Please try connecting again.')}`);
  }

  try {
    const redirectUri = getCallbackUrl(req);
    const { accessToken, scope } = await exchangeCodeForToken({ code: String(code), redirectUri });
    const ghUser = await fetchGitHubUser(accessToken);
    const accessTokenEncrypted = encryptToken(accessToken);

    const record = {
      userId: String(parsedState.userId),
      userEmail: String(parsedState.email || ''),
      ...ghUser,
      scopes: scope,
      accessTokenEncrypted,
      connectedAt: new Date(),
      lastSyncedAt: new Date()
    };

    if (isDbConnected()) {
      await GitHubConnection.findOneAndUpdate(
        { userId: record.userId },
        { $set: record },
        { upsert: true, new: true }
      );
    } else {
      memConnections.set(record.userId, record);
    }

    const safePath = parsedState.returnTo && String(parsedState.returnTo).startsWith('/')
      ? parsedState.returnTo
      : '/profile';
    const sep = safePath.includes('?') ? '&' : '?';
    return res.redirect(`${frontendOrigin}${safePath}${sep}github=connected`);
  } catch (error) {
    return res.redirect(`${frontendOrigin}/profile?github=error&message=${encodeURIComponent(error.message || 'GitHub connection failed')}`);
  }
};

// 4. DELETE /api/github/disconnect
export const disconnectGitHub = async (req, res) => {
  try {
    const { userId } = getIdentity(req);
    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }
    if (isDbConnected()) {
      await GitHubConnection.deleteOne({ userId });
    } else {
      memConnections.delete(userId);
    }
    return res.status(200).json({ disconnected: true });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// 5. GET /api/github/repositories
export const listRepositories = async (req, res) => {
  try {
    const { userId } = getIdentity(req);
    const auth = await getDecryptedTokenForUser(userId);
    if (!auth) {
      return res.status(401).json({ message: 'GitHub account is not connected.', code: 'GITHUB_NOT_CONNECTED' });
    }

    const { visibility = 'all', page = 1, search = '' } = req.query;
    const { repositories, rateLimit } = await fetchUserRepositories(auth.token, { visibility, page });

    const q = String(search || '').trim().toLowerCase();
    const filtered = q
      ? repositories.filter(
          (r) =>
            r.name.toLowerCase().includes(q) ||
            r.fullName.toLowerCase().includes(q) ||
            r.description.toLowerCase().includes(q) ||
            r.language.toLowerCase().includes(q)
        )
      : repositories;

    return res.status(200).json({ repositories: filtered, rateLimit });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ message: error.message, code: error.code });
  }
};

// 6. POST /api/github/connect — link a GitHub repository to a Dev-Sync project
export const linkRepositoryToProject = async (req, res) => {
  try {
    const { userId, name: userName } = getIdentity(req);
    const { projectId, owner, repoName, fullName } = req.body;

    if (!projectId || (!fullName && (!owner || !repoName))) {
      return res.status(400).json({ message: 'projectId and repository owner/name are required.' });
    }

    const auth = await getDecryptedTokenForUser(userId);
    if (!auth) {
      return res.status(401).json({ message: 'Connect your GitHub account before linking a repository.', code: 'GITHUB_NOT_CONNECTED' });
    }

    const [resolvedOwner, resolvedRepo] = fullName
      ? String(fullName).split('/')
      : [String(owner), String(repoName)];

    // Verify user actually has access to this repository on GitHub
    const repoDetails = await fetchRepositoryByFullName(auth.token, resolvedOwner, resolvedRepo);

    const linkData = {
      projectId: String(projectId),
      repoId: repoDetails.repoId,
      owner: repoDetails.owner,
      name: repoDetails.name,
      fullName: repoDetails.fullName,
      description: repoDetails.description,
      htmlUrl: repoDetails.htmlUrl,
      private: repoDetails.private,
      language: repoDetails.language,
      defaultBranch: repoDetails.defaultBranch,
      openIssuesCount: repoDetails.openIssuesCount,
      starsCount: repoDetails.starsCount,
      forksCount: repoDetails.forksCount,
      pushedAt: repoDetails.pushedAt ? new Date(repoDetails.pushedAt) : null,
      linkedByUserId: userId,
      linkedByName: userName,
      lastEventAt: new Date()
    };

    let saved;
    if (isDbConnected()) {
      saved = await ProjectGitHubLink.findOneAndUpdate(
        { projectId: String(projectId) },
        { $set: linkData },
        { upsert: true, new: true }
      );
    } else {
      memLinks.set(String(projectId), linkData);
      saved = linkData;
    }

    const io = req.app.get('io');
    io?.to(`workspace:${projectId}`).emit('github:repo-linked', { projectId, link: saved });

    return res.status(200).json({ link: saved });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ message: error.message, code: error.code });
  }
};

// 7. GET /api/github/projects/:projectId/link
export const getProjectLink = async (req, res) => {
  try {
    const { projectId } = req.params;
    const link = isDbConnected()
      ? await ProjectGitHubLink.findOne({ projectId: String(projectId) })
      : memLinks.get(String(projectId)) || null;

    return res.status(200).json({ link });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// 8. DELETE /api/github/projects/:projectId/link
export const unlinkProjectRepository = async (req, res) => {
  try {
    const { projectId } = req.params;
    if (isDbConnected()) {
      await ProjectGitHubLink.deleteOne({ projectId: String(projectId) });
    } else {
      memLinks.delete(String(projectId));
    }
    return res.status(200).json({ unlinked: true });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// 9. GET /api/github/commits/:repoId
export const getRepositoryCommits = async (req, res) => {
  try {
    const { userId } = getIdentity(req);
    const auth = await getDecryptedTokenForUser(userId);
    if (!auth) {
      return res.status(401).json({ message: 'GitHub account not connected.', code: 'GITHUB_NOT_CONNECTED' });
    }

    const link = await resolveRepoLink(req.params.repoId, req.query.projectId);
    if (!link) {
      return res.status(404).json({ message: 'Linked repository not found for this project.' });
    }

    const { commits, rateLimit } = await fetchCommits(auth.token, link.owner, link.name, {
      page: req.query.page || 1,
      perPage: req.query.per_page || 30,
      sha: req.query.branch || link.defaultBranch
    });

    // Annotate commits made by known project members when available
    let memberEmails = new Set();
    let memberNames = new Set();
    if (isDbConnected() && mongoose.Types.ObjectId.isValid(link.projectId)) {
      const proj = await Project.findById(link.projectId).populate('owner', 'name email').populate('members', 'name email');
      if (proj) {
        [proj.owner, ...(proj.members || [])].filter(Boolean).forEach((m) => {
          if (m.email) memberEmails.add(String(m.email).toLowerCase());
          if (m.name) memberNames.add(String(m.name).toLowerCase());
        });
      }
    }

    const enriched = commits.map((c) => ({
      ...c,
      isTeamMember:
        (c.authorEmail && memberEmails.has(c.authorEmail.toLowerCase())) ||
        (c.authorName && memberNames.has(c.authorName.toLowerCase())) ||
        (c.authorLogin && c.authorLogin.toLowerCase() === auth.connection.username.toLowerCase())
    }));

    return res.status(200).json({ commits: enriched, rateLimit, repoFullName: link.fullName });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ message: error.message, code: error.code });
  }
};

// 10. GET /api/github/pull-requests/:repoId
export const getRepositoryPullRequests = async (req, res) => {
  try {
    const { userId } = getIdentity(req);
    const auth = await getDecryptedTokenForUser(userId);
    if (!auth) {
      return res.status(401).json({ message: 'GitHub account not connected.', code: 'GITHUB_NOT_CONNECTED' });
    }

    const link = await resolveRepoLink(req.params.repoId, req.query.projectId);
    if (!link) {
      return res.status(404).json({ message: 'Linked repository not found.' });
    }

    const { pullRequests, rateLimit } = await fetchPullRequests(auth.token, link.owner, link.name, {
      state: req.query.state || 'all',
      perPage: req.query.per_page || 40,
      page: req.query.page || 1
    });

    return res.status(200).json({ pullRequests, rateLimit, repoFullName: link.fullName });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ message: error.message, code: error.code });
  }
};

// 11. GET /api/github/issues/:repoId
export const getRepositoryIssues = async (req, res) => {
  try {
    const { userId } = getIdentity(req);
    const auth = await getDecryptedTokenForUser(userId);
    if (!auth) {
      return res.status(401).json({ message: 'GitHub account not connected.', code: 'GITHUB_NOT_CONNECTED' });
    }

    const link = await resolveRepoLink(req.params.repoId, req.query.projectId);
    if (!link) {
      return res.status(404).json({ message: 'Linked repository not found.' });
    }

    const { issues, rateLimit } = await fetchIssues(auth.token, link.owner, link.name, {
      state: req.query.state || 'all',
      perPage: req.query.per_page || 50,
      page: req.query.page || 1
    });

    // Mark which issues are already imported as Dev-Sync tasks
    const existingTasks = isDbConnected()
      ? await ProjectTask.find({ projectId: link.projectId, 'githubIssue.id': { $ne: null } }).lean()
      : memTasks.filter((t) => t.projectId === link.projectId && t.githubIssue?.id);

    const importedByIssueId = new Map(
      existingTasks.map((t) => [String(t.githubIssue.id), String(t._id || t.id)])
    );

    const enriched = issues.map((issue) => ({
      ...issue,
      linkedTaskId: importedByIssueId.get(String(issue.id)) || null
    }));

    return res.status(200).json({ issues: enriched, rateLimit, repoFullName: link.fullName });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ message: error.message, code: error.code });
  }
};

// 12. POST /api/github/issues — create GitHub issue (and optionally sync as Kanban task)
export const createGitHubIssue = async (req, res) => {
  try {
    const { userId, name: userName } = getIdentity(req);
    const { projectId, title, body = '', labels = [], createTask = true } = req.body;

    if (!projectId || !title || !String(title).trim()) {
      return res.status(400).json({ message: 'projectId and issue title are required.' });
    }

    const auth = await getDecryptedTokenForUser(userId);
    if (!auth) {
      return res.status(401).json({ message: 'GitHub account not connected.', code: 'GITHUB_NOT_CONNECTED' });
    }

    const link = await resolveRepoLink(projectId, projectId);
    if (!link) {
      return res.status(404).json({ message: 'No GitHub repository linked to this project.' });
    }

    const issue = await createIssue(auth.token, link.owner, link.name, {
      title,
      body,
      labels: Array.isArray(labels) ? labels : String(labels || '').split(',').map((l) => l.trim()).filter(Boolean)
    });

    let task = null;
    if (createTask) {
      const taskPayload = {
        projectId: String(projectId),
        title: issue.title,
        description: issue.body,
        status: 'todo',
        priority: 'medium',
        labels: issue.labels.map((l) => l.name),
        assignees: issue.assignees,
        source: 'github',
        githubIssue: {
          id: issue.id,
          number: issue.number,
          htmlUrl: issue.htmlUrl,
          state: issue.state,
          repoFullName: link.fullName,
          lastSyncedAt: new Date()
        },
        createdBy: userName
      };

      if (isDbConnected()) {
        task = await ProjectTask.create(taskPayload);
      } else {
        task = { _id: `task-${Date.now()}`, ...taskPayload, createdAt: new Date().toISOString() };
        memTasks.unshift(task);
      }
    }

    return res.status(201).json({ issue, task });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ message: error.message, code: error.code });
  }
};

// 13. Kanban Tasks CRUD & GitHub Issue Synchronization
export const listProjectTasks = async (req, res) => {
  try {
    const { projectId } = req.params;
    const tasks = isDbConnected()
      ? await ProjectTask.find({ projectId: String(projectId) }).sort({ updatedAt: -1 })
      : memTasks.filter((t) => t.projectId === String(projectId));
    return res.status(200).json({ tasks });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const createProjectTask = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { name: userName } = getIdentity(req);
    const { title, description = '', status = 'todo', priority = 'medium', labels = [] } = req.body;

    if (!title || !String(title).trim()) {
      return res.status(400).json({ message: 'Task title is required.' });
    }

    const payload = {
      projectId: String(projectId),
      title: String(title).trim(),
      description: String(description || ''),
      status: ['todo', 'in_progress', 'review', 'done'].includes(status) ? status : 'todo',
      priority: ['low', 'medium', 'high'].includes(priority) ? priority : 'medium',
      labels: Array.isArray(labels) ? labels : String(labels || '').split(',').map((l) => l.trim()).filter(Boolean),
      source: 'devsync',
      createdBy: userName
    };

    const task = isDbConnected()
      ? await ProjectTask.create(payload)
      : (() => {
          const item = { _id: `task-${Date.now()}`, ...payload, createdAt: new Date().toISOString() };
          memTasks.unshift(item);
          return item;
        })();

    return res.status(201).json({ task });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const importIssueAsTask = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { name: userName } = getIdentity(req);
    const { issue, repoFullName = '' } = req.body;

    if (!issue?.id || !issue?.title) {
      return res.status(400).json({ message: 'Valid GitHub issue payload is required.' });
    }

    if (isDbConnected()) {
      const existing = await ProjectTask.findOne({
        projectId: String(projectId),
        'githubIssue.id': String(issue.id)
      });
      if (existing) {
        return res.status(409).json({ message: `Issue #${issue.number} is already imported as a task.`, task: existing });
      }
    } else {
      const existing = memTasks.find(
        (t) => t.projectId === String(projectId) && String(t.githubIssue?.id) === String(issue.id)
      );
      if (existing) {
        return res.status(409).json({ message: `Issue #${issue.number} is already imported as a task.`, task: existing });
      }
    }

    const payload = {
      projectId: String(projectId),
      title: issue.title,
      description: issue.body || '',
      status: issue.state === 'closed' ? 'done' : 'todo',
      priority: 'medium',
      labels: (issue.labels || []).map((l) => (typeof l === 'string' ? l : l.name)),
      assignees: issue.assignees || [],
      source: 'github',
      githubIssue: {
        id: String(issue.id),
        number: issue.number,
        htmlUrl: issue.htmlUrl || '',
        state: issue.state || 'open',
        repoFullName,
        lastSyncedAt: new Date()
      },
      createdBy: userName
    };

    const task = isDbConnected()
      ? await ProjectTask.create(payload)
      : (() => {
          const item = { _id: `task-${Date.now()}`, ...payload, createdAt: new Date().toISOString() };
          memTasks.unshift(item);
          return item;
        })();

    return res.status(201).json({ task });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'This GitHub issue is already imported.' });
    }
    return res.status(500).json({ message: error.message });
  }
};

export const linkTaskToIssue = async (req, res) => {
  try {
    const { projectId, taskId } = req.params;
    const { issue, repoFullName = '' } = req.body;
    if (!issue?.id || !issue?.number) {
      return res.status(400).json({ message: 'Valid GitHub issue is required.' });
    }

    const issueRef = {
      id: String(issue.id),
      number: issue.number,
      htmlUrl: issue.htmlUrl || '',
      state: issue.state || 'open',
      repoFullName,
      lastSyncedAt: new Date()
    };

    if (isDbConnected() && mongoose.Types.ObjectId.isValid(taskId)) {
      const duplicate = await ProjectTask.findOne({
        projectId: String(projectId),
        'githubIssue.id': String(issue.id),
        _id: { $ne: taskId }
      });
      if (duplicate) {
        return res.status(409).json({ message: `Issue #${issue.number} is already linked to another task.` });
      }
      const updated = await ProjectTask.findOneAndUpdate(
        { _id: taskId, projectId: String(projectId) },
        { $set: { githubIssue: issueRef, source: 'github' } },
        { new: true }
      );
      if (!updated) return res.status(404).json({ message: 'Task not found.' });
      return res.status(200).json({ task: updated });
    }

    const idx = memTasks.findIndex((t) => String(t._id) === String(taskId) && t.projectId === String(projectId));
    if (idx === -1) return res.status(404).json({ message: 'Task not found.' });
    memTasks[idx] = { ...memTasks[idx], githubIssue: issueRef, source: 'github' };
    return res.status(200).json({ task: memTasks[idx] });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const updateProjectTask = async (req, res) => {
  try {
    const { projectId, taskId } = req.params;
    const { userId } = getIdentity(req);
    const { status, title, description, priority, syncToGitHub = true } = req.body;

    let task = null;
    if (isDbConnected() && mongoose.Types.ObjectId.isValid(taskId)) {
      task = await ProjectTask.findOne({ _id: taskId, projectId: String(projectId) });
    } else {
      task = memTasks.find((t) => String(t._id) === String(taskId) && t.projectId === String(projectId));
    }

    if (!task) return res.status(404).json({ message: 'Task not found.' });

    if (status && ['todo', 'in_progress', 'review', 'done'].includes(status)) task.status = status;
    if (title !== undefined) task.title = String(title).trim();
    if (description !== undefined) task.description = String(description);
    if (priority && ['low', 'medium', 'high'].includes(priority)) task.priority = priority;

    let githubSynced = false;
    let syncWarning = '';

    // Synchronize status back to linked GitHub Issue if connected
    if (syncToGitHub && status && task.githubIssue?.number) {
      const desiredGhState = status === 'done' ? 'closed' : 'open';
      if (desiredGhState !== task.githubIssue.state) {
        const auth = await getDecryptedTokenForUser(userId);
        const link = await resolveRepoLink(projectId, projectId);
        if (auth && link) {
          try {
            await updateIssueState(auth.token, link.owner, link.name, task.githubIssue.number, desiredGhState);
            task.githubIssue.state = desiredGhState;
            task.githubIssue.lastSyncedAt = new Date();
            githubSynced = true;
          } catch (err) {
            syncWarning = err.message;
          }
        } else {
          syncWarning = 'Task updated locally. Connect GitHub to sync issue state.';
        }
      }
    }

    if (isDbConnected() && typeof task.save === 'function') {
      await task.save();
    }

    return res.status(200).json({ task, githubSynced, syncWarning });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const deleteProjectTask = async (req, res) => {
  try {
    const { projectId, taskId } = req.params;
    if (isDbConnected() && mongoose.Types.ObjectId.isValid(taskId)) {
      await ProjectTask.deleteOne({ _id: taskId, projectId: String(projectId) });
    } else {
      const idx = memTasks.findIndex((t) => String(t._id) === String(taskId) && t.projectId === String(projectId));
      if (idx !== -1) memTasks.splice(idx, 1);
    }
    return res.status(200).json({ deleted: true });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// 14. GET /api/github/projects/:projectId/activity
export const getProjectGitHubActivity = async (req, res) => {
  try {
    const { projectId } = req.params;
    const events = isDbConnected()
      ? await GitHubWebhookEvent.find({ projectId: String(projectId) }).sort({ receivedAt: -1 }).limit(40)
      : memEvents.filter((e) => e.projectId === String(projectId)).slice(0, 40);

    return res.status(200).json({ events });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// 15. POST /api/github/webhooks — verify signature, deduplicate, sync & broadcast via Socket.io
export const handleGitHubWebhook = async (req, res) => {
  try {
    const secret = process.env.GITHUB_WEBHOOK_SECRET;
    const signature = req.headers['x-hub-signature-256'];
    const eventType = String(req.headers['x-github-event'] || '');
    const deliveryId = String(req.headers['x-github-delivery'] || '');

    if (!secret) {
      return res.status(503).json({ message: 'GITHUB_WEBHOOK_SECRET is not configured on the server.' });
    }

    if (!verifyWebhookSignature(req.rawBody, signature, secret)) {
      return res.status(401).json({ message: 'Invalid webhook signature.' });
    }

    if (!deliveryId) {
      return res.status(400).json({ message: 'Missing X-GitHub-Delivery header.' });
    }

    // Deduplicate webhook delivery IDs
    if (isDbConnected()) {
      const exists = await GitHubWebhookEvent.findOne({ deliveryId });
      if (exists) return res.status(200).json({ ok: true, duplicate: true });
    } else if (memDeliveries.has(deliveryId)) {
      return res.status(200).json({ ok: true, duplicate: true });
    }

    const payload = req.body || {};
    const repoFullName = payload.repository?.full_name || '';
    const actor = payload.sender?.login || 'github';
    const actorAvatar = payload.sender?.avatar_url || '';

    let summary = `${eventType} event received`;
    let url = payload.repository?.html_url || '';
    const action = payload.action || '';
    const metadata = {};

    if (eventType === 'push') {
      const count = (payload.commits || []).length;
      const branch = String(payload.ref || '').replace('refs/heads/', '');
      summary = `${actor} pushed ${count} commit${count === 1 ? '' : 's'} to ${branch}`;
      url = payload.compare || url;
      metadata.branch = branch;
      metadata.commitCount = count;
    } else if (eventType === 'pull_request' && payload.pull_request) {
      const pr = payload.pull_request;
      const stateLabel = pr.merged ? 'merged' : action;
      summary = `${actor} ${stateLabel} PR #${pr.number}: ${pr.title}`;
      url = pr.html_url || url;
      metadata.prNumber = pr.number;
      metadata.merged = Boolean(pr.merged);
    } else if (eventType === 'issues' && payload.issue) {
      const issue = payload.issue;
      summary = `${actor} ${action} issue #${issue.number}: ${issue.title}`;
      url = issue.html_url || url;
      metadata.issueId = String(issue.id);
      metadata.issueNumber = issue.number;
      metadata.issueState = issue.state;
    } else if (eventType === 'ping') {
      return res.status(200).json({ ok: true, pong: true });
    }

    // Find linked project(s) for this repo
    const linkedProjects = isDbConnected()
      ? await ProjectGitHubLink.find({ fullName: repoFullName })
      : Array.from(memLinks.values()).filter((l) => l.fullName === repoFullName);

    const io = req.app.get('io');

    if (linkedProjects.length === 0) {
      memDeliveries.add(deliveryId);
      return res.status(200).json({ ok: true, ignored: 'No linked project for this repository.' });
    }

    for (const link of linkedProjects) {
      const eventDoc = {
        deliveryId: linkedProjects.length === 1 ? deliveryId : `${deliveryId}:${link.projectId}`,
        projectId: link.projectId,
        repoFullName,
        eventType,
        action,
        actor,
        actorAvatar,
        summary,
        url,
        metadata,
        receivedAt: new Date()
      };

      if (isDbConnected()) {
        await GitHubWebhookEvent.create(eventDoc).catch(() => {});
        await ProjectGitHubLink.updateOne({ _id: link._id }, { $set: { lastEventAt: new Date() } });

        // Auto-sync linked Kanban task status when GitHub issue is closed/reopened
        if (eventType === 'issues' && payload.issue) {
          const nextTaskStatus = payload.issue.state === 'closed' ? 'done' : 'todo';
          await ProjectTask.updateMany(
            { projectId: link.projectId, 'githubIssue.id': String(payload.issue.id) },
            {
              $set: {
                'githubIssue.state': payload.issue.state,
                'githubIssue.lastSyncedAt': new Date(),
                ...(action === 'closed' || action === 'reopened' ? { status: nextTaskStatus } : {})
              }
            }
          );
        }
      } else {
        memDeliveries.add(deliveryId);
        memEvents.unshift(eventDoc);
      }

      io?.to(`workspace:${link.projectId}`).emit('github:event', eventDoc);
    }

    return res.status(200).json({ ok: true, eventType, repoFullName });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};
