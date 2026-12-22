import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { io } from 'socket.io-client';
import { Code2, FilePlus, FolderOpen, Sparkles, Lock, Clock, ArrowLeft, Bell } from 'lucide-react';
import { useAuth, API_URL } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useNotifications } from '../context/NotificationContext';
import { initMonaco, monaco as monacoInstance } from '../components/editor/monacoSetup';
import FileExplorer from '../components/editor/FileExplorer';
import EditorTabs from '../components/editor/EditorTabs';
import EditorToolbar from '../components/editor/EditorToolbar';
import EditorStatusBar from '../components/editor/EditorStatusBar';
import {
  fetchWorkspaceFiles,
  createWorkspaceNodeApi,
  saveWorkspaceFileApi,
  renameWorkspaceNodeApi,
  deleteWorkspaceNodeApi,
  getSocketServerUrl
} from '../services/workspaceApi';
import { detectLanguageFromName, getLanguageMeta, SUPPORTED_LANGUAGES } from '../utils/editorLanguages';
import './CodeEditor.css';

// Initialize local Monaco workers & custom languages once
initMonaco();

const COLOR_PALETTE = ['#8b5cf6', '#06b6d4', '#ec4899', '#10b981', '#f59e0b', '#3b82f6'];

const getUserColor = (seed = '') => {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return COLOR_PALETTE[Math.abs(hash) % COLOR_PALETTE.length];
};

const getDefaultOpenFiles = (files) => {
  const preferred = ['src/app.js', 'index.html', 'examples/two_sum.py'];
  const filePaths = files.filter((n) => n.type === 'file').map((n) => n.path);
  const picked = preferred.filter((p) => filePaths.includes(p));
  return picked.length > 0 ? picked : filePaths.slice(0, 2);
};

