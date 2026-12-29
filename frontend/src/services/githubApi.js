import { API_URL } from '../context/AuthContext';

const getHeaders = (token, user) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token && !token.startsWith('mock-')) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (user?._id || user?.id) headers['x-user-id'] = String(user._id || user.id);
  if (user?.email) headers['x-user-email'] = user.email;
  if (user?.name) headers['x-user-name'] = user.name;
  return headers;
};

const apiRequest = async (path, { method = 'GET', body, token, user } = {}) => {
  const res = await fetch(`${API_URL}/github${path}`, {
    method,
    headers: getHeaders(token, user),
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || `GitHub request failed (${res.status})`);
    err.status = res.status;
    err.code = data.code;
    throw err;
  }
  return data;
};

export const getGitHubStatusApi = (token, user) =>
  apiRequest('/status', { token, user });

export const startGitHubAuthApi = (returnTo, token, user) =>
  apiRequest(`/auth?returnTo=${encodeURIComponent(returnTo || '/profile')}`, { token, user });

export const disconnectGitHubApi = (token, user) =>
  apiRequest('/disconnect', { method: 'DELETE', token, user });

export const fetchRepositoriesApi = ({ visibility = 'all', search = '', page = 1 } = {}, token, user) => {
  const qs = new URLSearchParams({ visibility, page: String(page) });
  if (search) qs.set('search', search);
  return apiRequest(`/repositories?${qs.toString()}`, { token, user });
};

export const linkRepositoryApi = ({ projectId, fullName, owner, repoName }, token, user) =>
  apiRequest('/connect', {
    method: 'POST',
    body: { projectId, fullName, owner, repoName },
    token,
    user
  });

export const getProjectLinkApi = (projectId, token, user) =>
  apiRequest(`/projects/${encodeURIComponent(projectId)}/link`, { token, user });

export const unlinkProjectRepoApi = (projectId, token, user) =>
  apiRequest(`/projects/${encodeURIComponent(projectId)}/link`, { method: 'DELETE', token, user });

export const fetchCommitsApi = (repoId, { projectId, page = 1, perPage = 30, branch = '' } = {}, token, user) => {
  const qs = new URLSearchParams({ projectId: String(projectId || ''), page: String(page), per_page: String(perPage) });
  if (branch) qs.set('branch', branch);
  return apiRequest(`/commits/${encodeURIComponent(repoId)}?${qs.toString()}`, { token, user });
};

export const fetchPullRequestsApi = (repoId, { projectId, state = 'all', perPage = 40 } = {}, token, user) => {
  const qs = new URLSearchParams({ projectId: String(projectId || ''), state, per_page: String(perPage) });
  return apiRequest(`/pull-requests/${encodeURIComponent(repoId)}?${qs.toString()}`, { token, user });
};

export const fetchIssuesApi = (repoId, { projectId, state = 'all', perPage = 50 } = {}, token, user) => {
  const qs = new URLSearchParams({ projectId: String(projectId || ''), state, per_page: String(perPage) });
  return apiRequest(`/issues/${encodeURIComponent(repoId)}?${qs.toString()}`, { token, user });
};

export const createGitHubIssueApi = ({ projectId, title, body = '', labels = [], createTask = true }, token, user) =>
  apiRequest('/issues', {
    method: 'POST',
    body: { projectId, title, body, labels, createTask },
    token,
    user
  });

export const listProjectTasksApi = (projectId, token, user) =>
  apiRequest(`/projects/${encodeURIComponent(projectId)}/tasks`, { token, user });

export const createProjectTaskApi = (projectId, payload, token, user) =>
  apiRequest(`/projects/${encodeURIComponent(projectId)}/tasks`, {
    method: 'POST',
    body: payload,
    token,
    user
  });

export const importIssueAsTaskApi = (projectId, { issue, repoFullName }, token, user) =>
  apiRequest(`/projects/${encodeURIComponent(projectId)}/tasks/import-issue`, {
    method: 'POST',
    body: { issue, repoFullName },
    token,
    user
  });

export const linkTaskToIssueApi = (projectId, taskId, { issue, repoFullName }, token, user) =>
  apiRequest(`/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(taskId)}/link-issue`, {
    method: 'POST',
    body: { issue, repoFullName },
    token,
    user
  });

export const updateProjectTaskApi = (projectId, taskId, payload, token, user) =>
  apiRequest(`/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(taskId)}`, {
    method: 'PATCH',
    body: payload,
    token,
    user
  });

export const deleteProjectTaskApi = (projectId, taskId, token, user) =>
  apiRequest(`/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(taskId)}`, {
    method: 'DELETE',
    token,
    user
  });

export const fetchProjectActivityApi = (projectId, token, user) =>
  apiRequest(`/projects/${encodeURIComponent(projectId)}/activity`, { token, user });
