const GITHUB_API_BASE = 'https://api.github.com';
const GITHUB_OAUTH_URL = 'https://github.com/login/oauth/authorize';
const GITHUB_TOKEN_URL = 'https://github.com/login/oauth/access_token';

// Minimum required scopes:
// - read:user: display connected GitHub username and avatar
// - repo: access public/private repos, commits, pull requests, and manage issues
export const GITHUB_OAUTH_SCOPES = 'read:user repo';

export const isGitHubOAuthConfigured = () => {
  return Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET);
};

export const buildGitHubAuthorizeUrl = ({ state, redirectUri }) => {
  if (!process.env.GITHUB_CLIENT_ID) {
    const err = new Error('GitHub OAuth is not configured on the server (missing GITHUB_CLIENT_ID).');
    err.statusCode = 503;
    throw err;
  }
  const params = new URLSearchParams({
    client_id: process.env.GITHUB_CLIENT_ID,
    redirect_uri: redirectUri,
    scope: GITHUB_OAUTH_SCOPES,
    state
  });
  return `${GITHUB_OAUTH_URL}?${params.toString()}`;
};

export const exchangeCodeForToken = async ({ code, redirectUri }) => {
  if (!isGitHubOAuthConfigured()) {
    const err = new Error('GitHub OAuth is not configured on the server.');
    err.statusCode = 503;
    throw err;
  }

  const res = await fetch(GITHUB_TOKEN_URL, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      client_id: process.env.GITHUB_CLIENT_ID,
      client_secret: process.env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: redirectUri
    })
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error || !data.access_token) {
    const err = new Error(data.error_description || data.error || 'Failed to exchange GitHub OAuth code.');
    err.statusCode = 400;
    throw err;
  }

  return {
    accessToken: data.access_token,
    scope: data.scope ? String(data.scope).split(/[,\s]+/).filter(Boolean) : []
  };
};

const handleGitHubResponse = async (res, fallbackMsg) => {
  const remaining = res.headers.get('x-ratelimit-remaining');
  const resetHeader = res.headers.get('x-ratelimit-reset');

  if (res.status === 401) {
    const err = new Error('Your GitHub token has expired or been revoked. Please reconnect your GitHub account.');
    err.statusCode = 401;
    err.code = 'GITHUB_TOKEN_INVALID';
    throw err;
  }

  if (res.status === 403 && remaining === '0') {
    const resetDate = resetHeader ? new Date(Number(resetHeader) * 1000).toLocaleTimeString() : 'shortly';
    const err = new Error(`GitHub API rate limit reached. Please retry after ${resetDate}.`);
    err.statusCode = 429;
    err.code = 'GITHUB_RATE_LIMIT';
    err.resetAt = resetHeader ? Number(resetHeader) * 1000 : null;
    throw err;
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.message || fallbackMsg || `GitHub API error (${res.status})`);
    err.statusCode = res.status >= 400 && res.status < 500 ? res.status : 502;
    throw err;
  }

  return {
    data,
    rateLimit: {
      remaining: remaining !== null ? Number(remaining) : null,
      resetAt: resetHeader ? Number(resetHeader) * 1000 : null
    }
  };
};

const githubRequest = async (accessToken, path, options = {}, fallbackMsg = 'GitHub API request failed') => {
  const res = await fetch(`${GITHUB_API_BASE}${path}`, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${accessToken}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'DevSync-App',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {})
    }
  });
  return handleGitHubResponse(res, fallbackMsg);
};

export const fetchGitHubUser = async (accessToken) => {
  const { data } = await githubRequest(accessToken, '/user', {}, 'Failed to fetch GitHub user profile');
  return {
    githubId: String(data.id),
    username: data.login,
    displayName: data.name || data.login,
    avatarUrl: data.avatar_url || '',
    profileUrl: data.html_url || ''
  };
};