const CodeEditor = () => {
  const { projectId: routeProjectId } = useParams();
  const projectId = routeProjectId || 'sandbox';
  const { user, token } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { sendJoinRequest, hasRequestedProject, isAcceptedProject } = useNotifications();

  const [accessStatus, setAccessStatus] = useState(projectId === 'sandbox' ? 'granted' : 'checking');
  const [blockedProject, setBlockedProject] = useState(null);

  const clientIdRef = useRef(`client-${Math.random().toString(36).slice(2, 10)}`);
  const selfUser = useMemo(
    () => ({
      id: user?.id || user?._id || clientIdRef.current,
      name: user?.name || 'Developer',
      avatar: user?.avatar || '',
      color: getUserColor(user?.id || user?.name || clientIdRef.current)
    }),
    [user]
  );

  // Workspace state
  const [projectTitle, setProjectTitle] = useState(
    projectId === 'sandbox' ? 'DevSync Studio Sandbox' : 'Collaborative Workspace'
  );
  const [nodes, setNodes] = useState([]);
  const [contents, setContents] = useState({});
  const [savedContents, setSavedContents] = useState({});
  const [languageOverrides, setLanguageOverrides] = useState({});
  const [openTabs, setOpenTabs] = useState([]);
  const [activeFile, setActiveFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Editor preferences
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarWidth, setSidebarWidth] = useState(250);
  const [autoSave, setAutoSave] = useState(() => localStorage.getItem('devsync_autosave') !== 'false');
  const [fontSize, setFontSize] = useState(() => Number(localStorage.getItem('devsync_fontsize')) || 14);
  const [wordWrap, setWordWrap] = useState(() => localStorage.getItem('devsync_wordwrap') || 'on');
  const [cursorPosition, setCursorPosition] = useState({ lineNumber: 1, column: 1 });

  // Save & feedback state
  const [savingPaths, setSavingPaths] = useState(() => new Set());
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [toastMessage, setToastMessage] = useState('');

  // Collaboration state
  const [socketConnected, setSocketConnected] = useState(false);
  const [remotePeers, setRemotePeers] = useState([]);
  const [remoteCursors, setRemoteCursors] = useState({}); // key: `${peerId}` -> { path, position, user }

  const editorRef = useRef(null);
  const socketRef = useRef(null);
  const channelRef = useRef(null);
  const autoSaveTimersRef = useRef(new Map());
  const cursorDecorationsRef = useRef([]);
  const dynamicStyleElRef = useRef(null);
  const toastTimerRef = useRef(null);
  const isResizingRef = useRef(false);
  const isRemoteEditRef = useRef(false);
  const contentsRef = useRef(contents);
  const activeFileRef = useRef(activeFile);
  const saveFileRef = useRef(null);

  useEffect(() => {
    contentsRef.current = contents;
  }, [contents]);

  useEffect(() => {
    activeFileRef.current = activeFile;
  }, [activeFile]);

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(''), 2200);
  }, []);

  // Derived dirty paths
  const dirtyPaths = useMemo(() => {
    const dirty = new Set();
    Object.keys(contents).forEach((filePath) => {
      if (savedContents[filePath] !== undefined && contents[filePath] !== savedContents[filePath]) {
        dirty.add(filePath);
      }
    });
    return dirty;
  }, [contents, savedContents]);

  // Verify project access (owner or approved member) before loading editor
  useEffect(() => {
    if (!projectId || projectId === 'sandbox') {
      setProjectTitle('DevSync Studio Sandbox');
      setAccessStatus('granted');
      setBlockedProject(null);
      return;
    }

    let cancelled = false;
    setAccessStatus('checking');

    const STARTER_MOCK_PROJECTS = [
      {
        _id: 'mock-proj-1',
        title: 'AI Code Companion',
        owner: { _id: 'mock-dev-2', name: 'Sarah Connor', email: 'sarah@cyberdyne.io' },
        members: []
      },
      {
        _id: 'mock-proj-2',
        title: 'Decentralized Freelance Platform',
        owner: { _id: 'mock-dev-3', name: 'Vitalik Nakamoto', email: 'vitalik@ethereum.org' },
        members: []
      },
      {
        _id: 'mock-proj-3',
        title: 'Greenhouse Automation Client',
        owner: { _id: 'mock-dev-4', name: 'Marcus Miller', email: 'marcus@miller-iot.com' },
        members: []
      }
    ];

    const checkAccessForProject = (proj) => {
      if (!proj) return true; // unknown custom workspace id falls back to allowed
      if (isAcceptedProject(projectId)) return true;

      const myId = String(user?._id || user?.id || '');
      const myEmail = String(user?.email || '').toLowerCase();
      const ownerId = String(proj.owner?._id || proj.owner?.id || proj.owner || '');
      const ownerEmail = String(proj.owner?.email || '').toLowerCase();

      if ((myId && ownerId && myId === ownerId) || (myEmail && ownerEmail && myEmail === ownerEmail)) {
        return true;
      }

      const members = Array.isArray(proj.members) ? proj.members : [];
      return members.some((m) => {
        const mId = String(m?._id || m?.id || m || '');
        const mEmail = String(m?.email || '').toLowerCase();
        return (myId && mId && myId === mId) || (myEmail && mEmail && myEmail === mEmail);
      });
    };

    const resolveProject = async () => {
      let projectData = null;

      try {
        const localRaw = localStorage.getItem('devsync_local_projects');
        const localList = localRaw ? JSON.parse(localRaw) : [];
        projectData = localList.find((p) => String(p._id) === String(projectId)) || null;
      } catch {
        // ignore storage errors
      }

      if (!projectData) {
        try {
          const res = await fetch(`${API_URL}/projects/${encodeURIComponent(projectId)}`);
          if (res.ok) {
            projectData = await res.json();
          }
        } catch {
          // ignore network errors
        }
      }

      if (!projectData) {
        projectData = STARTER_MOCK_PROJECTS.find((p) => String(p._id) === String(projectId)) || null;
      }

      if (cancelled) return;

      if (projectData?.title) {
        setProjectTitle(projectData.title);
      } else {
        setProjectTitle('Project Workspace');
      }

      if (checkAccessForProject(projectData)) {
        setBlockedProject(null);
        setAccessStatus('granted');
      } else {
        setBlockedProject(projectData);
        setAccessStatus('denied');
        setLoading(false);
      }
    };

    resolveProject();
    return () => {
      cancelled = true;
    };
  }, [projectId, user, isAcceptedProject]);

  // Load workspace files
  const loadWorkspace = useCallback(
    async ({ silent = false } = {}) => {
      if (accessStatus !== 'granted') return;
      if (silent) setIsRefreshing(true);
      else setLoading(true);
      try {
        const { files } = await fetchWorkspaceFiles(projectId, token, selfUser);
        setNodes(files);

        const nextContents = {};
        const nextSaved = {};
        files.forEach((n) => {
          if (n.type === 'file') {
            nextContents[n.path] = n.content || '';
            nextSaved[n.path] = n.content || '';
          }
        });
        setContents(nextContents);
        setSavedContents(nextSaved);

        if (!silent) {
          const initialTabs = getDefaultOpenFiles(files);
          setOpenTabs(initialTabs);
          setActiveFile(initialTabs[0] || null);
        }
      } finally {
        setLoading(false);
        setIsRefreshing(false);
      }
    },
    [projectId, token, selfUser, accessStatus]
  );

  useEffect(() => {
    if (accessStatus === 'granted') {
      loadWorkspace();
    }
  }, [loadWorkspace, accessStatus]);

  // Persist editor preferences
  useEffect(() => {
    localStorage.setItem('devsync_autosave', String(autoSave));
  }, [autoSave]);

  useEffect(() => {
    localStorage.setItem('devsync_fontsize', String(fontSize));
  }, [fontSize]);

  useEffect(() => {
    localStorage.setItem('devsync_wordwrap', wordWrap);
  }, [wordWrap]);

  // Warn before closing tab with unsaved changes
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (dirtyPaths.size > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [dirtyPaths]);

  // Save a single file
  const saveFile = useCallback(
    async (filePath, { silent = false } = {}) => {
      if (!filePath) return;
      const contentToSave = contentsRef.current[filePath];
      if (contentToSave === undefined) return;

      clearTimeout(autoSaveTimersRef.current.get(filePath));
      autoSaveTimersRef.current.delete(filePath);

      setSavingPaths((prev) => new Set(prev).add(filePath));
      try {
        const { node } = await saveWorkspaceFileApi(projectId, { path: filePath, content: contentToSave }, token, selfUser);
        const savedAt = node?.updatedAt || new Date().toISOString();

        setSavedContents((prev) => ({ ...prev, [filePath]: contentToSave }));
        setNodes((prev) =>
          prev.map((n) => (n.path === filePath ? { ...n, content: contentToSave, updatedAt: savedAt } : n))
        );
        setLastSavedAt(savedAt);

        socketRef.current?.emit('file:saved', {
          projectId,
          path: filePath,
          updatedBy: selfUser.name,
          updatedAt: savedAt
        });
        channelRef.current?.postMessage({
          type: 'file:saved',
          senderId: clientIdRef.current,
          path: filePath,
          updatedBy: selfUser.name,
          updatedAt: savedAt
        });

        if (!silent) {
          showToast(`Saved ${filePath.split('/').pop()}`);
        }
      } catch (err) {
        showToast(`Save failed: ${err.message}`);
      } finally {
        setSavingPaths((prev) => {
          const next = new Set(prev);
          next.delete(filePath);
          return next;
        });
      }
    },
    [projectId, token, selfUser, showToast]
  );

  useEffect(() => {
    saveFileRef.current = saveFile;
  }, [saveFile]);

  const saveAllDirty = useCallback(async () => {
    const targets = Array.from(dirtyPaths);
    if (targets.length === 0) {
      if (activeFileRef.current) {
        await saveFile(activeFileRef.current);
      }
      return;
    }
    await Promise.all(targets.map((p) => saveFile(p, { silent: true })));
    showToast(`Saved ${targets.length} file${targets.length > 1 ? 's' : ''}`);
  }, [dirtyPaths, saveFile, showToast]);

  // Apply remote content update safely
  const applyRemoteFileChange = useCallback((path, content) => {
    if (!path) return;
    isRemoteEditRef.current = true;
    setContents((prev) => ({ ...prev, [path]: content }));
    setNodes((prev) => prev.map((n) => (n.path === path ? { ...n, content } : n)));

    const editor = editorRef.current;
    if (editor && activeFileRef.current === path) {
      const model = editor.getModel();
      if (model && model.getValue() !== content) {
        const position = editor.getPosition();
        model.setValue(content);
        if (position) {
          editor.setPosition(position);
        }
      }
    }
    queueMicrotask(() => {
      isRemoteEditRef.current = false;
    });
  }, []);

  // Apply remote file tree mutations
  const applyRemoteTreeUpdate = useCallback(({ files, oldPath, newPath, deletedPath }) => {
    if (!Array.isArray(files)) return;
    setNodes(files);

    setContents((prev) => {
      const next = { ...prev };
      if (deletedPath) {
        Object.keys(next).forEach((k) => {
          if (k === deletedPath || k.startsWith(`${deletedPath}/`)) delete next[k];
        });
      }
      if (oldPath && newPath) {
        Object.keys(next).forEach((k) => {
          if (k === oldPath) {
            next[newPath] = next[k];
            delete next[k];
          } else if (k.startsWith(`${oldPath}/`)) {
            next[`${newPath}${k.slice(oldPath.length)}`] = next[k];
            delete next[k];
          }
        });
      }
      files.forEach((f) => {
        if (f.type === 'file' && next[f.path] === undefined) {
          next[f.path] = f.content || '';
        }
      });
      return next;
    });

    setSavedContents((prev) => {
      const next = { ...prev };
      if (deletedPath) {
        Object.keys(next).forEach((k) => {
          if (k === deletedPath || k.startsWith(`${deletedPath}/`)) delete next[k];
        });
      }
      if (oldPath && newPath) {
        Object.keys(next).forEach((k) => {
          if (k === oldPath) {
            next[newPath] = next[k];
            delete next[k];
          } else if (k.startsWith(`${oldPath}/`)) {
            next[`${newPath}${k.slice(oldPath.length)}`] = next[k];
            delete next[k];
          }
        });
      }
      files.forEach((f) => {
        if (f.type === 'file' && next[f.path] === undefined) {
          next[f.path] = f.content || '';
        }
      });
      return next;
    });

    setOpenTabs((prev) => {
      let next = prev;
      if (deletedPath) {
        next = next.filter((p) => p !== deletedPath && !p.startsWith(`${deletedPath}/`));
      }
      if (oldPath && newPath) {
        next = next.map((p) => {
          if (p === oldPath) return newPath;
          if (p.startsWith(`${oldPath}/`)) return `${newPath}${p.slice(oldPath.length)}`;
          return p;
        });
      }
      return next;
    });

    if (deletedPath && (activeFileRef.current === deletedPath || activeFileRef.current?.startsWith(`${deletedPath}/`))) {
      setActiveFile(null);
    } else if (oldPath && newPath) {
      if (activeFileRef.current === oldPath) setActiveFile(newPath);
      else if (activeFileRef.current?.startsWith(`${oldPath}/`)) {
        setActiveFile(`${newPath}${activeFileRef.current.slice(oldPath.length)}`);
      }
    }
  }, []);

  // Setup Socket.io + BroadcastChannel real-time sync
  useEffect(() => {
    if (accessStatus !== 'granted') return undefined;
    const socketUrl = getSocketServerUrl();
    const socket = io(socketUrl, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
      timeout: 4000
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setSocketConnected(true);
      socket.emit('workspace:join', {
        projectId,
        user: { ...selfUser, activeFile: activeFileRef.current || '' }
      });
    });

    socket.on('disconnect', () => {
      setSocketConnected(false);
    });

    socket.on('connect_error', () => {
      setSocketConnected(false);
    });

    socket.on('presence:update', ({ collaborators }) => {
      setRemotePeers(collaborators || []);
    });

    socket.on('file:change', ({ path, content, senderId }) => {
      if (senderId === clientIdRef.current) return;
      applyRemoteFileChange(path, content);
    });

    socket.on('file:saved', ({ path, updatedBy, updatedAt }) => {
      if (!path) return;
      setSavedContents((prev) => ({
        ...prev,
        [path]: contentsRef.current[path] ?? prev[path]
      }));
      setLastSavedAt(updatedAt || new Date().toISOString());
      showToast(`${updatedBy} saved ${path.split('/').pop()}`);
    });

    socket.on('cursor:move', ({ socketId, path, position, user: peerUser }) => {
      if (!socketId || !peerUser) return;
      setRemoteCursors((prev) => ({
        ...prev,
        [socketId]: { path, position, user: peerUser, ts: Date.now() }
      }));
    });

    socket.on('tree:update', (payload) => {
      applyRemoteTreeUpdate(payload);
    });

    // Cross-tab BroadcastChannel fallback for local real-time collaboration
    let channel = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(`devsync_editor_${projectId}`);
      channelRef.current = channel;

      const announcePresence = () => {
        channel.postMessage({
          type: 'presence:ping',
          senderId: clientIdRef.current,
          user: { ...selfUser, socketId: clientIdRef.current, activeFile: activeFileRef.current || '' }
        });
      };

      channel.onmessage = (event) => {
        const msg = event.data;
        if (!msg || msg.senderId === clientIdRef.current) return;

        if (msg.type === 'file:change') {
          applyRemoteFileChange(msg.path, msg.content);
        } else if (msg.type === 'file:saved') {
          setSavedContents((prev) => ({
            ...prev,
            [msg.path]: contentsRef.current[msg.path] ?? prev[msg.path]
          }));
          setLastSavedAt(msg.updatedAt);
        } else if (msg.type === 'tree:update') {
          applyRemoteTreeUpdate(msg);
        } else if (msg.type === 'cursor:move') {
          setRemoteCursors((prev) => ({
            ...prev,
            [msg.senderId]: { path: msg.path, position: msg.position, user: msg.user, ts: Date.now() }
          }));
        } else if (msg.type === 'presence:ping') {
          setRemotePeers((prev) => {
            const exists = prev.some((p) => p.socketId === msg.senderId);
            if (exists) return prev.map((p) => (p.socketId === msg.senderId ? msg.user : p));
            return [...prev, msg.user];
          });
          channel.postMessage({
            type: 'presence:pong',
            senderId: clientIdRef.current,
            user: { ...selfUser, socketId: clientIdRef.current, activeFile: activeFileRef.current || '' }
          });
        } else if (msg.type === 'presence:pong') {
          setRemotePeers((prev) => {
            const exists = prev.some((p) => p.socketId === msg.senderId);
            if (exists) return prev.map((p) => (p.socketId === msg.senderId ? msg.user : p));
            return [...prev, msg.user];
          });
        } else if (msg.type === 'presence:leave') {
          setRemotePeers((prev) => prev.filter((p) => p.socketId !== msg.senderId));
          setRemoteCursors((prev) => {
            const next = { ...prev };
            delete next[msg.senderId];
            return next;
          });
        }
      };

      announcePresence();
    }

    const clientId = clientIdRef.current;
    const autoSaveTimers = autoSaveTimersRef.current;

    return () => {
      socket.emit('workspace:leave');
      socket.disconnect();
      socketRef.current = null;
      if (channel) {
        channel.postMessage({ type: 'presence:leave', senderId: clientId });
        channel.close();
        channelRef.current = null;
      }
      autoSaveTimers.forEach((timer) => clearTimeout(timer));
      autoSaveTimers.clear();
    };
  }, [projectId, selfUser, accessStatus, applyRemoteFileChange, applyRemoteTreeUpdate, showToast]);

  // Notify collaborators when active file changes
  useEffect(() => {
    socketRef.current?.emit('presence:file', { projectId, path: activeFile || '' });
    channelRef.current?.postMessage({
      type: 'presence:ping',
      senderId: clientIdRef.current,
      user: { ...selfUser, socketId: clientIdRef.current, activeFile: activeFile || '' }
    });
  }, [activeFile, projectId, selfUser]);

  // Render remote cursor decorations in Monaco
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;

    if (!dynamicStyleElRef.current) {
      const style = document.createElement('style');
      style.setAttribute('data-devsync-cursors', 'true');
      document.head.appendChild(style);
      dynamicStyleElRef.current = style;
    }

    const activeCursors = Object.entries(remoteCursors).filter(
      ([id, info]) => id !== socketRef.current?.id && id !== clientIdRef.current && info.path === activeFile
    );

    const cssRules = [];
    const decorations = activeCursors.map(([id, info]) => {
      const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '');
      const color = info.user?.color || '#06b6d4';
      const label = String(info.user?.name || 'Peer').replace(/["\\]/g, '');
      cssRules.push(`
        .remote-cursor-${safeId} {
          border-left: 2px solid ${color};
          margin-left: -1px;
        }
        .remote-cursor-label-${safeId}::after {
          content: "${label}";
          background: ${color};
          color: #ffffff;
          font-size: 10px;
          font-weight: 600;
          padding: 1px 5px;
          border-radius: 3px;
          margin-left: 2px;
          position: relative;
          top: -12px;
          white-space: nowrap;
          pointer-events: none;
        }
      `);

      return {
        range: new monacoInstance.Range(
          info.position.lineNumber,
          info.position.column,
          info.position.lineNumber,
          info.position.column
        ),
        options: {
          className: `remote-cursor-${safeId}`,
          afterContentClassName: `remote-cursor-label-${safeId}`,
          stickiness: monacoInstance.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges
        }
      };
    });

    dynamicStyleElRef.current.textContent = cssRules.join('\n');
    cursorDecorationsRef.current = editor.deltaDecorations(cursorDecorationsRef.current, decorations);
  }, [remoteCursors, activeFile]);

  useEffect(() => {
    return () => {
      if (dynamicStyleElRef.current) {
        dynamicStyleElRef.current.remove();
        dynamicStyleElRef.current = null;
      }
    };
  }, []);

  // Cleanup stale remote cursors occasionally
  useEffect(() => {
    const interval = setInterval(() => {
      const cutoff = Date.now() - 25000;
      setRemoteCursors((prev) => {
        let changed = false;
        const next = {};
        Object.entries(prev).forEach(([k, v]) => {
          if (v.ts > cutoff) next[k] = v;
          else changed = true;
        });
        return changed ? next : prev;
      });
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (e.shiftKey) saveAllDirty();
        else if (activeFileRef.current) saveFile(activeFileRef.current);
      } else if (mod && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setSidebarOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [saveFile, saveAllDirty]);

  // Sidebar resize drag handlers
  const handleResizeStart = (e) => {
    e.preventDefault();
    isResizingRef.current = true;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onMove = (moveEvent) => {
      if (!isResizingRef.current) return;
      const nextWidth = Math.min(420, Math.max(180, moveEvent.clientX));
      setSidebarWidth(nextWidth);
    };

    const onUp = () => {
      isResizingRef.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  // File explorer handlers
  const handleSelectFile = (filePath) => {
    if (!openTabs.includes(filePath)) {
      setOpenTabs((prev) => [...prev, filePath]);
    }
    setActiveFile(filePath);
  };

  const handleCloseTab = (filePath) => {
    const idx = openTabs.indexOf(filePath);
    const nextTabs = openTabs.filter((p) => p !== filePath);
    setOpenTabs(nextTabs);
    if (activeFile === filePath) {
      const fallback = nextTabs[Math.min(idx, nextTabs.length - 1)] || null;
      setActiveFile(fallback);
    }
  };

  const handleCreateNode = async ({ name, parentPath, type }) => {
    const { node, files } = await createWorkspaceNodeApi(projectId, { name, parentPath, type }, token, selfUser);
    setNodes(files);
    if (node.type === 'file') {
      setContents((prev) => ({ ...prev, [node.path]: node.content || '' }));
      setSavedContents((prev) => ({ ...prev, [node.path]: node.content || '' }));
      setOpenTabs((prev) => (prev.includes(node.path) ? prev : [...prev, node.path]));
      setActiveFile(node.path);
    }
    showToast(`Created ${node.name}`);

    const payload = { projectId, action: 'create', files, actor: selfUser.name };
    socketRef.current?.emit('tree:update', payload);
    channelRef.current?.postMessage({ type: 'tree:update', senderId: clientIdRef.current, ...payload });
  };

  const handleRenameNode = async ({ oldPath, newName }) => {
    const { newPath, files } = await renameWorkspaceNodeApi(projectId, { oldPath, newName }, token, selfUser);
    setNodes(files);

    const remapMap = (mapObj) => {
      const next = {};
      Object.entries(mapObj).forEach(([k, v]) => {
        if (k === oldPath) next[newPath] = v;
        else if (k.startsWith(`${oldPath}/`)) next[`${newPath}${k.slice(oldPath.length)}`] = v;
        else next[k] = v;
      });
      return next;
    };

    setContents(remapMap);
    setSavedContents(remapMap);
    setLanguageOverrides((prev) => {
      const next = { ...prev };
      delete next[oldPath];
      return next;
    });
    setOpenTabs((prev) =>
      prev.map((p) => {
        if (p === oldPath) return newPath;
        if (p.startsWith(`${oldPath}/`)) return `${newPath}${p.slice(oldPath.length)}`;
        return p;
      })
    );
    if (activeFile === oldPath) setActiveFile(newPath);
    else if (activeFile?.startsWith(`${oldPath}/`)) {
      setActiveFile(`${newPath}${activeFile.slice(oldPath.length)}`);
    }

    showToast(`Renamed to ${newName}`);
    const payload = { projectId, action: 'rename', files, oldPath, newPath, actor: selfUser.name };
    socketRef.current?.emit('tree:update', payload);
    channelRef.current?.postMessage({ type: 'tree:update', senderId: clientIdRef.current, ...payload });
  };

  const handleDeleteNode = async (targetPath) => {
    const { deletedPath, files } = await deleteWorkspaceNodeApi(projectId, targetPath, token, selfUser);
    setNodes(files);

    const dropKeys = (mapObj) => {
      const next = {};
      Object.entries(mapObj).forEach(([k, v]) => {
        if (k !== deletedPath && !k.startsWith(`${deletedPath}/`)) next[k] = v;
      });
      return next;
    };

    setContents(dropKeys);
    setSavedContents(dropKeys);
    setOpenTabs((prev) => {
      const next = prev.filter((p) => p !== deletedPath && !p.startsWith(`${deletedPath}/`));
      if (activeFile === deletedPath || activeFile?.startsWith(`${deletedPath}/`)) {
        setActiveFile(next[0] || null);
      }
      return next;
    });

    showToast(`Deleted ${deletedPath.split('/').pop()}`);
    const payload = { projectId, action: 'delete', files, deletedPath, actor: selfUser.name };
    socketRef.current?.emit('tree:update', payload);
    channelRef.current?.postMessage({ type: 'tree:update', senderId: clientIdRef.current, ...payload });
  };

  // Code change handler
  const handleEditorChange = (value) => {
    if (!activeFile || isRemoteEditRef.current) return;
    const nextValue = value ?? '';

    contentsRef.current = { ...contentsRef.current, [activeFile]: nextValue };
    setContents((prev) => ({ ...prev, [activeFile]: nextValue }));

    // Real-time broadcast
    socketRef.current?.emit('file:change', {
      projectId,
      path: activeFile,
      content: nextValue,
      senderId: clientIdRef.current,
      senderName: selfUser.name
    });
    channelRef.current?.postMessage({
      type: 'file:change',
      senderId: clientIdRef.current,
      path: activeFile,
      content: nextValue
    });

    // Debounced Auto-Save
    if (autoSave) {
      clearTimeout(autoSaveTimersRef.current.get(activeFile));
      const timer = setTimeout(() => {
        saveFile(activeFile, { silent: true });
      }, 1500);
      autoSaveTimersRef.current.set(activeFile, timer);
    }
  };

  const handleFormatDocument = async () => {
    const editor = editorRef.current;
    if (!editor || !activeFile) return;
    const action = editor.getAction('editor.action.formatDocument');
    if (action) {
      await action.run();
      showToast('Formatted document');
    }
  };

  const handleDownloadActiveFile = () => {
    if (!activeFile) return;
    const blob = new Blob([contents[activeFile] || ''], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile.split('/').pop() || 'file.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleEditorMount = (editor, monaco) => {
    editorRef.current = editor;

    // Bind Ctrl/Cmd+S inside Monaco
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
      if (activeFileRef.current && saveFileRef.current) saveFileRef.current(activeFileRef.current);
    });

    // Bind Shift+Alt+F for formatting
    editor.addCommand(monaco.KeyMod.Shift | monaco.KeyMod.Alt | monaco.KeyCode.KeyF, () => {
      editor.getAction('editor.action.formatDocument')?.run();
    });

    editor.onDidChangeCursorPosition((e) => {
      setCursorPosition({ lineNumber: e.position.lineNumber, column: e.position.column });
      if (!activeFileRef.current) return;
      socketRef.current?.emit('cursor:move', {
        projectId,
        path: activeFileRef.current,
        position: e.position
      });
      channelRef.current?.postMessage({
        type: 'cursor:move',
        senderId: clientIdRef.current,
        path: activeFileRef.current,
        position: e.position,
        user: { id: selfUser.id, name: selfUser.name, color: selfUser.color }
      });
    });
  };

  const activeLanguage = activeFile
    ? languageOverrides[activeFile] || detectLanguageFromName(activeFile)
    : 'plaintext';

  const activeLangMeta = getLanguageMeta(activeLanguage);

  // Deduplicated collaborators list (always includes self)
  const collaborators = useMemo(() => {
    const list = [{ ...selfUser, socketId: socketRef.current?.id || clientIdRef.current, activeFile }];
    const seen = new Set([selfUser.id, clientIdRef.current, socketRef.current?.id].filter(Boolean));
    remotePeers.forEach((peer) => {
      const key = peer.socketId || peer.id;
      if (!key || seen.has(key) || (peer.id === selfUser.id && peer.socketId === socketRef.current?.id)) return;
      seen.add(key);
      list.push(peer);
    });
    return list;
  }, [selfUser, remotePeers, activeFile]);

  const collaboratorsInFile = useMemo(() => {
    return collaborators.filter(
      (c) => c.socketId !== (socketRef.current?.id || clientIdRef.current) && c.activeFile === activeFile
    );
  }, [collaborators, activeFile]);

  const connectionMode = socketConnected ? 'live' : remotePeers.length > 0 ? 'tabs' : 'offline';

  const activeSaveState = !activeFile
    ? 'saved'
    : savingPaths.has(activeFile)
      ? 'saving'
      : dirtyPaths.has(activeFile)
        ? 'dirty'
        : 'saved';

  const starterQuickOpen = useMemo(() => nodes.filter((n) => n.type === 'file').slice(0, 6), [nodes]);

  if (accessStatus === 'checking') {
    return (
      <div className="ide-shell">
        <div className="ide-empty-state">
          <div className="ide-loader" />
          <p>Verifying project access...</p>
        </div>
      </div>
    );
  }

  if (accessStatus === 'denied') {
    const alreadyRequested = hasRequestedProject(projectId);
    return (
      <div className="ide-shell">
        <div className="ide-empty-state">
          <div className="ide-empty-icon">
            <Lock size={34} />
          </div>
          <h2>Approval Required</h2>
          <p>
            You cannot enter <strong>{blockedProject?.title || projectTitle}</strong> until{' '}
            <strong>{blockedProject?.owner?.name || 'the project creator'}</strong> approves your join request.
          </p>
          <div className="ide-empty-actions" style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
            {alreadyRequested ? (
              <button type="button" className="ide-toolbar-btn" disabled style={{ height: '38px', padding: '0 16px' }}>
                <Clock size={15} />
                Request Pending Approval
              </button>
            ) : (
              <button
                type="button"
                className="glow-btn"
                onClick={() => blockedProject && sendJoinRequest(blockedProject)}
              >
                <Bell size={15} />
                Request to Join Project
              </button>
            )}
            <Link to="/notifications" className="ide-toolbar-btn" style={{ height: '38px', padding: '0 16px', textDecoration: 'none' }}>
              <Bell size={15} />
              Notification Center
            </Link>
            <Link to="/dashboard" className="ide-toolbar-btn" style={{ height: '38px', padding: '0 16px', textDecoration: 'none' }}>
              <ArrowLeft size={15} />
              Back to Projects
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="ide-shell">
      <EditorToolbar
        projectTitle={projectTitle}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((p) => !p)}
        onSave={() => (activeFile ? saveFile(activeFile) : saveAllDirty())}
        onFormat={handleFormatDocument}
        onDownload={handleDownloadActiveFile}
        autoSave={autoSave}
        onToggleAutoSave={() => setAutoSave((p) => !p)}
        isSaving={activeFile ? savingPaths.has(activeFile) : false}
        dirtyCount={dirtyPaths.size}
        hasActiveFile={Boolean(activeFile)}
        theme={theme}
        onToggleTheme={toggleTheme}
        wordWrap={wordWrap}
        onToggleWordWrap={() => setWordWrap((p) => (p === 'on' ? 'off' : 'on'))}
        fontSize={fontSize}
        onChangeFontSize={setFontSize}
        collaborators={collaborators}
        toastMessage={toastMessage}
      />

      <div className="ide-body">
        {sidebarOpen && (
          <>
            <div style={{ width: `${sidebarWidth}px`, flexShrink: 0, display: 'flex', minHeight: 0 }}>
              <FileExplorer
                nodes={nodes}
                activeFile={activeFile}
                dirtyPaths={dirtyPaths}
                onSelectFile={handleSelectFile}
                onCreateNode={handleCreateNode}
                onRenameNode={handleRenameNode}
                onDeleteNode={handleDeleteNode}
                onRefresh={() => loadWorkspace({ silent: true })}
                isRefreshing={isRefreshing}
              />
            </div>
            <div className="ide-resizer" onMouseDown={handleResizeStart} title="Drag to resize sidebar" />
          </>
        )}

        <section className="ide-editor-pane">
          {openTabs.length > 0 && (
            <EditorTabs
              openTabs={openTabs}
              activeFile={activeFile}
              dirtyPaths={dirtyPaths}
              collaboratorsInFile={collaboratorsInFile}
              onSelectTab={setActiveFile}
              onCloseTab={handleCloseTab}
            />
          )}

          <div className="ide-monaco-container">
            {loading ? (
              <div className="ide-empty-state">
                <div className="ide-loader" />
                <p>Loading workspace files...</p>
              </div>
            ) : activeFile ? (
              <Editor
                height="100%"
                width="100%"
                path={`file:///workspace/${activeFile}`}
                language={activeLanguage}
                value={contents[activeFile] ?? ''}
                theme={theme === 'dark' ? 'devsync-dark' : 'devsync-light'}
                onChange={handleEditorChange}
                onMount={handleEditorMount}
                options={{
                  fontSize,
                  fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', Consolas, monospace",
                  fontLigatures: true,
                  tabSize: activeLangMeta.tabSize,
                  insertSpaces: true,
                  wordWrap,
                  minimap: { enabled: true },
                  smoothScrolling: true,
                  cursorBlinking: 'smooth',
                  cursorSmoothCaretAnimation: 'on',
                  bracketPairColorization: { enabled: true },
                  autoClosingBrackets: 'always',
                  autoClosingQuotes: 'always',
                  formatOnPaste: true,
                  suggestOnTriggerCharacters: true,
                  quickSuggestions: { other: true, comments: false, strings: true },
                  scrollBeyondLastLine: false,
                  padding: { top: 12, bottom: 12 },
                  automaticLayout: true,
                  renderLineHighlight: 'all'
                }}
              />
            ) : (
              <div className="ide-empty-state">
                <div className="ide-empty-icon">
                  <Code2 size={36} />
                </div>
                <h2>DevSync Collaborative Editor</h2>
                <p>Select a file from the explorer or jump right into a starter file below.</p>
                <div className="ide-lang-chips">
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <span
                      key={lang.id}
                      className="ide-lang-chip"
                      style={{ color: lang.color, borderColor: `${lang.color}44`, backgroundColor: `${lang.color}12` }}
                    >
                      {lang.label}
                    </span>
                  ))}
                </div>
                <div className="ide-empty-actions">
                  <button
                    type="button"
                    className="glow-btn"
                    onClick={() =>
                      handleCreateNode({
                        name: `snippet-${Date.now().toString().slice(-3)}.js`,
                        parentPath: '',
                        type: 'file'
                      }).catch((err) => showToast(err.message))
                    }
                  >
                    <FilePlus size={15} />
                    New File
                  </button>
                  {!sidebarOpen && (
                    <button type="button" className="ide-toolbar-btn" onClick={() => setSidebarOpen(true)}>
                      <FolderOpen size={15} />
                      Open Explorer
                    </button>
                  )}
                </div>
                {starterQuickOpen.length > 0 && (
                  <div className="ide-quick-files">
                    <div className="ide-quick-label">
                      <Sparkles size={13} /> Quick Open
                    </div>
                    <div className="ide-quick-grid">
                      {starterQuickOpen.map((f) => {
                        const lang = getLanguageMeta(detectLanguageFromName(f.name));
                        return (
                          <button key={f.path} type="button" className="ide-quick-item" onClick={() => handleSelectFile(f.path)}>
                            <span className="ide-lang-dot" style={{ backgroundColor: lang.color }} />
                            <span>{f.path}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                <div className="ide-shortcuts">
                  <span><kbd>Ctrl</kbd>+<kbd>S</kbd> Save</span>
                  <span><kbd>Shift</kbd>+<kbd>Alt</kbd>+<kbd>F</kbd> Format</span>
                  <span><kbd>Ctrl</kbd>+<kbd>B</kbd> Toggle Explorer</span>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      <EditorStatusBar
        connectionMode={connectionMode}
        saveState={activeSaveState}
        lastSavedAt={lastSavedAt}
        cursorPosition={cursorPosition}
        activeLanguage={activeLanguage}
        onChangeLanguage={(lang) => {
          if (!activeFile) return;
          setLanguageOverrides((prev) => ({ ...prev, [activeFile]: lang }));
          showToast(`Language set to ${getLanguageMeta(lang).label}`);
        }}
        hasActiveFile={Boolean(activeFile)}
        collaboratorCount={collaborators.length}
      />
    </div>
  );
};

export default CodeEditor;
