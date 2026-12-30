import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { io } from 'socket.io-client';
import {
  Github,
  ArrowLeft,
  GitCommitHorizontal,
  GitPullRequest,
  CircleDot,
  Activity,
  Kanban,
  RefreshCw,
  ExternalLink,
  Link2,
  Unlink,
  Plus,
  Search,
  Lock,
  Globe,
  CheckCircle2,
  AlertCircle,
  GitMerge,
  XCircle,
  X,
  Trash2,
  Download
} from 'lucide-react';
import { useAuth, API_URL } from '../context/AuthContext';
import { getSocketServerUrl } from '../services/workspaceApi';
import GitHubConnectCard from '../components/github/GitHubConnectCard';
import {
  getProjectLinkApi,
  fetchRepositoriesApi,
  linkRepositoryApi,
  unlinkProjectRepoApi,
  fetchCommitsApi,
  fetchPullRequestsApi,
  fetchIssuesApi,
  createGitHubIssueApi,
  listProjectTasksApi,
  createProjectTaskApi,
  importIssueAsTaskApi,
  linkTaskToIssueApi,
  updateProjectTaskApi,
  deleteProjectTaskApi,
  fetchProjectActivityApi
} from '../services/githubApi';
import './ProjectGitHub.css';

const KANBAN_COLUMNS = [
  { id: 'todo', label: 'To Do' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'review', label: 'Review' },
  { id: 'done', label: 'Done' }
];

const formatDate = (iso) => {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return '—';
  }
};

const formatDateTime = (iso) => {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '—';
  }
};

