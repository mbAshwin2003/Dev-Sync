import React, { useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { X, Moon, Sun, LogOut, Briefcase, Users, MessageSquare, Code2, User as UserIcon } from 'lucide-react';

const MobileNavDrawer = ({ isOpen, onClose }) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const drawerRef = useRef(null);

  const isActive = (path) =>
    path === '/editor' ? location.pathname.startsWith('/editor') : location.pathname === path;

  // Close drawer on ESC key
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

  return (
    <>
      <div className="mobile-drawer-backdrop" onClick={handleClose} />
      <nav className="mobile-drawer" ref={drawerRef} role="navigation" aria-label="Mobile navigation">
        <div className="mobile-drawer-header">
          <span style={{ fontWeight: 800, fontSize: '1.25rem', fontFamily: 'var(--font-mono)', letterSpacing: '-0.02em' }}>DevSync</span>
          <button
            type="button"
            className="mobile-drawer-close"
            onClick={handleClose}
            aria-label="Close navigation"
          >
            <X size={22} />
          </button>
        </div>

        <div className="mobile-drawer-nav">
          <ul className="mobile-drawer-list">
            {user && (
              <>
                <li>
                  <Link
                    to="/"
                    className={`mobile-drawer-link ${isActive('/') ? 'active' : ''}`}
                    onClick={handleNavClick}
                  >
                    <Briefcase size={18} style={{ color: 'hsl(var(--foreground))' }} />
                    Projects
                  </Link>
                </li>
                <li>
                  <Link
                    to="/partners"
                    className={`mobile-drawer-link ${isActive('/partners') ? 'active' : ''}`}
                    onClick={handleNavClick}
                  >
                    <Users size={18} style={{ color: 'hsl(var(--foreground))' }} />
                    Find Partners
                  </Link>
                </li>
                <li>
                  <Link
                    to="/chats"
                    className={`mobile-drawer-link ${isActive('/chats') ? 'active' : ''}`}
                    onClick={handleNavClick}
                    style={{ display: 'flex', alignItems: 'center', gap: '12px' }}
                  >
                    <MessageSquare size={18} style={{ color: 'hsl(var(--foreground))' }} />
                    Chats
                  </Link>
                </li>
                <li>
                  <Link
                    to="/editor"
                    className={`mobile-drawer-link ${isActive('/editor') ? 'active' : ''}`}
                    onClick={handleNavClick}
                  >
                    <Code2 size={18} style={{ color: 'hsl(var(--foreground))' }} />
                    Code Editor
                  </Link>
                </li>
                <li>
                  <Link
                    to="/profile"
                    className={`mobile-drawer-link ${isActive('/profile') ? 'active' : ''}`}
                    onClick={handleNavClick}
                  >
                    <UserIcon size={18} style={{ color: 'hsl(var(--foreground))' }} />
                    Profile
                  </Link>
                </li>
              </>
            )}
          </ul>

          <div className="mobile-drawer-divider" />

          <div className="mobile-drawer-user-section">
            <div className="mobile-drawer-user-row">
              <img
                src={user.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=80&h=80&q=80'}
                alt={user.name}
                className="mobile-drawer-avatar"
              />
              <div className="mobile-drawer-user-info">
                <div className="mobile-drawer-user-name">{user.name}</div>
                <div className="mobile-drawer-user-email">{user.email}</div>
              </div>
            </div>

            <button
              type="button"
              className="mobile-drawer-logout"
              onClick={logout}
              onClickCapture={(e) => {
                e.stopPropagation();
              }}
            >
              <LogOut size={16} /> Logout
            </button>
          </div>
        </div>

        <div className="mobile-drawer-actions">
          <button
            type="button"
            className="mobile-drawer-theme-btn"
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

export default MobileNavDrawer;
