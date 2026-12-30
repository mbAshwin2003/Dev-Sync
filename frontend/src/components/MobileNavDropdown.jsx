import React, { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { X, Moon, Sun, LogOut, Briefcase, Users, MessageSquare, Code2, User as UserIcon } from 'lucide-react';

const MobileNavDropdown = ({ isOpen, onClose }) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const dropdownRef = useRef(null);

  const isActive = (path) =>
    path === '/editor' ? location.pathname.startsWith('/editor') : location.pathname === path;

  // Close dropdown on ESC key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <>
      <div className="mobile-dropdown-backdrop" onClick={onClose} />
      <nav className="mobile-dropdown" ref={dropdownRef} role="navigation" aria-label="Mobile navigation">
        <div className="mobile-dropdown-header">
          <span style={{ fontWeight: 800, fontSize: '1.25rem', fontFamily: 'var(--font-mono)', letterSpacing: '-0.02em' }}>
            DevSync
          </span>
          <button
            type="button"
            className="mobile-dropdown-close"
            onClick={onClose}
            aria-label="Close navigation"
          >
            <X size={22} />
          </button>
        </div>

        <div className="mobile-dropdown-nav">
          <ul className="mobile-dropdown-list">
            {user && (
              <>
                <li>
                  <Link
                    to="/"
                    className={`mobile-dropdown-link ${isActive('/') ? 'active' : ''}`}
                    onClick={onClose}
                  >
                    <Briefcase size={18} style={{ color: 'hsl(var(--foreground))' }} />
                    Projects
                  </Link>
                </li>
                <li>
                  <Link
                    to="/partners"
                    className={`mobile-dropdown-link ${isActive('/partners') ? 'active' : ''}`}
                    onClick={onClose}
                  >
                    <Users size={18} style={{ color: 'hsl(var(--foreground))' }} />
                    Find Partners
                  </Link>
                </li>
                <li>
                  <Link
                    to="/chats"
                    className={`mobile-dropdown-link ${isActive('/chats') ? 'active' : ''}`}
                    onClick={onClose}
                    style={{ display: 'flex', alignItems: 'center', gap: '12px' }}
                  >
                    <MessageSquare size={18} style={{ color: 'hsl(var(--foreground))' }} />
                    Chats
                  </Link>
                </li>
                <li>
                  <Link
                    to="/editor"
                    className={`mobile-dropdown-link ${isActive('/editor') ? 'active' : ''}`}
                    onClick={onClose}
                  >
                    <Code2 size={18} style={{ color: 'hsl(var(--foreground))' }} />
                    Code Editor
                  </Link>
                </li>
                <li>
                  <Link
                    to="/profile"
                    className={`mobile-dropdown-link ${isActive('/profile') ? 'active' : ''}`}
                    onClick={onClose}
                  >
                    <UserIcon size={18} style={{ color: 'hsl(var(--foreground))' }} />
                    Profile
                  </Link>
                </li>
              </>
            )}
          </ul>

          {user && (
            <>
              <div className="mobile-dropdown-divider" />

              <div className="mobile-dropdown-user-section">
                <div className="mobile-dropdown-user-row">
                  <img
                    src={user.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=80&h=80&q=80'}
                    alt={user.name}
                    className="mobile-dropdown-avatar"
                  />
                  <div className="mobile-dropdown-user-info">
                    <div className="mobile-dropdown-user-name">{user.name}</div>
                    <div className="mobile-dropdown-user-email">{user.email}</div>
                  </div>
                </div>

                <button
                  type="button"
                  className="mobile-dropdown-logout"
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

        <div className="mobile-dropdown-actions">
          <button
            type="button"
            className="mobile-dropdown-theme-btn"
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

export default MobileNavDropdown;
