import { useState, useRef, useEffect, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { useChat } from '../context/ChatContext';
import MobileNav from './MobileNav';
import {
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
  const { notifications, unreadCount, respondToRequest, markAllRead } = useNotifications();
  const { totalUnreadCount } = useChat();
  const [notifOpen, setNotifOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const notifRef = useRef(null);
  const profileRef = useRef(null);
  const menuButtonRef = useRef(null);
  const location = useLocation();

  // Close dropdowns on click outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  // Close dropdowns on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Prevent multiple menus open simultaneously
  const openNotifications = () => {
    setProfileOpen(false);
    setNotifOpen((prev) => !prev);
  };

  const openProfile = () => {
    setNotifOpen(false);
    setProfileOpen((prev) => !prev);
  };

  const isActive = (path) =>
    path === '/editor' ? location.pathname.startsWith('/editor') : location.pathname === path;

  return (
    <nav className="navbar">
      <div className="container navbar-container">
        <Link to="/" className="navbar-logo-link">
          <img src="/logo.png" alt="DevSync" className="navbar-logo-img" />
        </Link>

        {/* Desktop: nav links stay visible; Mobile: hidden, hamburger shown */}
        {user && (
          <ul className={`nav-links hide-on-mobile`}>
            <li>
              <Link to="/" className={`nav-link ${isActive('/') ? 'active' : ''}`}>
                <Briefcase size={16} className="nav-link-icon" />
                Projects
              </Link>
            </li>
            <li>
              <Link to="/partners" className={`nav-link ${isActive('/partners') ? 'active' : ''}`}>
                <Users size={16} className="nav-link-icon" />
                Find Partners
              </Link>
            </li>
            <li>
              <Link to="/chats" className={`nav-link ${isActive('/chats') ? 'active' : ''} nav-link-flex`}>
                <MessageSquare size={16} />
                Chats
                {totalUnreadCount > 0 && (
                  <span className="nav-badge">
                    {totalUnreadCount > 9 ? '9+' : totalUnreadCount}
                  </span>
                )}
              </Link>
            </li>
            <li>
              <Link to="/editor" className={`nav-link ${isActive('/editor') ? 'active' : ''}`}>
                <Code2 size={16} className="nav-link-icon" />
                Code Editor
              </Link>
            </li>
            <li>
              <Link to="/notifications" className={`nav-link ${isActive('/notifications') ? 'active' : ''} nav-link-flex`}>
                <Bell size={16} />
                Notifications
                {unreadCount > 0 && (
                  <span className="nav-badge">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>
            </li>
            <li>
              <Link to="/profile" className={`nav-link ${isActive('/profile') ? 'active' : ''}`}>
                <UserIcon size={16} className="nav-link-icon" />
                Profile
              </Link>
            </li>
          </ul>
        )}

        <div className="navbar-actions">
          {user && (
            <div ref={notifRef} className="notif-btn">
              <button
                type="button"
                onClick={openNotifications}
                className="theme-btn"
                aria-label="Notifications"
              >
                <Bell size={18} />
                {unreadCount > 0 && (
                  <span className="notif-badge">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="notifications-dropdown glass-panel">
                  <div className="notif-dropdown-content">
                    <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          markAllRead();
                          setNotifOpen(false);
                        }}
                        className="mark-all-read-btn"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="notif-list-scroll">
                    {notifications.length === 0 ? (
                      <div style={{ padding: '28px 16px', textAlign: 'center', color: 'hsl(var(--muted))', fontSize: '0.85rem' }}>
                        No notifications yet. Join requests will appear here.
                      </div>
                    ) : (
                      notifications.map((notif) => (
                        <div
                          key={notif._id}
                          className={`notif-item ${!notif.read ? 'unread' : ''}`}
                        >
                          <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                            <img
                              src={notif.senderAvatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=80&h=80&q=80'}
                              alt={notif.senderName}
                              className="notif-avatar-img"
                            />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <p className="notif-text">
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
                                <div className="notif-actions">
                                  <button
                                    type="button"
                                    className="glow-btn accept-btn"
                                    onClick={() => {
                                      respondToRequest(notif._id, 'accept');
                                      setNotifOpen(false);
                                    }}
                                  >
                                    <Check size={12} /> Accept
                                  </button>
                                  <button
                                    type="button"
                                    className="theme-btn decline-btn"
                                    onClick={() => {
                                      respondToRequest(notif._id, 'decline');
                                      setNotifOpen(false);
                                    }}
                                  >
                                    <X size={12} /> Decline
                                  </button>
                                </div>
                              )}

                              {notif.type === 'join_request' && notif.status !== 'pending' && (
                                <span
                                  className={`notif-status ${notif.status}`}
                                >
                                  {notif.status}
                                </span>
                              )}

                              {notif.type === 'request_accepted' && (
                                <Link
                                  to={`/editor/${notif.projectId}`}
                                  onClick={() => setNotifOpen(false)}
                                  className="notif-open-link"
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
                    className="notif-open-link"
                  >
                    Open Notification Center →
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* Mobile hamburger: shown only on mobile */}
          <button
            ref={menuButtonRef}
            type="button"
            className="theme-btn show-on-mobile hamburger-btn navbar-menu-btn"
            onClick={() => {
              setNotifOpen(false);
              setProfileOpen(false);
              setDrawerOpen(true);
            }}
            aria-label="Open navigation menu"
            aria-expanded={drawerOpen}
            aria-controls="mobile-navigation"
          >
            <Menu size={20} />
          </button>

          {user ? (
            <div ref={profileRef} className="profile-dropdown-container">
              <button
                type="button"
                className="profile-avatar-btn"
                onClick={openProfile}
                aria-label="Profile menu"
              >
                <img
                  src={user.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=80&h=80&q=80'}
                  alt={user.name}
                  className="profile-avatar-img"
                />
              </button>

              {profileOpen && (
                <div className="profile-dropdown-menu">
                  <Link
                    to="/profile"
                    onClick={() => setProfileOpen(false)}
                    className="profile-dropdown-item"
                  >
                    <UserIcon size={16} style={{ color: 'hsl(var(--foreground))' }} />
                    Profile
                  </Link>
                  <button
                    type="button"
                    className="profile-dropdown-item danger"
                    onClick={() => {
                      setProfileOpen(false);
                      logout();
                    }}
                  >
                    <LogOut size={16} />
                    Logout
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link to="/signin" className="glow-btn signin-link">
              Sign In
            </Link>
          )}
        </div>

        <MobileNav isOpen={drawerOpen} onClose={closeDrawer} returnFocusRef={menuButtonRef} />
      </div>
    </nav>
  );
};

export default Navbar;
