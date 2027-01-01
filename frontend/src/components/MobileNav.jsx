import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useNotifications } from '../context/NotificationContext';
import { useChat } from '../context/ChatContext';
import { X, Moon, Sun, LogOut, Briefcase, Users, MessageSquare, Code2, Bell, User as UserIcon } from 'lucide-react';

const NAV_LINKS = [
  { to: '/', label: 'Projects', icon: Briefcase },
  { to: '/partners', label: 'Find Partners', icon: Users },
  { to: '/chats', label: 'Chats', icon: MessageSquare, badge: 'chats' },
  { to: '/editor', label: 'Code Editor', icon: Code2 },
  { to: '/notifications', label: 'Notifications', icon: Bell, badge: 'notifications' },
  { to: '/profile', label: 'Profile', icon: UserIcon },
];

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=80&h=80&q=80';

const MobileNav = ({ isOpen, onClose, returnFocusRef }) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { unreadCount } = useNotifications();
  const { totalUnreadCount } = useChat();
  const location = useLocation();
  const [rendered, setRendered] = useState(isOpen);
  const closeButtonRef = useRef(null);
  const navRef = useRef(null);
  const isOpenRef = useRef(isOpen);
  const onCloseRef = useRef(onClose);
  isOpenRef.current = isOpen;
  onCloseRef.current = onClose;

  useEffect(() => {
    if (isOpen) {
      setRendered(true);
      return undefined;
    }
    if (!rendered) return undefined;
    const timer = setTimeout(() => setRendered(false), 220);
    return () => clearTimeout(timer);
  }, [isOpen, rendered]);

  const isActive = (path) =>
    path === '/editor' ? location.pathname.startsWith('/editor') : location.pathname === path;

  useEffect(() => {
    if (!isOpen || !rendered) return undefined;

    const previousOverflow = document.body.style.overflow;
    const focusReturnTarget = returnFocusRef?.current;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }

      if (event.key !== 'Tab') return;
      const focusable = navRef.current?.querySelectorAll('a[href], button:not([disabled])');
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      focusReturnTarget?.focus();
    };
  }, [isOpen, rendered, onClose, returnFocusRef]);

  useEffect(() => {
    if (isOpenRef.current) onCloseRef.current();
  }, [location.pathname]);

  if (!rendered) return null;

  return createPortal(
    <div className="mobile-nav-layer">
      <button
        type="button"
        className={`mobile-nav-backdrop ${isOpen ? '' : 'closing'}`}
        onClick={onClose}
        aria-label="Close navigation menu"
        tabIndex={isOpen ? 0 : -1}
      />
      <nav
        ref={navRef}
        id="mobile-navigation"
        className={`mobile-nav ${isOpen ? '' : 'closing'}`}
        role="dialog"
        aria-modal="true"
        aria-label="Mobile navigation"
        aria-hidden={!isOpen}
        inert={!isOpen}
      >
        <div className="mobile-nav-header">
          <img src="/logo.png" alt="DevSync" className="mobile-nav-logo" />
          <button
            ref={closeButtonRef}
            type="button"
            className="mobile-nav-close"
            onClick={onClose}
            aria-label="Close navigation"
          >
            <X size={22} />
          </button>
        </div>

        <div className="mobile-nav-content">
          {user && (
            <ul className="mobile-nav-list">
              {NAV_LINKS.map(({ to, label, icon: Icon, badge }) => {
                const count = badge === 'chats' ? totalUnreadCount : badge === 'notifications' ? unreadCount : 0;
                return (
                  <li key={to}>
                    <Link
                      to={to}
                      className={`mobile-nav-link ${isActive(to) ? 'active' : ''}`}
                      onClick={onClose}
                      aria-current={isActive(to) ? 'page' : undefined}
                    >
                      <Icon size={19} />
                      <span>{label}</span>
                      {count > 0 && (
                        <span className="mobile-nav-badge">{count > 9 ? '9+' : count}</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}

          {user && (
            <div className="mobile-nav-user-section">
              <div className="mobile-nav-user-row">
                <img
                  src={user.avatar || DEFAULT_AVATAR}
                  alt=""
                  className="mobile-nav-avatar"
                />
                <div className="mobile-nav-user-info">
                  <div className="mobile-nav-user-name">{user.name}</div>
                  <div className="mobile-nav-user-email">{user.email}</div>
                </div>
              </div>
              <button
                type="button"
                className="mobile-nav-logout"
                onClick={() => {
                  onClose();
                  logout();
                }}
              >
                <LogOut size={17} /> Logout
              </button>
            </div>
          )}
        </div>

        <div className="mobile-nav-actions">
          <button
            type="button"
            className="mobile-nav-theme-btn"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            <span>{theme === 'dark' ? 'Light theme' : 'Dark theme'}</span>
          </button>
        </div>
      </nav>
    </div>,
    document.body
  );
};

export default MobileNav;
