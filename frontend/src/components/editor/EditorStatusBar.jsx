import { memo, useCallback } from 'react';
import { Wifi, WifiOff, CheckCircle2, Clock, Loader2 } from 'lucide-react';
import { SUPPORTED_LANGUAGES, getLanguageMeta } from '../../utils/editorLanguages';

const EditorStatusBar = memo(({ connectionMode, saveState, lastSavedAt, cursorPosition, activeLanguage, onChangeLanguage, hasActiveFile, collaboratorCount, isMobile = false }) => {
  const langMeta = getLanguageMeta(activeLanguage);

  const formattedTime = lastSavedAt
    ? new Date(lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : '';

  const handleLanguageChange = useCallback(
    (e) => onChangeLanguage(e.target.value),
    [onChangeLanguage]
  );

  return (
    <footer className={`ide-statusbar ${isMobile ? 'ide-statusbar-mobile' : ''}`}>
      <div className={`ide-statusbar-left ${isMobile ? 'ide-statusbar-stack' : ''}`}>
        <span className={`ide-status-item sync-${connectionMode}`} title="Yjs CRDT real-time synchronization status">
          {connectionMode === 'live' ? (
            <>
              <Wifi size={12} />
              <span>{isMobile ? 'Synced' : `Yjs Synced (${collaboratorCount} online)`}</span>
            </>
          ) : connectionMode === 'syncing' ? (
            <>
              <Loader2 size={12} className="ide-spin" />
              <span>Syncing CRDT...</span>
            </>
          ) : connectionMode === 'reconnecting' ? (
            <>
              <Loader2 size={12} className="ide-spin" />
              <span>Reconnecting...</span>
            </>
          ) : connectionMode === 'tabs' ? (
            <>
              <Wifi size={12} />
              <span>{isMobile ? 'Tab Sync' : `Tab Sync (${collaboratorCount} online)`}</span>
            </>
          ) : (
            <>
              <WifiOff size={12} />
              <span>Local CRDT Mode</span>
            </>
          )}
        </span>

        {hasActiveFile && (
          <span className="ide-status-item">
            {saveState === 'saving' ? (
              <>
                <Loader2 size={12} className="ide-spin" />
                <span>Saving...</span>
              </>
            ) : saveState === 'dirty' ? (
              <>
                <Clock size={12} />
                <span>Unsaved changes</span>
              </>
            ) : (
              <>
                <CheckCircle2 size={12} />
                <span>{formattedTime ? `Saved ${formattedTime}` : 'Saved'}</span>
              </>
            )}
          </span>
        )}
      </div>

      <div className={`ide-statusbar-right ${isMobile ? 'ide-statusbar-stack' : ''}`}>
        {hasActiveFile && (
          <>
            <span className="ide-status-item">
              Ln {cursorPosition.lineNumber}, Col {cursorPosition.column}
            </span>
            <span className="ide-status-item">Spaces: {langMeta.tabSize}</span>
            <span className="ide-status-item">UTF-8</span>
            <label className="ide-language-select-wrap" title="Select Language Mode">
              <span className="ide-lang-dot" style={{ backgroundColor: langMeta.color }} />
              <select
                className="ide-language-select"
                value={activeLanguage}
                onChange={handleLanguageChange}
                aria-label="Language mode"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.id} value={lang.id}>
                    {lang.label}
                  </option>
                ))}
                <option value="plaintext">Plain Text</option>
              </select>
            </label>
          </>
        )}
      </div>
    </footer>
  );
});

export default EditorStatusBar;
