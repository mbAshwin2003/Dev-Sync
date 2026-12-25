import React, { memo, useCallback } from 'react';
import { X, ChevronRight } from 'lucide-react';
import { detectLanguageFromName, getLanguageMeta } from '../../utils/editorLanguages';

const EditorTabs = memo(({ openTabs, activeFile, dirtyPaths, collaboratorsInFile, onSelectTab, onCloseTab }) => {
  const breadcrumbs = activeFile ? activeFile.split('/') : [];

  const handleSelectTab = useCallback(
    (filePath) => onSelectTab(filePath),
    [onSelectTab]
  );

  const handleCloseTab = useCallback(
    (e, filePath) => {
      e.stopPropagation();
      onCloseTab(filePath);
    },
    [onCloseTab]
  );

  const handleMiddleClick = useCallback(
    (e, filePath) => {
      if (e.button === 1) {
        e.preventDefault();
        onCloseTab(filePath);
      }
    },
    [onCloseTab]
  );

  return (
    <div className="ide-tabs-wrapper">
      <div className="ide-tabs-bar" role="tablist" aria-label="Open files">
        {openTabs.map((filePath) => {
          const name = filePath.split('/').pop();
          const lang = getLanguageMeta(detectLanguageFromName(name));
          const isActive = filePath === activeFile;
          const isDirty = dirtyPaths.has(filePath);

          return (
            <div
              key={filePath}
              role="tab"
              aria-selected={isActive}
              className={`ide-tab ${isActive ? 'active' : ''}`}
              onClick={() => handleSelectTab(filePath)}
              onMouseDown={(e) => handleMiddleClick(e, filePath)}
              title={filePath}
            >
              <span
                className="ide-file-badge"
                style={{ color: lang.color, borderColor: `${lang.color}44`, backgroundColor: `${lang.color}18` }}
              >
                {lang.short}
              </span>
              <span className="ide-tab-name">{name}</span>
              <button
                type="button"
                className={`ide-tab-close ${isDirty ? 'dirty' : ''}`}
                aria-label={`Close ${name}`}
                onClick={(e) => handleCloseTab(e, filePath)}
              >
                {isDirty ? <span className="ide-dirty-dot-tab" /> : <X size={13} />}
              </button>
            </div>
          );
        })}
      </div>

      {activeFile && (
        <div className="ide-breadcrumbs">
          <div className="ide-breadcrumb-path">
            {breadcrumbs.map((segment, index) => (
              <React.Fragment key={`${segment}-${index}`}>
                {index > 0 && <ChevronRight size={12} className="ide-breadcrumb-sep" />}
                <span className={index === breadcrumbs.length - 1 ? 'current' : ''}>{segment}</span>
              </React.Fragment>
            ))}
          </div>

          {collaboratorsInFile.length > 0 && (
            <div className="ide-file-viewers">
              <span className="ide-file-viewers-label">Viewing:</span>
              {collaboratorsInFile.slice(0, 4).map((peer) => (
                <span
                  key={peer.socketId || peer.id}
                  className="ide-peer-pill"
                  style={{ borderColor: `${peer.color}88`, color: peer.color, backgroundColor: `${peer.color}18` }}
                >
                  {peer.name}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
});

export default EditorTabs;
