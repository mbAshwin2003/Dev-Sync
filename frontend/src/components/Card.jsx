import { useState, memo } from 'react';
import { Link } from 'react-router-dom';
import { FolderOpen, Github, Linkedin, MessageSquare, Plus, Check, Users } from 'lucide-react';

const cardStyles = `
  @media (max-width: 768px) {
    .card-header-mobile {
      flex-direction: column !important;
      align-items: flex-start !important;
      gap: 12px !important;
    }
    .card-header-mobile > div {
      flex-direction: column !important;
      align-items: flex-start !important;
      gap: 10px !important;
    }
    .card-footer-mobile,
    .card-actions-mobile {
      flex-direction: column !important;
      align-items: stretch !important;
      gap: 10px !important;
    }
    .card-footer-mobile > div,
    .card-actions-mobile > div {
      width: 100% !important;
      justify-content: center !important;
    }
    .card-connect-btn,
    .card-action-btn {
      width: 100% !important;
      justify-content: center !important;
    }
  }

  .card-member-dropdown {
    position: static !important;
    width: 100% !important;
    margin-top: 8px !important;
    box-shadow: none !important;
    border: 1px solid hsl(var(--card-border)) !important;
    max-height: none !important;
  }
`;

const CardStyles = () => <style>{cardStyles}</style>;

