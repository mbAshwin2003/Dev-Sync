import { Code2, FolderOpen, Bot, Terminal } from 'lucide-react';

const MobilePanelNav = ({ mobileView, setMobileView }) => {
  return (
    <div className="mobile-panel-nav show-on-mobile" style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-around',
      background: 'hsl(var(--card))',
      borderBottom: '1px solid hsl(var(--card-border))',
      padding: '8px 4px',
      flexShrink: 0
    }}>
      <button
        type="button"
        className={`mobile-panel-tab ${mobileView === 'explorer' ? 'active' : ''}`}
        onClick={() => setMobileView('explorer')}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '2px',
          background: 'transparent',
          border: 'none',
          color: mobileView === 'explorer' ? 'hsl(var(--primary))' : 'hsl(var(--muted))',
          fontSize: '0.7rem',
          fontWeight: 600,
          cursor: 'pointer',
          padding: '6px 10px',
          minWidth: '44px',
          minHeight: '44px'
        }}
      >
        <FolderOpen size={18} />
        <span>Explorer</span>
      </button>

      <button
        type="button"
        className={`mobile-panel-tab ${mobileView === 'editor' ? 'active' : ''}`}
        onClick={() => setMobileView('editor')}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '2px',
          background: 'transparent',
          border: 'none',
          color: mobileView === 'editor' ? 'hsl(var(--primary))' : 'hsl(var(--muted))',
          fontSize: '0.7rem',
          fontWeight: 600,
          cursor: 'pointer',
          padding: '6px 10px',
          minWidth: '44px',
          minHeight: '44px'
        }}
      >
        <Code2 size={18} />
        <span>Editor</span>
      </button>

      <button
        type="button"
        className={`mobile-panel-tab ${mobileView === 'ai' ? 'active' : ''}`}
        onClick={() => setMobileView('ai')}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '2px',
          background: 'transparent',
          border: 'none',
          color: mobileView === 'ai' ? 'hsl(var(--primary))' : 'hsl(var(--muted))',
          fontSize: '0.7rem',
          fontWeight: 600,
          cursor: 'pointer',
          padding: '6px 10px',
          minWidth: '44px',
          minHeight: '44px'
        }}
      >
        <Bot size={18} />
        <span>AI Assistant</span>
      </button>

      <button
        type="button"
        className={`mobile-panel-tab ${mobileView === 'panel' ? 'active' : ''}`}
        onClick={() => setMobileView('panel')}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '2px',
          background: 'transparent',
          border: 'none',
          color: mobileView === 'panel' ? 'hsl(var(--primary))' : 'hsl(var(--muted))',
          fontSize: '0.7rem',
          fontWeight: 600,
          cursor: 'pointer',
          padding: '6px 10px',
          minWidth: '44px',
          minHeight: '44px'
        }}
      >
        <Terminal size={18} />
        <span>Terminal</span>
      </button>
    </div>
  );
};

export default MobilePanelNav;
