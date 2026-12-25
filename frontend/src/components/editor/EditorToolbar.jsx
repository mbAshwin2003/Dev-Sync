import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  PanelLeft,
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
  PanelRight
} from 'lucide-react';

const EditorToolbar = ({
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
  toastMessage
}) => {
  return (
    <header className="ide-toolbar">
      <div className="ide-toolbar-left">
        <Link to="/dashboard" className="ide-icon-btn" title="Back to Projects">
          <ArrowLeft size={16} />
        </Link>

        <button
          type="button"
          className={`ide-icon-btn ${sidebarOpen ? 'active' : ''}`}
          onClick={onToggleSidebar}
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
          onClick={onOpenRoomsModal}
          title={`${collaborators.length} online — click to manage rooms, presence & invite link`}
        >
          <Users size={13} className="ide-collab-icon" />
          <div className="ide-avatar-stack">
            {collaborators.slice(0, 4).map((member) => (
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
            {collaborators.length > 4 && (
              <div className="ide-avatar-chip more">+{collaborators.length - 4}</div>
            )}
          </div>
        </button>

        <button
          type="button"
          className="ide-toolbar-btn"
          onClick={onOpenRoomsModal}
          title="Rooms & Shareable Invite Link"
        >
          <Share2 size={14} />
          <span>Share</span>
        </button>

        <button
          type="button"
          className={`ide-toolbar-btn ${aiPanelOpen ? 'active' : ''}`}
          onClick={onToggleAI}
          title="Open AI Coding Assistant"
        >
          <Bot size={14} />
          <span>AI</span>
        </button>

        <button
          type="button"
          className={`ide-toolbar-btn ${bottomPanelOpen ? 'active' : ''}`}
          onClick={onToggleBottomPanel}
          title="Open Bottom Panel (Terminal, Output, Problems, Tests)"
        >
          <PanelRight size={14} />
          <span>Panel</span>
        </button>

        <label className="ide-autosave-toggle" title="Automatically save changes after 1.5s">
          <input type="checkbox" checked={autoSave} onChange={onToggleAutoSave} />
          <span className="ide-toggle-track">
            <span className="ide-toggle-thumb" />
          </span>
          <span className="ide-toggle-label">Auto-Save</span>
        </label>

        <button
          type="button"
          className="ide-toolbar-btn"
          onClick={onFormat}
          disabled={!hasActiveFile}
          title="Format Document (Shift+Alt+F)"
        >
          <Sparkles size={14} />
          <span>Format</span>
        </button>

        <button
          type="button"
          className={`ide-toolbar-btn primary ${dirtyCount > 0 ? 'has-dirty' : ''}`}
          onClick={onSave}
          disabled={!hasActiveFile || isSaving}
          title="Save File (Ctrl+S)"
        >
          <Save size={14} />
          <span>{isSaving ? 'Saving...' : dirtyCount > 1 ? `Save (${dirtyCount})` : 'Save'}</span>
        </button>

        <div className="ide-toolbar-divider" />

        <div className="ide-font-stepper" title="Editor Font Size">
          <button type="button" className="ide-icon-btn" onClick={() => onChangeFontSize(Math.max(11, fontSize - 1))}>
            <Minus size={12} />
          </button>
          <span>{fontSize}px</span>
          <button type="button" className="ide-icon-btn" onClick={() => onChangeFontSize(Math.min(24, fontSize + 1))}>
            <Plus size={12} />
          </button>
        </div>

        <button
          type="button"
          className={`ide-icon-btn ${wordWrap === 'on' ? 'active' : ''}`}
          onClick={onToggleWordWrap}
          title={`Word Wrap: ${wordWrap === 'on' ? 'On' : 'Off'}`}
        >
          <WrapText size={15} />
        </button>

        <button
          type="button"
          className="ide-icon-btn"
          onClick={onDownload}
          disabled={!hasActiveFile}
          title="Download Active File"
        >
          <Download size={15} />
        </button>

        <button
          type="button"
          className="ide-icon-btn"
          onClick={onToggleTheme}
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Theme`}
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>
      </div>
    </header>
  );
};

export default EditorToolbar;
