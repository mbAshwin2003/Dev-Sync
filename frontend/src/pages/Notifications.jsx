import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, X, Clock, FolderOpen, RefreshCw, Inbox, Send } from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';

const formatTime = (iso) => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return '';
  }
};

const Notifications = () => {
  const {
    notifications,
    sentRequests,
    unreadCount,
    respondToRequest,
    markAllRead,
    refreshNotifications
  } = useNotifications();
  const [activeTab, setActiveTab] = useState('incoming'); // 'incoming' | 'sent'

  const notificationsStyles = `
    .notifications-mobile-pad { padding: 20px 16px !important; }
    .notifications-container { max-width: 100% !important; width: 100% !important; }
    .notifications-header-actions {
      flex-direction: column !important;
      align-items: stretch !important;
      gap: 10px !important;
    }
    .notifications-actions {
      flex-direction: column !important;
      align-items: stretch !important;
      gap: 8px !important;
    }
    .notifications-actions button {
      width: 100% !important;
      justify-content: center !important;
    }

    @media (min-width: 768px) {
      .notifications-mobile-pad { padding: 40px 20px !important; }
      .notifications-container {
        max-width: 900px !important;
        width: auto !important;
      }
      .notifications-header-actions {
        flex-direction: row !important;
        align-items: center !important;
        gap: 16px !important;
      }
      .notifications-actions {
        flex-direction: row !important;
        align-items: center !important;
        gap: 10px !important;
      }
      .notifications-actions button {
        width: auto !important;
        justify-content: flex-start !important;
      }
    }
  `;

  return (
    <>
      <style>{notificationsStyles}</style>
      <div className="container notifications-mobile-pad notifications-container" style={{ padding: '40px 20px', maxWidth: '900px' }}>
        <div
          className="notifications-header-actions"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '16px',
            marginBottom: '28px'
          }}
        >
          <div>
            <h1 style={{ fontSize: '2.2rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '12px' }}>
              <Bell size={28} style={{ color: 'hsl(var(--primary))' }} />
              Notification <span className="gradient-text">Center</span>
            </h1>
            <p style={{ color: 'hsl(var(--muted))', marginTop: '4px' }}>
              Approve incoming collaboration requests and track your pending project invitations.
            </p>
          </div>

          <div className="notifications-actions" style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <button type="button" className="theme-btn" style={{ padding: '8px 14px', gap: '6px' }} onClick={refreshNotifications}>
            <RefreshCw size={14} />
            Refresh
          </button>
          {unreadCount > 0 && (
            <button type="button" className="glow-btn" style={{ padding: '8px 16px', fontSize: '0.85rem' }} onClick={markAllRead}>
              <Check size={14} />
              Mark All Read ({unreadCount})
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '10px', marginBottom: '24px' }}>
        <button
          type="button"
          onClick={() => setActiveTab('incoming')}
          className={activeTab === 'incoming' ? 'glow-btn' : 'theme-btn'}
          style={{ padding: '8px 18px', fontSize: '0.88rem', gap: '8px' }}
        >
          <Inbox size={15} />
          Incoming & Updates ({notifications.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('sent')}
          className={activeTab === 'sent' ? 'glow-btn' : 'theme-btn'}
          style={{ padding: '8px 18px', fontSize: '0.88rem', gap: '8px' }}
        >
          <Send size={15} />
          Sent Requests ({sentRequests.length})
        </button>
      </div>

      {activeTab === 'incoming' ? (
        notifications.length === 0 ? (
          <div className="glass-panel" style={{ padding: '56px 24px', textAlign: 'center', color: 'hsl(var(--muted))' }}>
            <Bell size={36} style={{ opacity: 0.45, marginBottom: '12px' }} />
            <h3 style={{ color: 'hsl(var(--foreground))', marginBottom: '6px' }}>No incoming notifications yet</h3>
            <p style={{ fontSize: '0.9rem' }}>
              When someone requests to join one of your projects, or when a project owner responds to your request, it will appear here.
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {notifications.map((notif) => (
              <div
                key={notif._id}
                className="glass-panel"
                style={{
                  padding: '18px 20px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '16px',
                  borderColor: notif.read ? 'hsl(var(--glass-border))' : 'hsl(var(--primary) / 0.55)',
                  background: notif.read ? 'hsl(var(--glass))' : 'hsl(var(--primary) / 0.08)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0, flex: 1 }}>
                  <img
                    src={notif.senderAvatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=80&h=80&q=80'}
                    alt={notif.senderName}
                    style={{ width: '42px', height: '42px', borderRadius: '50%', objectFit: 'cover', border: '1px solid hsl(var(--primary) / 0.5)' }}
                  />
                  <div style={{ minWidth: 0 }}>
                    <p style={{ fontSize: '0.95rem', lineHeight: 1.4 }}>
                      {notif.type === 'join_request' && (
                        <>
                          <strong>{notif.senderName}</strong> requested to join <strong>{notif.projectTitle}</strong>
                        </>
                      )}
                      {notif.type === 'request_accepted' && (
                        <>
                          Your request to join <strong>{notif.projectTitle}</strong> was approved by <strong>{notif.senderName}</strong>!
                        </>
                      )}
                      {notif.type === 'request_declined' && (
                        <>
                          Your request to join <strong>{notif.projectTitle}</strong> was declined by <strong>{notif.senderName}</strong>.
                        </>
                      )}
                    </p>
                    <span style={{ fontSize: '0.78rem', color: 'hsl(var(--muted))' }}>{formatTime(notif.createdAt)}</span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {notif.type === 'join_request' && notif.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        className="glow-btn"
                        style={{ padding: '7px 14px', fontSize: '0.82rem' }}
                        onClick={() => respondToRequest(notif._id, 'accept')}
                      >
                        <Check size={14} /> Approve
                      </button>
                      <button
                        type="button"
                        className="theme-btn"
                        style={{ padding: '7px 14px', fontSize: '0.82rem', gap: '5px' }}
                        onClick={() => respondToRequest(notif._id, 'decline')}
                      >
                        <X size={14} /> Decline
                      </button>
                    </>
                  )}

                  {notif.type === 'join_request' && notif.status !== 'pending' && (
                    <span
                      className="badge"
                      style={{
                        margin: 0,
                        textTransform: 'capitalize',
                        color: notif.status === 'accepted' ? 'hsl(var(--success))' : 'hsl(var(--muted))',
                        borderColor: notif.status === 'accepted' ? 'hsl(var(--success) / 0.35)' : 'hsl(var(--card-border))',
                        background: notif.status === 'accepted' ? 'hsl(var(--success) / 0.12)' : 'transparent'
                      }}
                    >
                      {notif.status === 'accepted' ? 'Approved' : 'Declined'}
                    </span>
                  )}

                  {notif.type === 'request_accepted' && (
                    <Link to={`/editor/${notif.projectId}`} className="glow-btn" style={{ padding: '7px 14px', fontSize: '0.82rem' }}>
                      <FolderOpen size={14} /> Open Project
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      ) : sentRequests.length === 0 ? (
        <div className="glass-panel" style={{ padding: '56px 24px', textAlign: 'center', color: 'hsl(var(--muted))' }}>
          <Send size={36} style={{ opacity: 0.45, marginBottom: '12px' }} />
          <h3 style={{ color: 'hsl(var(--foreground))', marginBottom: '6px' }}>No sent join requests</h3>
          <p style={{ fontSize: '0.9rem' }}>
            Click <strong>Join Project</strong> on any project on the Dashboard to request access from its creator.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {sentRequests.map((req) => (
            <div
              key={req._id}
              className="glass-panel"
              style={{
                padding: '18px 20px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '14px'
              }}
            >
              <div>
                <p style={{ fontSize: '0.95rem', fontWeight: 600 }}>{req.projectTitle}</p>
                <p style={{ fontSize: '0.8rem', color: 'hsl(var(--muted))', marginTop: '2px' }}>
                  Requested {formatTime(req.createdAt)}
                </p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {req.status === 'accepted' ? (
                  <Link to={`/editor/${req.projectId}`} className="glow-btn" style={{ padding: '7px 14px', fontSize: '0.82rem' }}>
                    <FolderOpen size={14} /> Open Project
                  </Link>
                ) : req.status === 'declined' ? (
                  <span className="badge" style={{ margin: 0, color: '#f87171', borderColor: 'rgba(239,68,68,0.3)', background: 'rgba(239,68,68,0.1)' }}>
                    Declined
                  </span>
                ) : (
                  <span className="badge" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <Clock size={12} /> Waiting for Approval
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
    </>
  );
};

export default Notifications;