const Card = memo(({ type, data, onAction, isOwner = false, isMember = false, hasRequested = false }) => {
  if (type === 'developer') {
    return (
      <>
        <CardStyles />
        <div className="glass-panel dev-card card-developer">
          <div className="card-header-mobile">
            <div style={{ display: 'flex', gap: '16px', alignItems: 'center', marginBottom: '16px' }}>
              <img
                src={data.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=80&h=80&q=80'}
                alt={data.name}
                style={{ width: '48px', height: '48px', borderRadius: '50%', objectFit: 'cover', border: '2px solid hsl(var(--primary))' }}
              />
              <div>
                <h3 style={{ fontSize: '1.15rem' }}>{data.name}</h3>
                <p style={{ fontSize: '0.85rem', color: 'hsl(var(--muted))' }}>{data.email}</p>
              </div>
            </div>
            <p style={{ fontSize: '0.9rem', opacity: 0.85, marginBottom: '16px', minHeight: '40px' }}>
              {data.bio || 'No bio provided.'}
            </p>
          </div>

          <div>
            <div style={{ marginBottom: '16px' }}>
              {data.skills && data.skills.map((skill, idx) => (
                <span key={idx} className="badge">{skill}</span>
              ))}
            </div>

            <div className="card-footer-mobile" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid hsl(var(--card-border))', paddingTop: '12px' }}>
              <div style={{ display: 'flex', gap: '12px' }}>
                {data.github && (
                  <a href={data.github} target="_blank" rel="noopener noreferrer" style={{ color: 'hsl(var(--foreground))', opacity: 0.7 }} className="nav-link">
                    <Github size={18} />
                  </a>
                )}
                {data.linkedin && (
                  <a href={data.linkedin} target="_blank" rel="noopener noreferrer" style={{ color: 'hsl(var(--foreground))', opacity: 0.7 }} className="nav-link">
                    <Linkedin size={18} />
                  </a>
                )}
              </div>
              <button className="glow-btn card-connect-btn" style={{ padding: '6px 12px', fontSize: '0.8rem' }} onClick={() => onAction && onAction(data)}>
                <MessageSquare size={14} />
                Connect
              </button>
            </div>
          </div>
        </div>
      </>
    );
  }

  // Project Card
  return (
    <>
      <CardStyles />
      <div className="glass-panel dev-card card-project">
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
            <h3 style={{ fontSize: '1.2rem', fontWeight: '700' }}>{data.title}</h3>
            <span className="badge" style={{ margin: 0, textTransform: 'uppercase', fontSize: '0.7rem' }}>
              {data.status || 'searching'}
            </span>
          </div>
          <p style={{ fontSize: '0.9rem', opacity: 0.85, marginBottom: '16px', minHeight: '60px' }}>
            {data.description}
          </p>
        </div>

        <div>
          <div style={{ marginBottom: '16px' }}>
            {data.skillsRequired && data.skillsRequired.map((skill, idx) => (
              <span key={idx} className="badge" style={{ backgroundColor: 'hsl(var(--secondary) / 0.1)', color: 'hsl(var(--secondary))', borderColor: 'hsl(var(--secondary) / 0.2)' }}>{skill}</span>
            ))}
          </div>

          <div style={{ marginBottom: '16px' }}>
            <MembersDropdown members={data.members || []} ownerId={String(data.owner?._id || data.owner?.id || data.owner || '')} />
          </div>

          <div className="card-actions-mobile" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid hsl(var(--card-border))', paddingTop: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.8rem', color: 'hsl(var(--muted))' }}>Owner:</span>
              <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{data.owner?.name || 'Unknown'}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Link
                to={`/projects/${data._id}/github`}
                className="theme-btn"
                style={{ padding: '6px 10px', fontSize: '0.8rem', textDecoration: 'none', gap: '5px' }}
                title="Open GitHub Dashboard, PRs & Issues"
              >
                <Github size={14} />
              </Link>
              {isOwner || isMember ? (
                <Link
                  to={`/editor/${data._id}`}
                  className="glow-btn card-action-btn"
                  style={{ padding: '6px 12px', fontSize: '0.8rem', textDecoration: 'none' }}
                >
                  <FolderOpen size={14} />
                  Open Project
                </Link>
              ) : hasRequested ? (
                <button
                  type="button"
                  disabled
                  className="theme-btn card-action-btn"
                  style={{ padding: '6px 12px', fontSize: '0.8rem', opacity: 0.75, cursor: 'default', gap: '5px' }}
                >
                  <Check size={14} />
                  Requested
                </button>
              ) : (
                <button className="glow-btn card-action-btn" style={{ padding: '6px 12px', fontSize: '0.8rem' }} onClick={() => onAction && onAction(data)}>
                  <Plus size={14} />
                  Join Project
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
});

const MembersDropdown = memo(({ members = [], ownerId = '' }) => {
  const [open, setOpen] = useState(false);
  const total = members.length;

  return (
    <div style={{ position: 'relative', display: 'inline-block', width: '100%' }} className="card-member-dropdown">
      <button
        type="button"
        className="theme-btn"
        onClick={() => setOpen((prev) => !prev)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          padding: '8px 12px',
          fontSize: '0.85rem',
          fontWeight: 600
        }}
      >
        <Users size={14} />
        <span>
          {total} member{total !== 1 ? 's' : ''}
        </span>
        <span style={{ fontSize: '0.75rem', opacity: 0.8 }}>{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            marginTop: '6px',
            background: 'hsl(var(--card))',
            border: '1px solid hsl(var(--card-border))',
            borderRadius: '10px',
            boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
            zIndex: 20,
            maxHeight: '260px',
            overflowY: 'auto',
            padding: '6px'
          }}
        >
          {total === 0 ? (
            <div style={{ padding: '10px 12px', fontSize: '0.8rem', color: 'hsl(var(--muted))', textAlign: 'center' }}>
              No members yet
            </div>
          ) : (
            members.map((member, idx) => {
              const mId = String(member?._id || member?.id || member || '');
              const isOwner = mId && mId === ownerId;
              return (
                <div
                  key={String(member?._id || member?.id || member || idx)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '8px 10px',
                    fontSize: '0.85rem',
                    borderRadius: '8px',
                    cursor: 'default',
                    background: isOwner ? 'hsl(var(--primary) / 0.08)' : 'transparent',
                    border: isOwner ? '1px solid hsl(var(--primary) / 0.25)' : 'none'
                  }}
                >
                  <img
                    src={member?.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=80&h=80&q=80'}
                    alt={member?.name || 'Member'}
                    style={{ width: '28px', height: '28px', borderRadius: '50%', objectFit: 'cover', border: '1px solid hsl(var(--card-border))' }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem', fontWeight: 600 }}>
                      {member?.name || 'Member'}
                      {isOwner && (
                        <span
                          style={{
                            fontSize: '0.68rem',
                            padding: '1px 6px',
                            borderRadius: '4px',
                            background: 'hsl(var(--primary))',
                            color: '#fff',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            letterSpacing: '0.04em'
                          }}
                        >
                          Owner
                        </span>
                      )}
                    </div>
                    {member?.email && (
                      <div style={{ fontSize: '0.72rem', color: 'hsl(var(--muted))', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                        {member.email}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
});

export default Card;
