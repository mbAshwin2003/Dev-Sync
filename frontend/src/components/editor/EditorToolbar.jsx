import { memo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  PanelLeft,
  PanelRight,
  Save,
  Sparkles,
  Sun,
  Moon,
  Download,
  WrapText,
  Minus,
  Plus,
  Users,
  Check,
  Globe,
  Lock,
  Share2,
  Bot,
  Code2,
  FolderOpen
} from 'lucide-react';

const EditorToolbar = memo(({
  projectTitle,
  roomVisibility = 'public',
  onOpenRoomsModal,
  onToggleAI,
  aiPanelOpen = false,
  onToggleBottomPanel,
  bottomPanelOpen = false,
  sidebarOpen,
  onToggleSidebar,
  onSave,
  onFormat,
  onDownload,
  autoSave,
  onToggleAutoSave,
  isSaving,
  dirtyCount,
  hasActiveFile,
  theme,
  onToggleTheme,
  wordWrap,
  onToggleWordWrap,
  fontSize,
  onChangeFontSize,
  collaborators,
  toastMessage,
  mobileView,
  setMobileView,
  isMobile = false
}) => {
  const showLabel = !isMobile;
  const maxAvatars = isMobile ? 2 : 4;

  const handleOpenRoomsModal = useCallback(() => onOpenRoomsModal(), [onOpenRoomsModal]);
  const handleToggleAI = useCallback(() => onToggleAI(), [onToggleAI]);
  const handleToggleBottomPanel = useCallback(() => onToggleBottomPanel(), [onToggleBottomPanel]);
  const handleToggleSidebar = useCallback(() => onToggleSidebar(), [onToggleSidebar]);
  const handleSave = useCallback(() => onSave(), [onSave]);
  const handleFormat = useCallback(() => onFormat(), [onFormat]);
  const handleDownload = useCallback(() => onDownload(), [onDownload]);
  const handleToggleAutoSave = useCallback(() => onToggleAutoSave(), [onToggleAutoSave]);
  const handleToggleTheme = useCallback(() => onToggleTheme(), [onToggleTheme]);
  const handleToggleWordWrap = useCallback(() => onToggleWordWrap(), [onToggleWordWrap]);
  const handleChangeFontSize = useCallback((value) => onChangeFontSize(value), [onChangeFontSize]);
  const handleSetMobileView = useCallback((view) => setMobileView(view), [setMobileView]);

  return (
    <header className="ide-toolbar">
      <div className="ide-toolbar-left">
        <Link to="/dashboard" className="ide-icon-btn" title="Back to Projects">
          <ArrowLeft size={16} />
        </Link>

        <button
          type="button"
          className={`ide-icon-btn ${sidebarOpen ? 'active' : ''}`}
          onClick={handleToggleSidebar}
          title="Toggle File Explorer (Ctrl+B)"
        >
          <PanelLeft size={16} />
        </button>

        <div className="ide-project-meta">
          <span className="ide-project-dot" />
          <span className="ide-project-title">{projectTitle}</span>
          <span className={`ide-vis-badge toolbar ${roomVisibility}`}>
            {roomVisibility === 'private' ? <Lock size={10} /> : <Globe size={10} />}
            {roomVisibility}
          </span>
        </div>

        {toastMessage && (
          <div className="ide-toast">
            <Check size={12} />
            <span>{toastMessage}</span>
          </div>
        )}
      </div>

      <div className="ide-toolbar-right">
        <button
          type="button"
          className="ide-collaborators ide-collab-btn"
          onClick={handleOpenRoomsModal}
          title={`${collaborators.length} online — click to manage rooms, presence & invite link`}
        >
          <Users size={13} className="ide-collab-icon" />
          <div className="ide-avatar-stack">
            {collaborators.slice(0, maxAvatars).map((member) => (
              <div
                key={member.socketId || member.clientId || member.id}
                className="ide-avatar-chip"
                style={{ borderColor: member.color || 'hsl(var(--primary))', backgroundColor: `${member.color || '#7c3aed'}33` }}
                title={member.activeFile ? `${member.name} (online) — ${member.activeFile}` : `${member.name} (online)`}
              >
                {member.avatar ? (
                  <img src={member.avatar} alt={member.name} />
                ) : (
                  <span>{(member.name || 'D').slice(0, 1).toUpperCase()}</span>
                )}
              </div>
            ))}
            {isMobile && collaborators.length > maxAvatars && (
              <div className="ide-avatar-chip more">+{collaborators.length - maxAvatars}</div>
            )}
            {!isMobile && collaborators.length > maxAvatars && (
              <div className="ide-avatar-chip more">+{collaborators.length - maxAvatars}</div>
            )}
          </div>
        </button>

        <button
          type="button"
          className="ide-toolbar-btn ide-toolbar-btn-share"
          onClick={handleOpenRoomsModal}
          title="Rooms & Shareable Invite Link"
        >
          <Share2 size={14} />
          {showLabel && <span>Share</span>}
        </button>

        <button
          type="button"
          className={`ide-toolbar-btn ide-toolbar-btn-ai ${aiPanelOpen ? 'active' : ''}`}
          onClick={handleToggleAI}
          title="Open AI Coding Assistant"
        >
          <Bot size={14} />
          {showLabel && <span>AI</span>}
        </button>

        <button
          type="button"
          className={`ide-toolbar-btn ide-toolbar-btn-panel ${bottomPanelOpen ? 'active' : ''}`}
          onClick={handleToggleBottomPanel}
          title="Open Bottom Panel (Terminal, Output, Problems, Tests)"
        >
          <PanelRight size={14} />
          {showLabel && <span>Panel</span>}
        </button>

        <label className="ide-autosave-toggle" title="Automatically save changes after 1.5s">
          <input type="checkbox" checked={autoSave} onChange={handleToggleAutoSave} />
          <span className="ide-toggle-track">
            <span className="ide-toggle-thumb" />
          </span>
          <span className="ide-toggle-label">Auto-Save</span>
        </label>

        <button
          type="button"
          className="ide-toolbar-btn ide-toolbar-btn-format"
          onClick={handleFormat}
          disabled={!hasActiveFile}
          title="Format Document (Shift+Alt+F)"
        >
          <Sparkles size={14} />
          {showLabel && <span>Format</span>}
        </button>

        <button
          type="button"
          className={`ide-toolbar-btn ide-toolbar-btn-save primary ${dirtyCount > 0 ? 'has-dirty' : ''}`}
          onClick={handleSave}
          disabled={!hasActiveFile || isSaving}
          title="Save File (Ctrl+S)"
        >
          <Save size={14} />
          {showLabel && <span>{isSaving ? 'Saving...' : dirtyCount > 1 ? `Save (${dirtyCount})` : 'Save'}</span>}
        </button>

        <div className="ide-toolbar-divider" />

        <div className="ide-font-stepper" title="Editor Font Size">
          <button type="button" className="ide-icon-btn" onClick={() => handleChangeFontSize(Math.max(11, fontSize - 1))}>
            <Minus size={12} />
          </button>
          <span>{fontSize}px</span>
          <button type="button" className="ide-icon-btn" onClick={() => handleChangeFontSize(Math.min(24, fontSize + 1))}>
            <Plus size={12} />
          </button>
        </div>

        <button
          type="button"
          className={`ide-icon-btn ${wordWrap === 'on' ? 'active' : ''}`}
          onClick={handleToggleWordWrap}
          title={`Word Wrap: ${wordWrap === 'on' ? 'On' : 'Off'}`}
        >
          <WrapText size={15} />
        </button>

        <button
          type="button"
          className="ide-icon-btn ide-toolbar-btn-download"
          onClick={handleDownload}
          disabled={!hasActiveFile}
          title="Download Active File"
        >
          <Download size={15} />
        </button>

        <button
          type="button"
          className="ide-icon-btn ide-toolbar-btn-theme"
          onClick={handleToggleTheme}
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Theme`}
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>
      </div>

      {isMobile && (
        <div className="ide-mobile-view-switcher">
          <button
            type="button"
            className={`ide-mobile-view-btn ${mobileView === 'editor' ? 'active' : ''}`}
            onClick={() => handleSetMobileView('editor')}
            title="Editor"
          >
            <Code2 size={16} />
            <span>Editor</span>
          </button>
          <button
            type="button"
            className={`ide-mobile-view-btn ${mobileView === 'explorer' ? 'active' : ''}`}
            onClick={() => handleSetMobileView('explorer')}
            title="File Explorer"
          >
            <FolderOpen size={16} />
            <span>Explorer</span>
          </button>
          <button
            type="button"
            className={`ide-mobile-view-btn ${mobileView === 'ai' ? 'active' : ''}`}
            onClick={() => handleSetMobileView('ai')}
            title="AI Assistant"
          >
            <Sparkles size={16} />
            <span>AI</span>
          </button>
          <button
            type="button"
            className={`ide-mobile-view-btn ${mobileView === 'panel' ? 'active' : ''}`}
            onClick={() => handleSetMobileView('panel')}
            title="Bottom Panel"
          >
            <PanelRight size={16} />
            <span>Panel</span>
          </button>
          <button
            type="button"
            className={`ide-mobile-view-btn ${mobileView === 'collaborators' ? 'active' : ''}`}
            title="Collaborators"
            aria-label="Open collaborators and sharing"
            onClick={onOpenRoomsModal}
          >
            <Users size={16} />
            <span>Collab</span>
          </button>
        </div>
      )}
    </header>
  );
});

export default EditorToolbar;
