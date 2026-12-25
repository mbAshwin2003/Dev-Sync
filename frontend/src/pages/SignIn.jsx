import React, { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { User, Mail, Lock, UserPlus, LogIn, Sparkles } from 'lucide-react';
import GoogleAuthButton from '../components/GoogleAuthButton';

const SignIn = () => {
  const navigate = useNavigate();
  const { user, login, register } = useAuth();
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const signinStyles = `
    .signin-mobile-pad { padding: 20px 16px !important; }
    .signin-h1 { font-size: 1.75rem !important; }
    .signin-glass-panel {
      width: 100%;
      max-width: 100%;
      padding: 24px 16px !important;
    }
    .signin-input {
      height: 44px !important;
      padding: 0 48px 0 48px !important;
      font-size: 0.95rem !important;
    }

    @media (min-width: 768px) {
      .signin-mobile-pad { padding: 30px 20px !important; }
      .signin-h1 { font-size: 2.5rem !important; }
      .signin-glass-panel {
        width: 100%;
        max-width: 440px;
        padding: 36px 32px !important;
      }
      .signin-input {
        height: auto !important;
        padding-left: 44px !important;
      }
    }
  `;

  // Authentication Fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // If already authenticated, redirect to home/dashboard
  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (isRegisterMode) {
        await register(name, email, password);
      } else {
        await login(email, password);
      }
      navigate('/');
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <style>{signinStyles}</style>
      <div
        className="container signin-mobile-pad"
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: 'calc(100vh - 67px)',
          padding: '30px 20px',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 14px',
              borderRadius: '20px',
              background: 'hsl(var(--card))',
              border: '1px solid hsl(var(--card-border))',
              fontSize: '0.85rem',
              color: 'hsl(var(--primary))',
              fontWeight: 600,
              marginBottom: '12px',
            }}
          >
            <Sparkles size={14} /> Connect & Collaborate with Developers
          </div>
          <h1 style={{ fontSize: '2.5rem', fontWeight: 800, margin: 0, letterSpacing: '-0.02em' }} className="signin-h1">
            Welcome to <span className="gradient-text">DevSync</span>
          </h1>
        <p style={{ color: 'hsl(var(--muted))', marginTop: '8px', fontSize: '1rem', maxWidth: '420px' }}>
          {isRegisterMode
            ? 'Create your developer account to showcase your skills and find project partners'
            : 'Sign in to access your projects, discover teammates, and collaborate'}
        </p>
      </div>

      <div
        className="glass-panel signin-glass-panel"
        style={{
          width: '100%',
          maxWidth: '440px',
          padding: '36px 32px',
          boxShadow: '0 20px 40px -15px rgba(0, 0, 0, 0.3)',
        }}
      >
        <h2 style={{ fontSize: '1.75rem', fontWeight: 700, textAlign: 'center', marginBottom: '6px' }}>
          <span className="gradient-text">{isRegisterMode ? 'Create Account' : 'Sign In'}</span>
        </h2>
        <p style={{ color: 'hsl(var(--muted))', textAlign: 'center', marginBottom: '28px', fontSize: '0.9rem' }}>
          {isRegisterMode ? 'Fill in your details below to get started' : 'Enter your credentials to continue'}
        </p>

        {error && (
          <div
            style={{
              padding: '12px 14px',
              background: 'rgba(239, 68, 68, 0.1)',
              color: 'rgb(239, 68, 68)',
              border: '1px solid rgba(239, 68, 68, 0.25)',
              borderRadius: '8px',
              fontSize: '0.85rem',
              marginBottom: '20px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <span>{error}</span>
          </div>
        )}

        <div style={{ marginBottom: '20px' }}>
          <GoogleAuthButton
            onSuccess={() => navigate('/')}
            onError={(err) => setError(err)}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', margin: '20px 0', gap: '12px' }}>
          <div style={{ flex: 1, height: '1px', background: 'hsl(var(--card-border))' }} />
          <span
            style={{
              fontSize: '0.78rem',
              color: 'hsl(var(--muted))',
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              fontWeight: 600,
            }}
          >
            or continue with email
          </span>
          <div style={{ flex: 1, height: '1px', background: 'hsl(var(--card-border))' }} />
        </div>

        <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {isRegisterMode && (
            <div style={{ position: 'relative' }}>
              <User
                size={16}
                style={{
                  position: 'absolute',
                  left: '14px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'hsl(var(--muted))',
                }}
              />
              <input
                type="text"
                required
                placeholder="Full Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="signin-input"
                style={{ paddingLeft: '44px' }}
              />
            </div>
          )}
          <div style={{ position: 'relative' }}>
            <Mail
              size={16}
              style={{
                position: 'absolute',
                left: '14px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'hsl(var(--muted))',
              }}
            />
            <input
              type="email"
              required
              placeholder="Email Address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="signin-input"
              style={{ paddingLeft: '44px' }}
            />
          </div>
          <div style={{ position: 'relative' }}>
            <Lock
              size={16}
              style={{
                position: 'absolute',
                left: '14px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'hsl(var(--muted))',
              }}
            />
            <input
              type="password"
              required
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="signin-input"
              style={{ paddingLeft: '44px' }}
            />
          </div>

          <button
            type="submit"
            className="glow-btn"
            disabled={submitting}
            style={{
              justifyContent: 'center',
              padding: '12px',
              marginTop: '8px',
              opacity: submitting ? 0.7 : 1,
              cursor: submitting ? 'not-allowed' : 'pointer',
            }}
          >
            {submitting ? (
              <span
                style={{
                  display: 'inline-block',
                  width: '16px',
                  height: '16px',
                  border: '2px solid rgba(255,255,255,0.4)',
                  borderTopColor: '#fff',
                  borderRadius: '50%',
                  animation: 'spin 0.7s linear infinite',
                }}
              />
            ) : isRegisterMode ? (
              <UserPlus size={16} />
            ) : (
              <LogIn size={16} />
            )}
            {submitting
              ? isRegisterMode
                ? 'Creating Account...'
                : 'Signing In...'
              : isRegisterMode
              ? 'Create Account'
              : 'Sign In'}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: '24px', fontSize: '0.9rem', color: 'hsl(var(--muted))' }}>
          {isRegisterMode ? 'Already have an account?' : "Don't have an account yet?"}{' '}
          <button
            type="button"
            onClick={() => {
              setIsRegisterMode(!isRegisterMode);
              setError('');
            }}
            style={{
              background: 'none',
              border: 'none',
              color: 'hsl(var(--primary))',
              cursor: 'pointer',
              fontWeight: 600,
              padding: 0,
            }}
          >
            {isRegisterMode ? 'Sign In' : 'Sign Up'}
          </button>
        </p>
      </div>
      </div>
    </>
  );
};

export default SignIn;
