import React, { useState, useMemo, useRef, useEffect, memo } from 'react';
import {
  ChevronRight,
  ChevronDown,
  FilePlus,
  FolderPlus,
  Folder,
  FolderOpen,
  Pencil,
  Trash2,
  RefreshCw,
  ChevronsDownUp,
  Check,
  X
} from 'lucide-react';
import { detectLanguageFromName, getLanguageMeta } from '../../utils/editorLanguages';

const FileBadge = memo(({ filename }) => {
  const lang = getLanguageMeta(detectLanguageFromName(filename));
  return (
    <span
      className="ide-file-badge"
      style={{ color: lang.color, borderColor: `${lang.color}44`, backgroundColor: `${lang.color}18` }}
    >
      {lang.short}
    </span>
  );
});

// A single tree row — memoized so explorer re-renders don't remake every row.
const TreeRow = memo(({
  node,
  depth,
  isFolder,
  isExpanded,
  isSelected,
  isDirty,
  isRenaming,
  renameValue,
  onToggleFolder,
  onSelectFile,
  onStartCreate,
  onStartRename,
  onSetDeletingNode,
  onSubmitRename,
  setRenamingPath,
  setRenameValue,
  setSelectedFolder,
  setContextMenu,
  setErrorMsg,
  errorMsg,
  isMobile,
}) => {
  const renameInputRef = useRef(null);

  return (
    <div key={node.path}>
      <div
        className={`ide-tree-row ${isSelected ? 'active' : ''} ${isMobile ? 'ide-tree-row-mobile' : ''}`}
        style={{ paddingLeft: `${8 + depth * 14}px` }}
        onContextMenu={(e) => {
          if (!isMobile) {
            e.preventDefault();
            e.stopPropagation();
            setContextMenu({ x: e.clientX, y: e.clientY, node });
          }
        }}
        onClick={() => {
          if (isRenaming) return;
          if (isFolder) {
            onToggleFolder(node.path);
          } else {
            setSelectedFolder(node.parentPath || '');
            onSelectFile(node.path);
          }
        }}
        title={node.path}
      >
        <span className="ide-tree-caret">
          {isFolder ? (isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />) : null}
        </span>

        {isFolder ? (
          isExpanded ? (
            <FolderOpen size={14} className="ide-folder-icon" />
          ) : (
            <Folder size={14} className="ide-folder-icon" />
          )
        ) : (
          <FileBadge filename={node.name} />
        )}

        {isRenaming ? (
          <input
            ref={renameInputRef}
            type="text"
            className="ide-tree-input"
            value={renameValue}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => {
              setRenameValue(e.target.value);
              if (errorMsg) setErrorMsg('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onSubmitRename(node);
              } else if (e.key === 'Escape') {
                setRenamingPath(null);
                setErrorMsg('');
              }
            }}
            onBlur={() => onSubmitRename(node)}
          />
        ) : (
          <>
            <span className="ide-tree-label">{node.name}</span>
            {isDirty && <span className="ide-dirty-dot" title="Unsaved changes" />}
            {/* Tap-friendly inline action buttons — always visible (no hover dependency) */}
            <div className="ide-tree-actions">
              {isFolder && (
                <>
                  <button
                    type="button"
                    className="ide-icon-btn"
                    title="New File in Folder"
                    onClick={(e) => { e.stopPropagation(); onStartCreate('file', node.path); }}
                  >
                    <FilePlus size={13} />
                  </button>
                  <button
                    type="button"
                    className="ide-icon-btn"
                    title="New Folder in Folder"
                    onClick={(e) => { e.stopPropagation(); onStartCreate('folder', node.path); }}
                  >
                    <FolderPlus size={13} />
                  </button>
                </>
              )}
              <button type="button" className="ide-icon-btn" title="Rename" onClick={(e) => { e.stopPropagation(); onStartRename(node); }}>
                <Pencil size={12} />
              </button>
              <button
                type="button"
                className="ide-icon-btn danger"
                title="Delete"
                onClick={(e) => { e.stopPropagation(); onSetDeletingNode(node); }}
              >
                <Trash2 size={12} />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
});

const FileExplorer = ({
  nodes,
  activeFile,
  dirtyPaths,
  onSelectFile,
  onCreateNode,
  onRenameNode,
  onDeleteNode,
  onRefresh,
  isRefreshing,
  isMobile = false
}) => {
  const [expandedFolders, setExpandedFolders] = useState(() => new Set(['src', 'examples']));
  const [selectedFolder, setSelectedFolder] = useState('');
  const [creating, setCreating] = useState(null); // { type: 'file'|'folder', parentPath: string }
  const [createValue, setCreateValue] = useState('');
  const [renamingPath, setRenamingPath] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [deletingNode, setDeletingNode] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [contextMenu, setContextMenu] = useState(null); // { x, y, node } — desktop only

  const createInputRef = useRef(null);
  const renameInputRef = useRef(null);

  useEffect(() => {
    if (creating && createInputRef.current) {
      createInputRef.current.focus();
    }
  }, [creating]);

  useEffect(() => {
    if (renamingPath && renameInputRef.current) {
      renameInputRef.current.focus();
      const baseName = renameInputRef.current.value || '';
      const dotIdx = baseName.lastIndexOf('.');
      if (dotIdx > 0) {
        renameInputRef.current.setSelectionRange(0, dotIdx);
      } else {
        renameInputRef.current.select();
      }
    }
  }, [renamingPath]);

  // Close context menu on outside click (desktop only; mobile uses inline buttons)
  useEffect(() => {
    if (!contextMenu) return;
    const closeMenu = () => setContextMenu(null);
    window.addEventListener('click', closeMenu);
    window.addEventListener('blur', closeMenu);
    return () => {
      window.removeEventListener('click', closeMenu);
      window.removeEventListener('blur', closeMenu);
    };
  }, [contextMenu]);

  const childrenMap = useMemo(() => {
    const map = new Map();
    nodes.forEach((node) => {
      const parent = node.parentPath || '';
      if (!map.has(parent)) map.set(parent, []);
      map.get(parent).push(node);
    });
    map.forEach((list) => {
      list.sort((a, b) => {
        if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
    });
    return map;
  }, [nodes]);

  const toggleFolder = (folderPath) => {
    setSelectedFolder(folderPath);
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(folderPath)) next.delete(folderPath);
      else next.add(folderPath);
      return next;
    });
  };

  const collapseAll = () => {
    setExpandedFolders(new Set());
  };

  const startCreate = (type, parentPath = selectedFolder) => {
    setErrorMsg('');
    setRenamingPath(null);
    setDeletingNode(null);
    setCreating({ type, parentPath });
    setCreateValue('');
    if (parentPath) {
      setExpandedFolders((prev) => {
        const next = new Set(prev);
        next.add(parentPath);
        return next;
      });
    }
  };

  const submitCreate = async () => {
    if (!creating) return;
    const trimmed = createValue.trim();
    if (!trimmed) {
      setCreating(null);
      setErrorMsg('');
      return;
    }
    if (/[\\/:*?"<>|]/.test(trimmed)) {
      setErrorMsg('Name cannot contain \\ / : * ? " < > |');
      return;
    }
    try {
      await onCreateNode({ name: trimmed, parentPath: creating.parentPath, type: creating.type });
      setCreating(null);
      setCreateValue('');
      setErrorMsg('');
      if (creating.type === 'folder') {
        const fullPath = creating.parentPath ? `${creating.parentPath}/${trimmed}` : trimmed;
        setExpandedFolders((prev) => new Set(prev).add(fullPath));
      }
    } catch (err) {
      setErrorMsg(err.message || 'Could not create item');
    }
  };

  const startRename = (node) => {
    setErrorMsg('');
    setCreating(null);
    setDeletingNode(null);
    setRenamingPath(node.path);
    setRenameValue(node.name);
  };

  const submitRename = async (node) => {
    const trimmed = renameValue.trim();
    if (!trimmed || trimmed === node.name) {
      setRenamingPath(null);
      setErrorMsg('');
      return;
    }
    if (/[\\/:*?"<>|]/.test(trimmed)) {
      setErrorMsg('Name cannot contain \\ / : * ? " < > |');
      return;
    }
    try {
      await onRenameNode({ oldPath: node.path, newName: trimmed });
      if (node.type === 'folder') {
        const parent = node.parentPath || '';
        const newPath = parent ? `${parent}/${trimmed}` : trimmed;
        setExpandedFolders((prev) => {
          const next = new Set();
          prev.forEach((p) => {
            if (p === node.path) next.add(newPath);
            else if (p.startsWith(`${node.path}/`)) next.add(`${newPath}${p.slice(node.path.length)}`);
            else next.add(p);
          });
          return next;
        });
        if (selectedFolder === node.path) setSelectedFolder(newPath);
      }
      setRenamingPath(null);
      setErrorMsg('');
    } catch (err) {
      setErrorMsg(err.message || 'Could not rename item');
    }
  };

  const confirmDelete = async () => {
    if (!deletingNode) return;
    try {
      await onDeleteNode(deletingNode.path);
      if (selectedFolder === deletingNode.path || selectedFolder.startsWith(`${deletingNode.path}/`)) {
        setSelectedFolder('');
      }
      setDeletingNode(null);
      setErrorMsg('');
    } catch (err) {
      setErrorMsg(err.message || 'Could not delete item');
    }
  };

  const handleContextMenu = (e, node) => {
    e.preventDefault();
    e.stopPropagation();
    // Desktop only: context menu. On mobile, inline action buttons are always visible.
    if (isMobile) return;
    setContextMenu({ x: e.clientX, y: e.clientY, node });
  };

  const renderInlineCreateInput = (depth) => {
    if (!creating) return null;
    return (
      <div className="ide-tree-input-row" style={{ paddingLeft: `${12 + depth * 14}px` }}>
        {creating.type === 'folder' ? (
          <Folder size={14} className="ide-folder-icon" />
        ) : (
          <FileBadge filename={createValue || 'file.js'} />
        )}
        <input
          ref={createInputRef}
          type="text"
          className="ide-tree-input"
          placeholder={creating.type === 'folder' ? 'Folder name...' : 'index.js, main.py...'}
          value={createValue}
          onChange={(e) => {
            setCreateValue(e.target.value);
            if (errorMsg) setErrorMsg('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              submitCreate();
            } else if (e.key === 'Escape') {
              setCreating(null);
              setErrorMsg('');
            }
          }}
          onBlur={() => {
            if (!createValue.trim()) {
              setCreating(null);
              setErrorMsg('');
            }
          }}
        />
        <button type="button" className="ide-inline-btn" onMouseDown={(e) => e.preventDefault()} onClick={submitCreate} title="Create">
          <Check size={12} />
        </button>
        <button
          type="button"
          className="ide-inline-btn"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setCreating(null);
            setErrorMsg('');
          }}
          title="Cancel"
        >
          <X size={12} />
        </button>
      </div>
    );
  };

  const renderNodes = (parentPath = '', depth = 0) => {
    const items = childrenMap.get(parentPath) || [];
    return (
      <>
        {creating && creating.parentPath === parentPath && renderInlineCreateInput(depth)}
        {items.map((node) => {
          const isFolder = node.type === 'folder';
          const isExpanded = isFolder && expandedFolders.has(node.path);
          const isSelected = isFolder ? selectedFolder === node.path : activeFile === node.path;
          const isDirty = !isFolder && dirtyPaths.has(node.path);
          const isRenaming = renamingPath === node.path;

          return (
            <TreeRow
              key={node.path}
              node={node}
              depth={depth}
              isFolder={isFolder}
              isExpanded={isExpanded}
              isSelected={isSelected}
              isDirty={isDirty}
              isRenaming={isRenaming}
              renameValue={renameValue}
              onToggleFolder={toggleFolder}
              onSelectFile={onSelectFile}
              onStartCreate={startCreate}
              onStartRename={startRename}
              onSetDeletingNode={setDeletingNode}
              onSubmitRename={submitRename}
              setRenamingPath={setRenamingPath}
              setRenameValue={setRenameValue}
              setSelectedFolder={setSelectedFolder}
              setContextMenu={setContextMenu}
              setErrorMsg={setErrorMsg}
              errorMsg={errorMsg}
              isMobile={isMobile}
            />
          );
        })}
      </>
    );
  };

  return (
    <aside
      className="ide-explorer"
      onClick={(e) => {
        if (e.target === e.currentTarget) setSelectedFolder('');
      }}
    >
      <div className="ide-explorer-header">
        <span className="ide-explorer-title">EXPLORER</span>
        <div className="ide-explorer-toolbar">
          <button type="button" className="ide-icon-btn" title="New File" onClick={() => startCreate('file', selectedFolder)}>
            <FilePlus size={15} />
          </button>
          <button type="button" className="ide-icon-btn" title="New Folder" onClick={() => startCreate('folder', selectedFolder)}>
            <FolderPlus size={15} />
          </button>
          <button type="button" className="ide-icon-btn" title="Collapse All Folders" onClick={collapseAll}>
            <ChevronsDownUp size={15} />
          </button>
          <button type="button" className="ide-icon-btn" title="Refresh Workspace" onClick={onRefresh}>
            <RefreshCw size={14} className={isRefreshing ? 'ide-spin' : ''} />
          </button>
        </div>
      </div>

      {selectedFolder && (
        <div className="ide-selected-folder-chip">
          <span>Target: {selectedFolder}/</span>
          <button type="button" className="ide-chip-clear" onClick={() => setSelectedFolder('')} title="Create at root">
            <X size={11} />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="ide-explorer-error" role="alert">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg('')} aria-label="Dismiss">
            <X size={12} />
          </button>
        </div>
      )}

      <div className="ide-tree-scroll" onClick={(e) => e.target === e.currentTarget && setSelectedFolder('')}>
        {nodes.length === 0 && !creating ? (
          <div className="ide-empty-tree">
            <p>No files yet</p>
            <button type="button" className="ide-subtle-btn" onClick={() => startCreate('file', '')}>
              <FilePlus size={14} /> Create first file
            </button>
          </div>
        ) : (
          renderNodes('', 0)
        )}
      </div>

      {deletingNode && (
        <div className="ide-delete-confirm">
          <p>
            Delete <strong>{deletingNode.name}</strong>
            {deletingNode.type === 'folder' ? ' and all contents?' : '?'}
          </p>
          <div className="ide-delete-actions">
            <button type="button" className="ide-subtle-btn" onClick={() => setDeletingNode(null)}>
              Cancel
            </button>
            <button type="button" className="ide-danger-btn" onClick={confirmDelete}>
              Delete
            </button>
          </div>
        </div>
      )}

      {/* Desktop-only context menu. On mobile, inline tree actions are always visible (tap-friendly). */}
      {!isMobile && contextMenu && (
        <div
          className="ide-context-menu"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          {contextMenu.node.type === 'folder' && (
            <>
              <button
                type="button"
                onClick={() => {
                  startCreate('file', contextMenu.node.path);
                  setContextMenu(null);
                }}
              >
                <FilePlus size={13} /> New File...
              </button>
              <button
                type="button"
                onClick={() => {
                  startCreate('folder', contextMenu.node.path);
                  setContextMenu(null);
                }}
              >
                <FolderPlus size={13} /> New Folder...
              </button>
              <div className="ide-context-divider" />
            </>
          )}
          <button
            type="button"
            onClick={() => {
              startRename(contextMenu.node);
              setContextMenu(null);
            }}
          >
            <Pencil size={13} /> Rename
          </button>
          <button
            type="button"
            className="danger"
            onClick={() => {
              setDeletingNode(contextMenu.node);
              setContextMenu(null);
            }}
          >
            <Trash2 size={13} /> Delete
          </button>
        </div>
      )}
    </aside>
  );
};

export default FileExplorer;
