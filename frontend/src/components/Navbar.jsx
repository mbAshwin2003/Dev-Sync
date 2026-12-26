import { useState, useRef, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useNotifications } from '../context/NotificationContext';
import { useChat } from '../context/ChatContext';
import MobileNavDropdown from './MobileNavDropdown';
import {
  Sun,
  Moon,
  LogOut,
  Users,
  Briefcase,
  User as UserIcon,
  Code2,
  Bell,
  Check,
  X,
  MessageSquare,
  Menu,
} from 'lucide-react';

const Navbar = () => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { notifications, unreadCount, respondToRequest, markAllRead } = useNotifications();
  const { totalUnreadCount } = useChat();
  const [notifOpen, setNotifOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const notifRef = useRef(null);
  const location = useLocation();

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isActive = (path) =>
    path === '/editor' ? location.pathname.startsWith('/editor') : location.pathname === path;

  return (
    <nav className="navbar">
      <div className="container navbar-container">
        <Link to="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '8px', marginRight: 'auto' }}>
          <span className="gradient-text" style={{ fontSize: '1.5rem', fontWeight: 800, fontFamily: 'var(--font-mono)' }}>
            DevSync
          </span>
        </Link>

        {/* Desktop: nav links stay visible; Mobile: hidden, hamburger shown */}
        {user && (
          <ul className={`nav-links hide-on-mobile`}>
            <li>
              <Link to="/" className={`nav-link ${isActive('/') ? 'active' : ''}`}>
                <Briefcase size={16} style={{ marginRight: '6px', verticalAlign: 'middle' }} />
                Projects
              </Link>
            </li>
            <li>
              <Link to="/partners" className={`nav-link ${isActive('/partners') ? 'active' : ''}`}>
                <Users size={16} style={{ marginRight: '6px', verticalAlign: 'middle' }} />
                Find Partners
              </Link>
            </li>
            <li>
              <Link to="/chats" className={`nav-link ${isActive('/chats') ? 'active' : ''}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <MessageSquare size={16} />
                Chats
                {totalUnreadCount > 0 && (
                  <span
                    style={{
                      minWidth: '18px',
                      height: '18px',
                      padding: '0 5px',
                      borderRadius: '999px',
                      background: 'linear-gradient(135deg, hsl(var(--primary)), hsl(var(--secondary)))',
                      color: '#fff',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    {totalUnreadCount > 9 ? '9+' : totalUnreadCount}
                  </span>
                )}
              </Link>
            </li>
            <li>
              <Link to="/editor" className={`nav-link ${isActive('/editor') ? 'active' : ''}`}>
                <Code2 size={16} style={{ marginRight: '6px', verticalAlign: 'middle' }} />
                Code Editor
              </Link>
            </li>
            <li>
              <Link to="/notifications" className={`nav-link ${isActive('/notifications') ? 'active' : ''}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Bell size={16} />
                Notifications
                {unreadCount > 0 && (
                  <span
                    style={{
                      minWidth: '18px',
                      height: '18px',
                      padding: '0 5px',
                      borderRadius: '999px',
                      background: 'linear-gradient(135deg, hsl(var(--primary)), hsl(var(--secondary)))',
                      color: '#fff',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>
            </li>
            <li>
              <Link to="/profile" className={`nav-link ${isActive('/profile') ? 'active' : ''}`}>
                <UserIcon size={16} style={{ marginRight: '6px', verticalAlign: 'middle' }} />
                Profile
              </Link>
            </li>
          </ul>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {user && (
            <div ref={notifRef} style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="theme-btn"
                aria-label="Notifications"
                style={{ position: 'relative', minHeight: '44px', minWidth: '44px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <Bell size={18} />
                {unreadCount > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: '-5px',
                      right: '-5px',
                      minWidth: '18px',
                      height: '18px',
                      padding: '0 4px',
                      borderRadius: '999px',
                      background: 'linear-gradient(135deg, hsl(var(--primary)), hsl(var(--secondary)))',
                      color: '#fff',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 0 8px hsl(var(--primary) / 0.5)'
                    }}
                  >
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  className="notifications-dropdown glass-panel"
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 10px)',
                    right: 0,
                    width: '340px',
                    maxHeight: '420px',
                    display: 'flex',
                    flexDirection: 'column',
                    zIndex: 1100,
                    overflow: 'hidden',
                    background: 'hsl(var(--card))',
                    border: '1px solid hsl(var(--card-border))'
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '12px 14px',
                      borderBottom: '1px solid hsl(var(--card-border))'
                    }}
                  >
                    <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: 'hsl(var(--primary))',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          minHeight: '44px',
                          minWidth: '44px',
                          padding: '0 12px'
                        }}
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div style={{ overflowY: 'auto', maxHeight: '360px' }}>
                    {notifications.length === 0 ? (
                      <div style={{ padding: '28px 16px', textAlign: 'center', color: 'hsl(var(--muted))', fontSize: '0.85rem' }}>
                        No notifications yet. Join requests will appear here.
                      </div>
                    ) : (
                      notifications.map((notif) => (
                        <div
                          key={notif._id}
                          style={{
                            padding: '12px 14px',
                            borderBottom: '1px solid hsl(var(--card-border) / 0.6)',
                            background: notif.read ? 'transparent' : 'hsl(var(--primary) / 0.08)'
                          }}
                        >
                          <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                            <img
                              src={notif.senderAvatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=80&h=80&q=80'}
                              alt={notif.senderName}
                              style={{ width: '30px', height: '30px', borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
                            />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <p style={{ fontSize: '0.82rem', lineHeight: 1.4 }}>
                                {notif.type === 'join_request' && (
                                  <>
                                    <strong>{notif.senderName}</strong> requested to join <strong>{notif.projectTitle}</strong>
                                  </>
                                )}
                                {notif.type === 'request_accepted' && (
                                  <>
                                    Your request to join <strong>{notif.projectTitle}</strong> was accepted!
                                  </>
                                )}
                                {notif.type === 'request_declined' && (
                                  <>
                                    Your request to join <strong>{notif.projectTitle}</strong> was declined.
                                  </>
                                )}
                              </p>

                              {notif.type === 'join_request' && notif.status === 'pending' && (
                                <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                                  <button
                                    type="button"
                                    className="glow-btn"
                                    style={{ padding: '4px 10px', fontSize: '0.75rem', minHeight: '36px' }}
                                    onClick={() => respondToRequest(notif._id, 'accept')}
                                  >
                                    <Check size={12} /> Accept
                                  </button>
                                  <button
                                    type="button"
                                    className="theme-btn"
                                    style={{ padding: '4px 10px', fontSize: '0.75rem', gap: '4px', minHeight: '36px' }}
                                    onClick={() => respondToRequest(notif._id, 'decline')}
                                  >
                                    <X size={12} /> Decline
                                  </button>
                                </div>
                              )}

                              {notif.type === 'join_request' && notif.status !== 'pending' && (
                                <span
                                  style={{
                                    display: 'inline-block',
                                    marginTop: '6px',
                                    fontSize: '0.72rem',
                                    fontWeight: 600,
                                    color: notif.status === 'accepted' ? 'hsl(var(--success))' : 'hsl(var(--muted))',
                                    textTransform: 'capitalize'
                                  }}
                                >
                                  {notif.status}
                                </span>
                              )}

                              {notif.type === 'request_accepted' && (
                                <Link
                                  to={`/editor/${notif.projectId}`}
                                  onClick={() => setNotifOpen(false)}
                                  style={{
                                    display: 'inline-block',
                                    marginTop: '6px',
                                    fontSize: '0.75rem',
                                    fontWeight: 600,
                                    color: 'hsl(var(--secondary))',
                                    textDecoration: 'none'
                                  }}
                                >
                                  Open Project in Editor →
                                </Link>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <Link
                    to="/notifications"
                    onClick={() => setNotifOpen(false)}
                    style={{
                      display: 'block',
                      textAlign: 'center',
                      padding: '10px 14px',
                      borderTop: '1px solid hsl(var(--card-border))',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      color: 'hsl(var(--primary))',
                      textDecoration: 'none',
                      minHeight: '44px'
                    }}
                  >
                    Open Notification Center →
                  </Link>
                </div>
              )}
            </div>
          )}

          <button onClick={toggleTheme} className="theme-btn" aria-label="Toggle theme" style={{ minHeight: '44px', minWidth: '44px' }}>
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          {/* Mobile hamburger: shown only on mobile */}
          <button
            type="button"
            className="theme-btn show-on-mobile"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation menu"
            style={{ minHeight: '44px', minWidth: '44px' }}
          >
            <Menu size={20} />
          </button>

          {user ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <img
                src={user.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=80&h=80&q=80'}
                alt={user.name}
                style={{ width: '32px', height: '32px', borderRadius: '50%', objectFit: 'cover', border: '1px solid hsl(var(--primary))' }}
              />
              <button onClick={logout} className="glow-btn" style={{ padding: '8px 12px', fontSize: '0.85rem', minHeight: '44px' }}>
                <LogOut size={14} />
                Logout
              </button>
            </div>
          ) : (
            <Link to="/signin" className="glow-btn" style={{ padding: '8px 16px', fontSize: '0.85rem', minHeight: '44px' }}>
              Sign In
            </Link>
          )}
        </div>

        <MobileNavDropdown isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} />
      </div>
    </nav>
  );
};

export default Navbar;