export const fetchUserRepositories = async (accessToken, { page = 1, perPage = 100, visibility = 'all' } = {}) => {
  const params = new URLSearchParams({
    sort: 'updated',
    direction: 'desc',
    per_page: String(Math.min(Number(perPage) || 100, 100)),
    page: String(Number(page) || 1),
    affiliation: 'owner,collaborator,organization_member'
  });
  if (visibility === 'public' || visibility === 'private') {
    params.set('visibility', visibility);
  }

  const { data, rateLimit } = await githubRequest(
    accessToken,
    `/user/repos?${params.toString()}`,
    {},
    'Failed to fetch GitHub repositories'
  );

  const repositories = (Array.isArray(data) ? data : []).map((repo) => ({
    repoId: String(repo.id),
    name: repo.name,
    fullName: repo.full_name,
    owner: repo.owner?.login || '',
    ownerAvatar: repo.owner?.avatar_url || '',
    description: repo.description || '',
    htmlUrl: repo.html_url,
    private: Boolean(repo.private),
    language: repo.language || '',
    defaultBranch: repo.default_branch || 'main',
    openIssuesCount: repo.open_issues_count || 0,
    starsCount: repo.stargazers_count || 0,
    forksCount: repo.forks_count || 0,
    updatedAt: repo.updated_at,
    pushedAt: repo.pushed_at,
    permissions: repo.permissions || {}
  }));

  return { repositories, rateLimit };
};

export const fetchRepositoryByFullName = async (accessToken, owner, repoName) => {
  const { data } = await githubRequest(
    accessToken,
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}`,
    {},
    'Repository not found or access denied'
  );
  return {
    repoId: String(data.id),
    name: data.name,
    fullName: data.full_name,
    owner: data.owner?.login || owner,
    description: data.description || '',
    htmlUrl: data.html_url,
    private: Boolean(data.private),
    language: data.language || '',
    defaultBranch: data.default_branch || 'main',
    openIssuesCount: data.open_issues_count || 0,
    starsCount: data.stargazers_count || 0,
    forksCount: data.forks_count || 0,
    pushedAt: data.pushed_at || null
  };
};

export const fetchCommits = async (accessToken, owner, repoName, { page = 1, perPage = 30, sha = '' } = {}) => {
  const params = new URLSearchParams({
    per_page: String(Math.min(Number(perPage) || 30, 100)),
    page: String(Number(page) || 1)
  });
  if (sha) params.set('sha', sha);

  const { data, rateLimit } = await githubRequest(
    accessToken,
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/commits?${params.toString()}`,
    {},
    'Failed to fetch commits from GitHub'
  );

  const commits = (Array.isArray(data) ? data : []).map((c) => ({
    sha: c.sha,
    shortSha: c.sha ? c.sha.slice(0, 7) : '',
    message: c.commit?.message || '',
    authorName: c.commit?.author?.name || c.author?.login || 'Unknown',
    authorLogin: c.author?.login || '',
    authorEmail: c.commit?.author?.email || '',
    authorAvatar: c.author?.avatar_url || '',
    date: c.commit?.author?.date || c.commit?.committer?.date || null,
    htmlUrl: c.html_url
  }));

  return { commits, rateLimit };
};

