import React, { useState, useEffect } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import GitHubConnectCard from '../components/github/GitHubConnectCard';
import { Mail, Github, Linkedin, Save, Edit, CheckCircle } from 'lucide-react';

const Profile = () => {
  const { user, updateProfile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [isEditMode, setIsEditMode] = useState(false);
  const [error, setError] = useState('');
  const [ghNotice, setGhNotice] = useState('');

  useEffect(() => {
    const ghState = searchParams.get('github');
    const msg = searchParams.get('message');
    if (ghState === 'connected') {
      setGhNotice('GitHub account connected successfully!');
      setSearchParams({}, { replace: true });
    } else if (ghState === 'error') {
      setError(msg || 'GitHub OAuth connection failed.');
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const profileStyles = `
    .profile-mobile-pad { padding: 20px 16px !important; }
    .profile-glass-panel {
      max-width: 100%;
      padding: 20px 16px !important;
    }
    .profile-avatar { width: 72px !important; height: 72px !important; }
    .profile-avatar-mobile { width: 72px !important; height: 72px !important; }

    @media (min-width: 768px) {
      .profile-mobile-pad { padding: 60px 20px !important; }
      .profile-glass-panel {
        max-width: 800px;
        padding: 40px !important;
      }
      .profile-avatar { width: 96px !important; height: 96px !important; }
      .profile-avatar-mobile { width: 96px !important; height: 96px !important; }
    }

    .profile-edit-grid {
      grid-template-columns: 1fr !important;
      gap: 16px !important;
    }
    .profile-social-links {
      flex-direction: column !important;
      align-items: stretch !important;
      gap: 10px !important;
    }
    .profile-social-links a,
    .profile-social-links span {
      width: 100% !important;
      text-align: center !important;
    }
    @media (min-width: 768px) {
      .profile-edit-grid {
        grid-template-columns: 1fr 1fr !important;
      }
      .profile-social-links {
        flex-direction: row !important;
        align-items: center !important;
        gap: 16px !important;
      }
      .profile-social-links a,
      .profile-social-links span {
        width: auto !important;
        text-align: left !important;
      }
    }
  `;

  // Profile Edit Fields
  const [editName, setEditName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editSkills, setEditSkills] = useState('');
  const [editGithub, setEditGithub] = useState('');
  const [editLinkedin, setEditLinkedin] = useState('');
  const [editAvatar, setEditAvatar] = useState('');

  useEffect(() => {
    if (user) {
      setEditName(user.name || '');
      setEditBio(user.bio || '');
      setEditSkills(user.skills?.join(', ') || '');
      setEditGithub(user.github || '');
      setEditLinkedin(user.linkedin || '');
      setEditAvatar(user.avatar || '');
    }
  }, [user]);

  if (!user) {
    return <Navigate to="/" replace />;
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setError('');
    const profileData = {
      name: editName,
      bio: editBio,
      skills: editSkills.split(',').map(s => s.trim()).filter(Boolean),
      github: editGithub,
      linkedin: editLinkedin,
      avatar: editAvatar
    };
    const result = await updateProfile(profileData);
    if (result.success) {
      setIsEditMode(false);
    } else {
      setError('Could not update profile. Try again.');
    }
  };

  const startEditing = () => {
    if (user) {
      setEditName(user.name || '');
      setEditBio(user.bio || '');
      setEditSkills(user.skills?.join(', ') || '');
      setEditGithub(user.github || '');
      setEditLinkedin(user.linkedin || '');
      setEditAvatar(user.avatar || '');
    }
    setIsEditMode(true);
  };

  return (
    <>
      <style>{profileStyles}</style>
      <div className="container profile-mobile-pad" style={{ padding: '60px 20px' }}>
        <div className="glass-panel profile-glass-panel" style={{ padding: '40px', maxWidth: '800px', margin: '0 auto' }}>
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
            }}
          >
            {error}
          </div>
        )}

        {isEditMode ? (
          // Edit Profile Mode
          <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <h2 style={{ fontSize: '1.75rem', fontWeight: 700, marginBottom: '10px' }}>Edit Profile</h2>
            
            <div className="profile-edit-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.9rem', fontWeight: 500 }}>Name</label>
                <input type="text" required value={editName} onChange={(e) => setEditName(e.target.value)} />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.9rem', fontWeight: 500 }}>Avatar Image URL</label>
                <input type="text" value={editAvatar} onChange={(e) => setEditAvatar(e.target.value)} placeholder="https://images.unsplash.com/..." />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.9rem', fontWeight: 500 }}>Bio</label>
              <textarea rows={4} value={editBio} onChange={(e) => setEditBio(e.target.value)} placeholder="Tell other developers about yourself..." />
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.9rem', fontWeight: 500 }}>Skills (comma-separated)</label>
              <input type="text" value={editSkills} onChange={(e) => setEditSkills(e.target.value)} placeholder="React, Node.js, Python, Rust" />
            </div>

            <div className="profile-edit-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.9rem', fontWeight: 500 }}><Github size={14} style={{ marginRight: '6px' }} />GitHub URL</label>
                <input type="text" value={editGithub} onChange={(e) => setEditGithub(e.target.value)} placeholder="https://github.com/..." />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.9rem', fontWeight: 500 }}><Linkedin size={14} style={{ marginRight: '6px' }} />LinkedIn URL</label>
                <input type="text" value={editLinkedin} onChange={(e) => setEditLinkedin(e.target.value)} placeholder="https://linkedin.com/in/..." />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '12px' }}>
              <button type="button" className="theme-btn" style={{ padding: '10px 20px' }} onClick={() => setIsEditMode(false)}>
                Cancel
              </button>
              <button type="submit" className="glow-btn">
                <Save size={14} />
                Save Profile
              </button>
            </div>
          </form>
        ) : (
          // View Profile Mode
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid hsl(var(--card-border))', paddingBottom: '32px', marginBottom: '32px', flexWrap: 'wrap', gap: '20px' }}>
              <div style={{ display: 'flex', gap: '24px', alignItems: 'center', flexWrap: 'wrap' }}>
                <img
                  src={user.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&h=150&q=80'}
                  alt={user.name}
                  className="profile-avatar profile-avatar-mobile"
                  style={{ width: '96px', height: '96px', borderRadius: '50%', objectFit: 'cover', border: '3px solid hsl(var(--primary))' }}
                />
                <div>
                  <h2 style={{ fontSize: '2rem', fontWeight: 800 }}>{user.name}</h2>
                  <p style={{ color: 'hsl(var(--muted))', display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                    <Mail size={14} />
                    {user.email}
                  </p>
                  {user.googleId && (
                    <div style={{ marginTop: '6px' }}>
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        fontSize: '0.75rem',
                        padding: '3px 9px',
                        borderRadius: '12px',
                        background: 'rgba(66, 133, 244, 0.12)',
                        color: '#4285F4',
                        border: '1px solid rgba(66, 133, 244, 0.25)',
                        fontWeight: 600
                      }}>
                        <CheckCircle size={12} /> Google Account Connected
                      </span>
                    </div>
                  )}
                </div>
              </div>
              <button className="glow-btn" onClick={startEditing}>
                <Edit size={14} />
                Edit Profile
              </button>
            </div>

            <div style={{ marginBottom: '32px' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: '12px' }}>About Me</h3>
              <p style={{ opacity: 0.85, fontSize: '1.05rem', lineHeight: '1.6' }}>
                {user.bio || "No bio set. Click 'Edit Profile' to add details about yourself."}
              </p>
            </div>

            <div style={{ marginBottom: '32px' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: '12px' }}>My Tech Stack</h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {user.skills && user.skills.length > 0 ? (
                  user.skills.map((skill, index) => (
                    <span key={index} className="badge" style={{ fontSize: '0.9rem', padding: '6px 14px' }}>{skill}</span>
                  ))
                ) : (
                  <p style={{ color: 'hsl(var(--muted))' }}>No skills listed yet.</p>
                )}
              </div>
            </div>

            <div style={{ borderTop: '1px solid hsl(var(--card-border))', paddingTop: '32px' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: '12px' }}>Social Profiles</h3>
              <div className="profile-social-links" style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                {user.github ? (
                  <a href={user.github} target="_blank" rel="noopener noreferrer" className="glow-btn" style={{ padding: '10px 18px', background: 'transparent', border: '1px solid hsl(var(--card-border))', color: 'hsl(var(--foreground))' }}>
                    <Github size={16} />
                    GitHub
                  </a>
                ) : (
                  <span style={{ color: 'hsl(var(--muted))', fontSize: '0.9rem' }}>No GitHub linked</span>
                )}
                {user.linkedin ? (
                  <a href={user.linkedin} target="_blank" rel="noopener noreferrer" className="glow-btn" style={{ padding: '10px 18px', background: 'transparent', border: '1px solid hsl(var(--card-border))', color: 'hsl(var(--foreground))' }}>
                    <Linkedin size={16} />
                    LinkedIn
                  </a>
                ) : (
                  <span style={{ color: 'hsl(var(--muted))', fontSize: '0.9rem' }}>No LinkedIn linked</span>
                )}
              </div>
            </div>

            <div style={{ borderTop: '1px solid hsl(var(--card-border))', paddingTop: '32px', marginTop: '32px' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: '12px' }}>Connected Accounts</h3>
              {ghNotice && (
                <div style={{ padding: '10px 14px', marginBottom: '14px', borderRadius: '8px', background: 'hsl(var(--success) / 0.14)', color: 'hsl(var(--success))', border: '1px solid hsl(var(--success) / 0.35)', fontSize: '0.85rem' }}>
                  {ghNotice}
                </div>
              )}
              <GitHubConnectCard returnTo="/profile" />
            </div>
          </div>
        )}
      </div>
    </div>
    </>
  );
};

export default Profile;
