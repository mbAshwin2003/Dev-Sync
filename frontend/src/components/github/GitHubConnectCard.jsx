import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Github, CheckCircle2, ExternalLink, Unlink, RefreshCw, AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  getGitHubStatusApi,
  startGitHubAuthApi,
  disconnectGitHubApi
} from '../../services/githubApi';

const GitHubConnectCard = ({ returnTo = '/profile', onStatusChange, compact = false }) => {
  const { user, token } = useAuth();
  const [status, setStatus] = useState({ loading: true, configured: true, connected: false, profile: null });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const onStatusChangeRef = useRef(onStatusChange);

  useEffect(() => {
    onStatusChangeRef.current = onStatusChange;
  }, [onStatusChange]);

  const loadStatus = useCallback(async () => {
    if (!user) return;
    setError('');
    try {
      const data = await getGitHubStatusApi(token, user);
      setStatus({
        loading: false,
        configured: data.configured !== false,
        connected: Boolean(data.connected),
        profile: data.profile || null
      });
      onStatusChangeRef.current?.(data);
    } catch (err) {
      setStatus((prev) => ({ ...prev, loading: false }));
      setError(err.message || 'Could not check GitHub connection status.');
    }
  }, [user, token]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleConnect = async () => {
    setBusy(true);
    setError('');
    try {
      const { url } = await startGitHubAuthApi(returnTo, token, user);
      window.location.href = url;
    } catch (err) {
      setError(err.message || 'Failed to start GitHub OAuth flow.');
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setBusy(true);
    setError('');
    try {
      await disconnectGitHubApi(token, user);
      setStatus((prev) => ({ ...prev, connected: false, profile: null }));
      onStatusChange?.({ configured: status.configured, connected: false, profile: null });
    } catch (err) {
      setError(err.message || 'Failed to disconnect GitHub account.');
    } finally {
      setBusy(false);
    }
  };

  if (status.loading) {
    return (
      <div className="glass-panel" style={{ padding: compact ? '16px' : '24px', display: 'flex', alignItems: 'center', gap: '10px', color: 'hsl(var(--muted))' }}>
        <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} />
        <span>Checking GitHub connection...</span>
      </div>
    );
  }

  return (
    <div
      className="glass-panel"
      style={{
        padding: compact ? '18px 20px' : '24px',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px'
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
          {status.connected && status.profile?.avatarUrl ? (
            <img
              src={status.profile.avatarUrl}
              alt={status.profile.username}
              style={{ width: '44px', height: '44px', borderRadius: '50%', objectFit: 'cover', border: '2px solid hsl(var(--success))' }}
            />
          ) : (
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'hsl(var(--card-border) / 0.5)',
                color: 'hsl(var(--foreground))',
                flexShrink: 0
              }}
            >
              <Github size={22} />
            </div>
          )}

          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h3 style={{ fontSize: compact ? '1rem' : '1.1rem', fontWeight: 700 }}>
                {status.connected ? status.profile?.displayName || status.profile?.username : 'GitHub Integration'}
              </h3>
              {status.connected && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '0.72rem',
                    padding: '2px 8px',
                    borderRadius: '999px',
                    background: 'hsl(var(--success) / 0.14)',
                    color: 'hsl(var(--success))',
                    border: '1px solid hsl(var(--success) / 0.35)',
                    fontWeight: 600
                  }}
                >
                  <CheckCircle2 size={12} /> Connected
                </span>
              )}
            </div>

            {status.connected ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '3px', flexWrap: 'wrap' }}>
                <a
                  href={status.profile?.profileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    fontSize: '0.84rem',
                    color: 'hsl(var(--secondary))',
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  @{status.profile?.username} <ExternalLink size={12} />
                </a>
                {status.profile?.scopes?.length > 0 && (
                  <span style={{ fontSize: '0.75rem', color: 'hsl(var(--muted))' }}>
                    Scopes: {status.profile.scopes.join(', ')}
                  </span>
                )}
              </div>
            ) : (
              <p style={{ fontSize: '0.84rem', color: 'hsl(var(--muted))', marginTop: '2px' }}>
                Connect via OAuth 2.0 to link repositories, track commits & PRs, and sync issues with Kanban tasks.
              </p>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {status.connected ? (
            <>
              <button
                type="button"
                className="theme-btn"
                style={{ padding: '8px 12px', fontSize: '0.82rem', gap: '6px' }}
                onClick={handleConnect}
                disabled={busy}
                title="Reconnect GitHub account"
              >
                <RefreshCw size={14} /> Reconnect
              </button>
              <button
                type="button"
                className="theme-btn"
                style={{ padding: '8px 12px', fontSize: '0.82rem', gap: '6px', color: '#f87171', borderColor: 'rgba(239,68,68,0.35)' }}
                onClick={handleDisconnect}
                disabled={busy}
              >
                <Unlink size={14} /> Disconnect
              </button>
            </>
          ) : (
            <button
              type="button"
              className="glow-btn"
              onClick={handleConnect}
              disabled={busy || !status.configured}
              style={{ padding: '9px 16px', fontSize: '0.86rem' }}
            >
              {busy ? <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} /> : <Github size={15} />}
              Connect GitHub
            </button>
          )}
        </div>
      </div>

      {!status.configured && !status.connected && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 12px',
            borderRadius: '8px',
            background: 'rgba(245, 158, 11, 0.1)',
            border: '1px solid rgba(245, 158, 11, 0.3)',
            color: '#fbbf24',
            fontSize: '0.8rem'
          }}
        >
          <AlertCircle size={15} style={{ flexShrink: 0 }} />
          <span>
            Server OAuth credentials are not configured yet. Set <code>GITHUB_CLIENT_ID</code> and{' '}
            <code>GITHUB_CLIENT_SECRET</code> in <code>backend/.env</code> to enable GitHub OAuth.
          </span>
        </div>
      )}

      {error && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 12px',
            borderRadius: '8px',
            background: 'rgba(239, 68, 68, 0.12)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            color: '#f87171',
            fontSize: '0.8rem'
          }}
        >
          <AlertCircle size={15} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};

export default GitHubConnectCard;
