import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { X, Moon, Sun, LogOut, Briefcase, Users, MessageSquare, Code2, User as UserIcon } from 'lucide-react';

const NAV_LINKS = [
  { to: '/', label: 'Projects', icon: Briefcase },
  { to: '/partners', label: 'Find Partners', icon: Users },
  { to: '/chats', label: 'Chats', icon: MessageSquare },
  { to: '/editor', label: 'Code Editor', icon: Code2 },
  { to: '/profile', label: 'Profile', icon: UserIcon },
];

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=80&h=80&q=80';

const MobileNav = ({ isOpen, onClose, mode = 'dropdown' }) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();

  const isActive = (path) =>
    path === '/editor' ? location.pathname.startsWith('/editor') : location.pathname === path;

  const cls = (base) =>
    base ? (mode === 'drawer' ? `mobile-drawer-${base}` : `mobile-dropdown-${base}`) : mode === 'drawer' ? 'mobile-drawer' : 'mobile-dropdown';

  // Close on ESC key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleClose = () => {
    onClose();
  };

  const handleNavClick = () => {
    onClose();
  };

  if (!isOpen) return null;

  const backdrop = (
    <div className={cls('backdrop')} onClick={handleClose} />
  );

  return (
    <>
      {backdrop}
      <nav
        className={cls('')}
        role="navigation"
        aria-label="Mobile navigation"
      >
        <div className={cls('header')}>
          <span style={{ fontWeight: 800, fontSize: '1.25rem', fontFamily: 'var(--font-mono)', letterSpacing: '-0.02em' }}>
            DevSync
          </span>
          <button
            type="button"
            className={cls('close')}
            onClick={handleClose}
            aria-label="Close navigation"
          >
            <X size={22} />
          </button>
        </div>

        <div className={cls('nav')}>
          <ul className={cls('list')}>
            {user && (
              <>
                {NAV_LINKS.map(({ to, label, icon: Icon }) => (
                  <li key={to}>
                    <Link
                      to={to}
                      className={`${cls('link')} ${isActive(to) ? 'active' : ''}`}
                      onClick={handleNavClick}
                    >
                      <Icon size={18} style={{ color: 'hsl(var(--foreground))' }} />
                      {label}
                    </Link>
                  </li>
                ))}
              </>
            )}
          </ul>

          {user && (
            <>
              <div className={cls('divider')} />

              <div className={cls('user-section')}>
                <div className={cls('user-row')}>
                  <img
                    src={user.avatar || DEFAULT_AVATAR}
                    alt={user.name}
                    className={cls('avatar')}
                  />
                  <div className={cls('user-info')}>
                    <div className={cls('user-name')}>{user.name}</div>
                    <div className={cls('user-email')}>{user.email}</div>
                  </div>
                </div>

                <button
                  type="button"
                  className={cls('logout')}
                  onClick={(e) => {
                    e.stopPropagation();
                    logout();
                  }}
                >
                  <LogOut size={16} /> Logout
                </button>
              </div>
            </>
          )}
        </div>

        <div className={cls('actions')}>
          <button
            type="button"
            className={cls('theme-btn')}
            onClick={toggleTheme}
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </nav>
    </>
  );
};

export default MobileNav;