const ProjectGitHub = () => {
  const { projectId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, token } = useAuth();

  const [projectTitle, setProjectTitle] = useState('Project');
  const [ghConnected, setGhConnected] = useState(false);
  const [link, setLink] = useState(null);
  const [activeTab, setActiveTab] = useState('overview'); // overview | commits | prs | tasks | activity

  // Data states
  const [commits, setCommits] = useState([]);
  const [pullRequests, setPullRequests] = useState([]);
  const [prFilter, setPrFilter] = useState('all'); // all | open | closed | merged
  const [issues, setIssues] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [activity, setActivity] = useState([]);

  // Loading & error states
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Repo Selector modal
  const [repoModalOpen, setRepoModalOpen] = useState(false);
  const [repos, setRepos] = useState([]);
  const [reposLoading, setReposLoading] = useState(false);
  const [repoSearch, setRepoSearch] = useState('');
  const [repoVis, setRepoVis] = useState('all');

  // Issue / Task creation modals
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [issueTitle, setIssueTitle] = useState('');
  const [issueBody, setIssueBody] = useState('');
  const [issueLabels, setIssueLabels] = useState('');
  const [autoImportIssue, setAutoImportIssue] = useState(true);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskPriority, setTaskPriority] = useState('medium');

  const [linkingTask, setLinkingTask] = useState(null);
  const toastTimerRef = useRef(null);
  const linkRef = useRef(null);
  const ghConnectedRef = useRef(false);

  useEffect(() => {
    linkRef.current = link;
  }, [link]);

  useEffect(() => {
    ghConnectedRef.current = ghConnected;
  }, [ghConnected]);

  const handleStatusChange = useCallback((s) => {
    setGhConnected(Boolean(s?.connected));
  }, []);

  const showToast = useCallback((msg) => {
    setToast(msg);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(''), 3200);
  }, []);

  // Handle OAuth callback query params
  useEffect(() => {
    const ghResult = searchParams.get('github');
    const msg = searchParams.get('message');
    if (ghResult === 'connected') {
      showToast('GitHub account connected successfully!');
      setSearchParams({}, { replace: true });
    } else if (ghResult === 'error') {
      setError(msg || 'GitHub OAuth connection failed.');
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, showToast]);

  // Fetch project title
  useEffect(() => {
    if (!projectId) return;
    fetch(`${API_URL}/projects/${encodeURIComponent(projectId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.title && setProjectTitle(d.title))
      .catch(() => {});
  }, [projectId]);

  const loadRepoData = useCallback(
    async (activeLink, { isRefresh = false } = {}) => {
      if (!activeLink) return;
      if (isRefresh) setRefreshing(true);
      setError('');
      try {
        const [commitRes, prRes, issueRes, actRes] = await Promise.all([
          fetchCommitsApi(activeLink.repoId, { projectId, perPage: 30 }, token, user),
          fetchPullRequestsApi(activeLink.repoId, { projectId, state: 'all', perPage: 40 }, token, user),
          fetchIssuesApi(activeLink.repoId, { projectId, state: 'all', perPage: 50 }, token, user),
          fetchProjectActivityApi(projectId, token, user)
        ]);
        setCommits(commitRes.commits || []);
        setPullRequests(prRes.pullRequests || []);
        setIssues(issueRes.issues || []);
        setActivity(actRes.events || []);
      } catch (err) {
        setError(err.message || 'Failed to fetch data from GitHub API.');
      } finally {
        setRefreshing(false);
      }
    },
    [projectId, token, user]
  );

  const loadInitial = useCallback(async () => {
    setLoading(true);
    try {
      const [linkRes, taskRes] = await Promise.all([
        getProjectLinkApi(projectId, token, user),
        listProjectTasksApi(projectId, token, user)
      ]);
      setLink(linkRes.link || null);
      setTasks(taskRes.tasks || []);
      if (linkRes.link && ghConnected) {
        await loadRepoData(linkRes.link);
      }
    } catch (err) {
      setError(err.message || 'Failed to load GitHub project data.');
    } finally {
      setLoading(false);
    }
  }, [projectId, token, user, ghConnected, loadRepoData]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  // Real-time webhook updates via Socket.io
  useEffect(() => {
    if (!projectId) return undefined;
    const socket = io(getSocketServerUrl(), { transports: ['websocket', 'polling'] });
    socket.on('connect', () => {
      socket.emit('workspace:join', {
        projectId,
        user: { id: user?._id || user?.id || 'viewer', name: user?.name || 'Viewer', avatar: user?.avatar || '' }
      });
    });

    socket.on('github:event', (eventDoc) => {
      setActivity((prev) => [eventDoc, ...prev.filter((e) => e.deliveryId !== eventDoc.deliveryId)]);
      showToast(`GitHub: ${eventDoc.summary}`);
      if (linkRef.current && ghConnectedRef.current) {
        loadRepoData(linkRef.current, { isRefresh: true });
      }
      listProjectTasksApi(projectId, token, user)
        .then((res) => setTasks(res.tasks || []))
        .catch(() => {});
    });

    socket.on('github:repo-linked', ({ link: nextLink }) => {
      if (nextLink) setLink(nextLink);
    });

    return () => {
      socket.disconnect();
    };
  }, [projectId, user, token, loadRepoData, showToast]);

  const openRepoSelector = async () => {
    setRepoModalOpen(true);
    setReposLoading(true);
    setError('');
    try {
      const data = await fetchRepositoriesApi({ visibility: repoVis, search: repoSearch }, token, user);
      setRepos(data.repositories || []);
    } catch (err) {
      setError(err.message || 'Could not load repositories.');
    } finally {
      setReposLoading(false);
    }
  };

  useEffect(() => {
    if (!repoModalOpen || !ghConnected) return;
    const t = setTimeout(() => {
      setReposLoading(true);
      fetchRepositoriesApi({ visibility: repoVis, search: repoSearch }, token, user)
        .then((d) => setRepos(d.repositories || []))
        .catch((err) => setError(err.message))
        .finally(() => setReposLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [repoSearch, repoVis, repoModalOpen, ghConnected, token, user]);

  const handleLinkRepo = async (repo) => {
    try {
      const { link: savedLink } = await linkRepositoryApi(
        { projectId, fullName: repo.fullName, owner: repo.owner, repoName: repo.name },
        token,
        user
      );
      setLink(savedLink);
      setRepoModalOpen(false);
      showToast(`Linked ${repo.fullName}`);
      await loadRepoData(savedLink, { isRefresh: true });
    } catch (err) {
      setError(err.message || 'Failed to link repository.');
    }
  };

  const handleUnlinkRepo = async () => {
    try {
      await unlinkProjectRepoApi(projectId, token, user);
      setLink(null);
      setCommits([]);
      setPullRequests([]);
      setIssues([]);
      showToast('Repository unlinked from project.');
    } catch (err) {
      setError(err.message || 'Failed to unlink repository.');
    }
  };

  const handleCreateIssue = async (e) => {
    e.preventDefault();
    if (!issueTitle.trim()) return;
    try {
      const { issue, task } = await createGitHubIssueApi(
        {
          projectId,
          title: issueTitle.trim(),
          body: issueBody,
          labels: issueLabels.split(',').map((l) => l.trim()).filter(Boolean),
          createTask: autoImportIssue
        },
        token,
        user
      );
      setIssues((prev) => [{ ...issue, linkedTaskId: task?._id || null }, ...prev]);
      if (task) setTasks((prev) => [task, ...prev]);
      setIssueTitle('');
      setIssueBody('');
      setIssueLabels('');
      setIssueModalOpen(false);
      showToast(`Created GitHub issue #${issue.number}`);
    } catch (err) {
      setError(err.message || 'Failed to create GitHub issue.');
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    try {
      const { task } = await createProjectTaskApi(
        projectId,
        { title: taskTitle.trim(), description: taskDesc, priority: taskPriority },
        token,
        user
      );
      setTasks((prev) => [task, ...prev]);
      setTaskTitle('');
      setTaskDesc('');
      setTaskPriority('medium');
      setTaskModalOpen(false);
      showToast('Created Dev-Sync task.');
    } catch (err) {
      setError(err.message || 'Failed to create task.');
    }
  };

  const handleImportIssue = async (issue) => {
    try {
      const { task } = await importIssueAsTaskApi(
        projectId,
        { issue, repoFullName: link?.fullName || '' },
        token,
        user
      );
      setTasks((prev) => [task, ...prev]);
      setIssues((prev) => prev.map((i) => (i.id === issue.id ? { ...i, linkedTaskId: task._id } : i)));
      showToast(`Imported issue #${issue.number} as Kanban task`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleLinkTaskToIssue = async (task, issue) => {
    try {
      const { task: updated } = await linkTaskToIssueApi(
        projectId,
        task._id,
        { issue, repoFullName: link?.fullName || '' },
        token,
        user
      );
      setTasks((prev) => prev.map((t) => (t._id === updated._id ? updated : t)));
      setIssues((prev) => prev.map((i) => (i.id === issue.id ? { ...i, linkedTaskId: updated._id } : i)));
      setLinkingTask(null);
      showToast(`Linked task to issue #${issue.number}`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleTaskStatusChange = async (task, nextStatus) => {
    try {
      const res = await updateProjectTaskApi(
        projectId,
        task._id,
        { status: nextStatus, syncToGitHub: true },
        token,
        user
      );
      setTasks((prev) => prev.map((t) => (t._id === task._id ? res.task : t)));
      if (res.githubSynced) {
        showToast(`Task moved & synced with GitHub issue #${task.githubIssue?.number}`);
        setIssues((prev) =>
          prev.map((i) =>
            i.id === task.githubIssue?.id ? { ...i, state: nextStatus === 'done' ? 'closed' : 'open' } : i
          )
        );
      } else if (res.syncWarning) {
        showToast(res.syncWarning);
      }
    } catch (err) {
      setError(err.message || 'Failed to update task status.');
    }
  };

  const handleDeleteTask = async (taskId) => {
    try {
      await deleteProjectTaskApi(projectId, taskId, token, user);
      setTasks((prev) => prev.filter((t) => t._id !== taskId));
      showToast('Task removed.');
    } catch (err) {
      setError(err.message);
    }
  };

  // Filtered PRs & KPI counts
  const openPrCount = useMemo(() => pullRequests.filter((p) => p.state === 'open').length, [pullRequests]);
  const mergedPrCount = useMemo(() => pullRequests.filter((p) => p.merged).length, [pullRequests]);
  const openIssuesCount = useMemo(() => issues.filter((i) => i.state === 'open').length, [issues]);

  const filteredPRs = useMemo(() => {
    if (prFilter === 'all') return pullRequests;
    if (prFilter === 'merged') return pullRequests.filter((p) => p.merged);
    if (prFilter === 'closed') return pullRequests.filter((p) => !p.merged && p.state === 'closed');
    return pullRequests.filter((p) => p.state === prFilter);
  }, [pullRequests, prFilter]);

  return (
    <div className="container gh-page">
      <div className="gh-header">
        <div>
          <Link to="/dashboard" className="gh-back-link">
            <ArrowLeft size={14} /> Back to Dashboard
          </Link>
          <h1 className="gh-title">
            <Github size={28} />
            {projectTitle} <span className="gradient-text">GitHub</span>
          </h1>
          <p className="gh-subtitle">
            Track real commits, pull requests, repository activity, and synchronize Kanban tasks with GitHub Issues.
          </p>
        </div>

        <div className="gh-header-actions">
          {toast && (
            <span className="gh-toast">
              <CheckCircle2 size={14} /> {toast}
            </span>
          )}
          {link && ghConnected && (
            <button
              type="button"
              className="theme-btn"
              style={{ padding: '8px 14px', gap: '6px' }}
              onClick={() => loadRepoData(link, { isRefresh: true })}
              disabled={refreshing}
            >
              <RefreshCw size={14} className={refreshing ? 'gh-spin' : ''} />
              Refresh
            </button>
          )}
          {ghConnected && (
            <button type="button" className="glow-btn" onClick={openRepoSelector}>
              <Link2 size={15} />
              {link ? 'Change Repository' : 'Link Repository'}
            </button>
          )}
        </div>
      </div>

      {/* GitHub OAuth Connect Card */}
      <GitHubConnectCard
        compact
        returnTo={`/projects/${projectId}/github`}
        onStatusChange={handleStatusChange}
      />

      {error && (
        <div className="gh-error-banner" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} aria-label="Dismiss error">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Linked Repo Banner */}
      {link && (
        <div className="glass-panel gh-repo-banner">
          <div className="gh-repo-banner-main">
            <div className="gh-repo-badge-row">
              <a href={link.htmlUrl} target="_blank" rel="noopener noreferrer" className="gh-repo-name">
                <Github size={16} /> {link.fullName} <ExternalLink size={13} />
              </a>
              <span className={`gh-pill ${link.private ? 'private' : 'public'}`}>
                {link.private ? <Lock size={11} /> : <Globe size={11} />}
                {link.private ? 'Private' : 'Public'}
              </span>
              {link.language && <span className="gh-pill lang">{link.language}</span>}
              <span className="gh-pill branch">branch: {link.defaultBranch}</span>
            </div>
            {link.description && <p className="gh-repo-desc">{link.description}</p>}
          </div>
          <div className="gh-repo-banner-actions">
            <button type="button" className="theme-btn" style={{ padding: '6px 12px', fontSize: '0.8rem', gap: '5px', color: '#f87171' }} onClick={handleUnlinkRepo}>
              <Unlink size={13} /> Unlink
            </button>
          </div>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="gh-kpi-grid">
        <div className="glass-panel gh-kpi-card">
          <div className="gh-kpi-icon primary"><GitCommitHorizontal size={20} /></div>
          <div>
            <h3>{commits.length}</h3>
            <span>Recent Commits</span>
          </div>
        </div>
        <div className="glass-panel gh-kpi-card">
          <div className="gh-kpi-icon success"><GitPullRequest size={20} /></div>
          <div>
            <h3>{openPrCount}</h3>
            <span>Open Pull Requests</span>
          </div>
        </div>
        <div className="glass-panel gh-kpi-card">
          <div className="gh-kpi-icon merged"><GitMerge size={20} /></div>
          <div>
            <h3>{mergedPrCount}</h3>
            <span>Merged Pull Requests</span>
          </div>
        </div>
        <div className="glass-panel gh-kpi-card">
          <div className="gh-kpi-icon secondary"><CircleDot size={20} /></div>
          <div>
            <h3>{openIssuesCount}</h3>
            <span>Open Issues</span>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="gh-tabs">
        {[
          { id: 'overview', label: 'Overview', icon: Github },
          { id: 'commits', label: `Commits (${commits.length})`, icon: GitCommitHorizontal },
          { id: 'prs', label: `Pull Requests (${pullRequests.length})`, icon: GitPullRequest },
          { id: 'tasks', label: `Issues & Kanban (${tasks.length})`, icon: Kanban },
          { id: 'activity', label: `Activity (${activity.length})`, icon: Activity }
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              className={`gh-tab ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <Icon size={15} /> {tab.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="gh-skeleton-grid">
          <div className="gh-skeleton" />
          <div className="gh-skeleton" />
          <div className="gh-skeleton" />
        </div>
      ) : (
        <>
          {/* OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="gh-overview-grid">
              <div className="glass-panel gh-section-card">
                <div className="gh-section-head">
                  <h3><GitCommitHorizontal size={17} /> Recent Commits</h3>
                  <button type="button" className="gh-link-btn" onClick={() => setActiveTab('commits')}>View all →</button>
                </div>
                {commits.length === 0 ? (
                  <p className="gh-empty-inline">
                    {link ? 'No commits loaded yet.' : 'Link a GitHub repository to view commits.'}
                  </p>
                ) : (
                  <div className="gh-commit-list">
                    {commits.slice(0, 5).map((c) => (
                      <div key={c.sha} className="gh-commit-row">
                        <img
                          src={c.authorAvatar || 'https://github.githubassets.com/images/modules/logos_page/GitHub-Mark.png'}
                          alt={c.authorName}
                          className="gh-avatar-sm"
                        />
                        <div className="gh-commit-body">
                          <a href={c.htmlUrl} target="_blank" rel="noopener noreferrer" className="gh-commit-msg">
                            {c.message.split('\n')[0]}
                          </a>
                          <span className="gh-meta">
                            {c.authorName} {c.isTeamMember && <span className="gh-team-tag">Team</span>} · {formatDateTime(c.date)}
                          </span>
                        </div>
                        <a href={c.htmlUrl} target="_blank" rel="noopener noreferrer" className="gh-sha">
                          {c.shortSha}
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="glass-panel gh-section-card">
                <div className="gh-section-head">
                  <h3><Activity size={17} /> Repository Activity</h3>
                  <button type="button" className="gh-link-btn" onClick={() => setActiveTab('activity')}>View all →</button>
                </div>
                {activity.length === 0 ? (
                  <p className="gh-empty-inline">
                    No webhook events received yet. Configure a GitHub webhook pointing to <code>/api/github/webhooks</code> for live updates.
                  </p>
                ) : (
                  <div className="gh-activity-list">
                    {activity.slice(0, 6).map((evt) => (
                      <div key={evt.deliveryId} className="gh-activity-row">
                        <span className={`gh-evt-dot ${evt.eventType}`} />
                        <div className="gh-activity-body">
                          <p>{evt.summary}</p>
                          <span>{formatDateTime(evt.receivedAt)}</span>
                        </div>
                        {evt.url && (
                          <a href={evt.url} target="_blank" rel="noopener noreferrer" className="gh-ext-icon">
                            <ExternalLink size={13} />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* COMMITS */}
          {activeTab === 'commits' && (
            <div className="glass-panel gh-section-card">
              <div className="gh-section-head">
                <h3><GitCommitHorizontal size={18} /> Commit History</h3>
                {link && ghConnected && (
                  <button type="button" className="theme-btn" style={{ padding: '6px 12px', fontSize: '0.8rem', gap: '5px' }} onClick={() => loadRepoData(link, { isRefresh: true })}>
                    <RefreshCw size={13} className={refreshing ? 'gh-spin' : ''} /> Refresh
                  </button>
                )}
              </div>
              {commits.length === 0 ? (
                <p className="gh-empty-inline">
                  {link ? 'No commits found for this branch.' : 'Connect GitHub and link a repository to track commits.'}
                </p>
              ) : (
                <div className="gh-commit-list">
                  {commits.map((c) => (
                    <div key={c.sha} className="gh-commit-row">
                      <img
                        src={c.authorAvatar || 'https://github.githubassets.com/images/modules/logos_page/GitHub-Mark.png'}
                        alt={c.authorName}
                        className="gh-avatar-sm"
                      />
                      <div className="gh-commit-body">
                        <a href={c.htmlUrl} target="_blank" rel="noopener noreferrer" className="gh-commit-msg">
                          {c.message.split('\n')[0]}
                        </a>
                        <span className="gh-meta">
                          <strong>{c.authorLogin || c.authorName}</strong>{' '}
                          {c.isTeamMember && <span className="gh-team-tag">Team Member</span>} · {formatDateTime(c.date)}
                        </span>
                      </div>
                      <a href={c.htmlUrl} target="_blank" rel="noopener noreferrer" className="gh-sha">
                        {c.shortSha} <ExternalLink size={11} />
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* PULL REQUESTS */}
          {activeTab === 'prs' && (
            <div className="glass-panel gh-section-card">
              <div className="gh-section-head" style={{ flexWrap: 'wrap', gap: '12px' }}>
                <h3><GitPullRequest size={18} /> Pull Requests</h3>
                <div className="gh-filter-pills">
                  {['all', 'open', 'merged', 'closed'].map((state) => (
                    <button
                      key={state}
                      type="button"
                      className={prFilter === state ? 'active' : ''}
                      onClick={() => setPrFilter(state)}
                    >
                      {state}
                    </button>
                  ))}
                </div>
              </div>

              {filteredPRs.length === 0 ? (
                <p className="gh-empty-inline">
                  {link ? `No ${prFilter === 'all' ? '' : prFilter} pull requests found.` : 'Link a GitHub repository to view pull requests.'}
                </p>
              ) : (
                <div className="gh-table-wrap">
                  <table className="gh-table">
                    <thead>
                      <tr>
                        <th>Pull Request</th>
                        <th>Status</th>
                        <th>Branches</th>
                        <th>Reviewers</th>
                        <th>Created</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {filteredPRs.map((pr) => (
                        <tr key={pr.id}>
                          <td>
                            <div className="gh-pr-title-cell">
                              <a href={pr.htmlUrl} target="_blank" rel="noopener noreferrer">
                                #{pr.number} {pr.title}
                              </a>
                              <span className="gh-meta">by {pr.authorLogin}</span>
                            </div>
                          </td>
                          <td>
                            <span className={`gh-pr-status ${pr.state}`}>
                              {pr.merged ? <GitMerge size={12} /> : pr.state === 'closed' ? <XCircle size={12} /> : <GitPullRequest size={12} />}
                              {pr.merged ? 'Merged' : pr.state}
                            </span>
                          </td>
                          <td>
                            <span className="gh-branch-chip">{pr.headBranch} → {pr.baseBranch}</span>
                          </td>
                          <td>
                            {pr.requestedReviewers?.length > 0 ? (
                              <div className="gh-reviewer-stack">
                                {pr.requestedReviewers.map((r) => (
                                  <img key={r.login} src={r.avatarUrl} alt={r.login} title={`Reviewer: ${r.login}`} />
                                ))}
                              </div>
                            ) : (
                              <span className="gh-meta">None</span>
                            )}
                          </td>
                          <td className="gh-meta">{formatDate(pr.createdAt)}</td>
                          <td>
                            <a href={pr.htmlUrl} target="_blank" rel="noopener noreferrer" className="gh-ext-icon" title="Open on GitHub">
                              <ExternalLink size={14} />
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ISSUES & KANBAN TASKS */}
          {activeTab === 'tasks' && (
            <div className="gh-tasks-layout">
              <div className="gh-tasks-toolbar">
                <button type="button" className="glow-btn" onClick={() => setTaskModalOpen(true)}>
                  <Plus size={15} /> New Dev-Sync Task
                </button>
                {link && ghConnected && (
                  <button type="button" className="theme-btn" style={{ padding: '9px 14px', gap: '6px' }} onClick={() => setIssueModalOpen(true)}>
                    <Github size={15} /> Create GitHub Issue
                  </button>
                )}
              </div>

              {/* Kanban Board */}
              <div className="gh-kanban-grid">
                {KANBAN_COLUMNS.map((col) => {
                  const colTasks = tasks.filter((t) => t.status === col.id);
                  return (
                    <div key={col.id} className="glass-panel gh-kanban-col">
                      <div className="gh-kanban-col-head">
                        <span>{col.label}</span>
                        <span className="gh-count-pill">{colTasks.length}</span>
                      </div>
                      <div className="gh-kanban-cards">
                        {colTasks.length === 0 ? (
                          <div className="gh-col-empty">No tasks</div>
                        ) : (
                          colTasks.map((task) => (
                            <div key={task._id} className={`gh-task-card ${task.source}`}>
                              <div className="gh-task-top">
                                <span className={`gh-source-badge ${task.source}`}>
                                  {task.source === 'github' ? (
                                    <>
                                      <Github size={10} /> #{task.githubIssue?.number}
                                    </>
                                  ) : (
                                    'Dev-Sync'
                                  )}
                                </span>
                                <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                                  {task.githubIssue?.htmlUrl && (
                                    <a href={task.githubIssue.htmlUrl} target="_blank" rel="noopener noreferrer" className="gh-ext-icon" title="Open issue on GitHub">
                                      <ExternalLink size={12} />
                                    </a>
                                  )}
                                  {task.source !== 'github' && issues.length > 0 && (
                                    <button type="button" className="gh-ext-icon" title="Link to GitHub issue" onClick={() => setLinkingTask(task)}>
                                      <Link2 size={12} />
                                    </button>
                                  )}
                                  <button type="button" className="gh-ext-icon danger" title="Delete task" onClick={() => handleDeleteTask(task._id)}>
                                    <Trash2 size={12} />
                                  </button>
                                </div>
                              </div>
                              <h4>{task.title}</h4>
                              {task.description && <p className="gh-task-desc">{task.description}</p>}
                              <div className="gh-task-footer">
                                <select
                                  value={task.status}
                                  onChange={(e) => handleTaskStatusChange(task, e.target.value)}
                                  aria-label="Task status"
                                >
                                  {KANBAN_COLUMNS.map((opt) => (
                                    <option key={opt.id} value={opt.id}>{opt.label}</option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* GitHub Issues list for importing */}
              <div className="glass-panel gh-section-card">
                <div className="gh-section-head">
                  <h3><CircleDot size={18} /> GitHub Issues ({issues.length})</h3>
                </div>
                {issues.length === 0 ? (
                  <p className="gh-empty-inline">
                    {link ? 'No issues found in this repository.' : 'Link a GitHub repository to import issues as Kanban tasks.'}
                  </p>
                ) : (
                  <div className="gh-issue-list">
                    {issues.map((issue) => (
                      <div key={issue.id} className="gh-issue-row">
                        <div className="gh-issue-main">
                          <div className="gh-issue-title-line">
                            <span className={`gh-issue-state ${issue.state}`}>{issue.state}</span>
                            <a href={issue.htmlUrl} target="_blank" rel="noopener noreferrer">
                              #{issue.number} {issue.title}
                            </a>
                          </div>
                          <div className="gh-issue-meta">
                            <span>by {issue.authorLogin} · {formatDate(issue.createdAt)}</span>
                            {issue.labels.map((l) => (
                              <span key={l.name} className="gh-label-chip" style={{ borderColor: `#${l.color}88`, color: `#${l.color}` }}>
                                {l.name}
                              </span>
                            ))}
                          </div>
                        </div>
                        <div className="gh-issue-actions">
                          {issue.linkedTaskId ? (
                            <span className="gh-synced-pill"><CheckCircle2 size={12} /> Synced</span>
                          ) : (
                            <button type="button" className="theme-btn" style={{ padding: '6px 12px', fontSize: '0.78rem', gap: '5px' }} onClick={() => handleImportIssue(issue)}>
                              <Download size={13} /> Import as Task
                            </button>
                          )}
                          <a href={issue.htmlUrl} target="_blank" rel="noopener noreferrer" className="gh-ext-icon">
                            <ExternalLink size={14} />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ACTIVITY FEED */}
          {activeTab === 'activity' && (
            <div className="glass-panel gh-section-card">
              <div className="gh-section-head">
                <h3><Activity size={18} /> Real-Time Webhook Activity Feed</h3>
                <button type="button" className="theme-btn" style={{ padding: '6px 12px', fontSize: '0.8rem', gap: '5px' }} onClick={() => fetchProjectActivityApi(projectId, token, user).then((d) => setActivity(d.events || []))}>
                  <RefreshCw size={13} /> Refresh
                </button>
              </div>
              {activity.length === 0 ? (
                <p className="gh-empty-inline">
                  No webhook events yet. Point your repository webhook to <code>{API_URL}/github/webhooks</code> with <code>push</code>, <code>pull_request</code>, and <code>issues</code> events enabled.
                </p>
              ) : (
                <div className="gh-activity-list">
                  {activity.map((evt) => (
                    <div key={evt.deliveryId} className="gh-activity-row">
                      <span className={`gh-evt-dot ${evt.eventType}`} />
                      <div className="gh-activity-body">
                        <p>{evt.summary}</p>
                        <span>{evt.eventType} · {formatDateTime(evt.receivedAt)}</span>
                      </div>
                      {evt.url && (
                        <a href={evt.url} target="_blank" rel="noopener noreferrer" className="gh-ext-icon">
                          <ExternalLink size={14} />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Repository Selector Modal */}
      {repoModalOpen && (
        <div className="gh-modal-backdrop" onClick={() => setRepoModalOpen(false)}>
          <div className="gh-modal" onClick={(e) => e.stopPropagation()}>
            <div className="gh-modal-head">
              <h3>Select a GitHub Repository</h3>
              <button type="button" className="gh-ext-icon" onClick={() => setRepoModalOpen(false)}><X size={18} /></button>
            </div>
            <div className="gh-modal-controls">
              <div className="gh-search-wrap">
                <Search size={15} />
                <input placeholder="Search repositories..." value={repoSearch} onChange={(e) => setRepoSearch(e.target.value)} />
              </div>
              <select value={repoVis} onChange={(e) => setRepoVis(e.target.value)} style={{ width: '130px' }}>
                <option value="all">All</option>
                <option value="public">Public</option>
                <option value="private">Private</option>
              </select>
            </div>
            <div className="gh-modal-list">
              {reposLoading ? (
                <p className="gh-empty-inline">Fetching repositories from GitHub...</p>
              ) : repos.length === 0 ? (
                <p className="gh-empty-inline">No matching repositories found.</p>
              ) : (
                repos.map((repo) => (
                  <div key={repo.repoId} className="gh-repo-select-row">
                    <div>
                      <div className="gh-repo-badge-row">
                        <strong>{repo.fullName}</strong>
                        <span className={`gh-pill ${repo.private ? 'private' : 'public'}`}>
                          {repo.private ? 'Private' : 'Public'}
                        </span>
                        {repo.language && <span className="gh-pill lang">{repo.language}</span>}
                      </div>
                      {repo.description && <p className="gh-meta">{repo.description}</p>}
                      <span className="gh-meta">Updated {formatDate(repo.updatedAt)}</span>
                    </div>
                    <button type="button" className="glow-btn" style={{ padding: '6px 14px', fontSize: '0.8rem' }} onClick={() => handleLinkRepo(repo)}>
                      Link
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create GitHub Issue Modal */}
      {issueModalOpen && (
        <div className="gh-modal-backdrop" onClick={() => setIssueModalOpen(false)}>
          <div className="gh-modal" onClick={(e) => e.stopPropagation()}>
            <div className="gh-modal-head">
              <h3>Create GitHub Issue</h3>
              <button type="button" className="gh-ext-icon" onClick={() => setIssueModalOpen(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleCreateIssue} className="gh-modal-form">
              <input required placeholder="Issue title" value={issueTitle} onChange={(e) => setIssueTitle(e.target.value)} />
              <textarea rows={4} placeholder="Describe the issue..." value={issueBody} onChange={(e) => setIssueBody(e.target.value)} />
              <input placeholder="Labels (comma-separated, e.g. bug, enhancement)" value={issueLabels} onChange={(e) => setIssueLabels(e.target.value)} />
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem' }}>
                <input type="checkbox" style={{ width: 'auto' }} checked={autoImportIssue} onChange={(e) => setAutoImportIssue(e.target.checked)} />
                Also add as a synchronized Kanban task
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" className="theme-btn" style={{ padding: '8px 14px' }} onClick={() => setIssueModalOpen(false)}>Cancel</button>
                <button type="submit" className="glow-btn">Create Issue</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Dev-Sync Task Modal */}
      {taskModalOpen && (
        <div className="gh-modal-backdrop" onClick={() => setTaskModalOpen(false)}>
          <div className="gh-modal" onClick={(e) => e.stopPropagation()}>
            <div className="gh-modal-head">
              <h3>New Dev-Sync Task</h3>
              <button type="button" className="gh-ext-icon" onClick={() => setTaskModalOpen(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleCreateTask} className="gh-modal-form">
              <input required placeholder="Task title" value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} />
              <textarea rows={3} placeholder="Task description..." value={taskDesc} onChange={(e) => setTaskDesc(e.target.value)} />
              <select value={taskPriority} onChange={(e) => setTaskPriority(e.target.value)}>
                <option value="low">Low Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="high">High Priority</option>
              </select>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" className="theme-btn" style={{ padding: '8px 14px' }} onClick={() => setTaskModalOpen(false)}>Cancel</button>
                <button type="submit" className="glow-btn">Create Task</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Link Existing Task to Issue Modal */}
      {linkingTask && (
        <div className="gh-modal-backdrop" onClick={() => setLinkingTask(null)}>
          <div className="gh-modal" onClick={(e) => e.stopPropagation()}>
            <div className="gh-modal-head">
              <h3>Link “{linkingTask.title}” to a GitHub Issue</h3>
              <button type="button" className="gh-ext-icon" onClick={() => setLinkingTask(null)}><X size={18} /></button>
            </div>
            <div className="gh-modal-list">
              {issues.filter((i) => !i.linkedTaskId).map((issue) => (
                <div key={issue.id} className="gh-repo-select-row">
                  <div>
                    <strong>#{issue.number} {issue.title}</strong>
                    <span className="gh-meta" style={{ display: 'block' }}>{issue.state} · by {issue.authorLogin}</span>
                  </div>
                  <button type="button" className="glow-btn" style={{ padding: '6px 12px', fontSize: '0.8rem' }} onClick={() => handleLinkTaskToIssue(linkingTask, issue)}>
                    Link
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectGitHub;