export const fetchPullRequests = async (accessToken, owner, repoName, { state = 'all', perPage = 30, page = 1 } = {}) => {
  const apiState = state === 'merged' ? 'closed' : ['open', 'closed', 'all'].includes(state) ? state : 'all';
  const params = new URLSearchParams({
    state: apiState,
    sort: 'updated',
    direction: 'desc',
    per_page: String(Math.min(Number(perPage) || 30, 100)),
    page: String(Number(page) || 1)
  });

  const { data, rateLimit } = await githubRequest(
    accessToken,
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/pulls?${params.toString()}`,
    {},
    'Failed to fetch pull requests from GitHub'
  );

  const mapped = (Array.isArray(data) ? data : []).map((pr) => {
    const isMerged = Boolean(pr.merged_at);
    return {
      id: String(pr.id),
      number: pr.number,
      title: pr.title,
      body: pr.body || '',
      state: isMerged ? 'merged' : pr.state,
      merged: isMerged,
      mergedAt: pr.merged_at || null,
      draft: Boolean(pr.draft),
      authorLogin: pr.user?.login || 'Unknown',
      authorAvatar: pr.user?.avatar_url || '',
      headBranch: pr.head?.ref || '',
      baseBranch: pr.base?.ref || '',
      requestedReviewers: (pr.requested_reviewers || []).map((r) => ({
        login: r.login,
        avatarUrl: r.avatar_url || ''
      })),
      labels: (pr.labels || []).map((l) => (typeof l === 'string' ? l : l.name)),
      htmlUrl: pr.html_url,
      createdAt: pr.created_at,
      updatedAt: pr.updated_at
    };
  });

  const pullRequests =
    state === 'merged'
      ? mapped.filter((pr) => pr.merged)
      : state === 'closed'
        ? mapped.filter((pr) => !pr.merged && pr.state === 'closed')
        : mapped;

  return { pullRequests, rateLimit };
};

export const fetchIssues = async (accessToken, owner, repoName, { state = 'all', perPage = 50, page = 1 } = {}) => {
  const apiState = ['open', 'closed', 'all'].includes(state) ? state : 'all';
  const params = new URLSearchParams({
    state: apiState,
    sort: 'updated',
    direction: 'desc',
    per_page: String(Math.min(Number(perPage) || 50, 100)),
    page: String(Number(page) || 1)
  });

  const { data, rateLimit } = await githubRequest(
    accessToken,
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/issues?${params.toString()}`,
    {},
    'Failed to fetch GitHub issues'
  );

  // Exclude pull requests (GitHub's issues endpoint returns PRs with a `pull_request` field)
  const issues = (Array.isArray(data) ? data : [])
    .filter((item) => !item.pull_request)
    .map((issue) => ({
      id: String(issue.id),
      number: issue.number,
      title: issue.title,
      body: issue.body || '',
      state: issue.state,
      authorLogin: issue.user?.login || 'Unknown',
      authorAvatar: issue.user?.avatar_url || '',
      labels: (issue.labels || []).map((l) => ({
        name: typeof l === 'string' ? l : l.name,
        color: typeof l === 'object' && l?.color ? l.color : '6366f1'
      })),
      assignees: (issue.assignees || []).map((a) => ({
        login: a.login,
        avatarUrl: a.avatar_url || ''
      })),
      commentsCount: issue.comments || 0,
      htmlUrl: issue.html_url,
      createdAt: issue.created_at,
      updatedAt: issue.updated_at
    }));

  return { issues, rateLimit };
};

export const createIssue = async (accessToken, owner, repoName, { title, body = '', labels = [] }) => {
  const { data } = await githubRequest(
    accessToken,
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/issues`,
    {
      method: 'POST',
      body: JSON.stringify({
        title: String(title).trim(),
        body: String(body || ''),
        labels: Array.isArray(labels) ? labels.filter(Boolean) : []
      })
    },
    'Failed to create GitHub issue'
  );

  return {
    id: String(data.id),
    number: data.number,
    title: data.title,
    body: data.body || '',
    state: data.state,
    authorLogin: data.user?.login || 'Unknown',
    authorAvatar: data.user?.avatar_url || '',
    labels: (data.labels || []).map((l) => ({
      name: typeof l === 'string' ? l : l.name,
      color: typeof l === 'object' && l?.color ? l.color : '6366f1'
    })),
    assignees: (data.assignees || []).map((a) => ({
      login: a.login,
      avatarUrl: a.avatar_url || ''
    })),
    htmlUrl: data.html_url,
    createdAt: data.created_at,
    updatedAt: data.updated_at
  };
};

export const updateIssueState = async (accessToken, owner, repoName, issueNumber, nextState) => {
  if (nextState !== 'open' && nextState !== 'closed') {
    throw new Error('Issue state must be "open" or "closed"');
  }
  const { data } = await githubRequest(
    accessToken,
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/issues/${issueNumber}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ state: nextState })
    },
    'Failed to update GitHub issue state'
  );
  return {
    id: String(data.id),
    number: data.number,
    state: data.state,
    htmlUrl: data.html_url,
    updatedAt: data.updated_at
  };
};
