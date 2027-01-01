import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useParams, useSearchParams, useNavigate, Link } from 'react-router-dom';
import { io } from 'socket.io-client';
import * as Y from 'yjs';
import { Code2, FilePlus, FolderOpen, Sparkles, Lock, Clock, ArrowLeft, Bell } from 'lucide-react';
import { useAuth, API_URL } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useNotifications } from '../context/NotificationContext';
import FileExplorer from '../components/editor/FileExplorer';
import EditorTabs from '../components/editor/EditorTabs';
import EditorToolbar from '../components/editor/EditorToolbar';
import EditorStatusBar from '../components/editor/EditorStatusBar';
import RoomManagerModal from '../components/editor/RoomManagerModal';
import AIAssistantPanel from '../components/editor/AIAssistantPanel';
import BottomPanel from '../components/editor/BottomPanel';
import {
  fetchWorkspaceFiles,
  createWorkspaceNodeApi,
  saveWorkspaceFileApi,
  renameWorkspaceNodeApi,
  deleteWorkspaceNodeApi,
  getSocketServerUrl
} from '../services/workspaceApi';
import { verifyRoomAccessApi } from '../services/roomApi';
import { YjsSocketProvider, updateAwarenessCursorStyles } from '../services/yjsSocketProvider';
import { detectLanguageFromName, getLanguageMeta, SUPPORTED_LANGUAGES } from '../utils/editorLanguages';
import './CodeEditor.css';

/**
 * Load Monaco and its workers only when a file is opened in the editor pane.
 */
const MonacoEditor = React.lazy(async () => {
  const setup = await import('../components/editor/monacoSetup');
  setup.initMonaco();
  const mod = await import('@monaco-editor/react');
  return { default: mod.default };
});

const LazyMonacoEditor = ({ isMobile = false, isActive = true, ...props }) => {
  const [mounted, setMounted] = useState(!isMobile || isActive);

  useEffect(() => {
    if (!isMobile || isActive) setMounted(true);
  }, [isMobile, isActive]);

  if (!mounted) return null;

  return (
    <React.Suspense fallback={(
      <div className="ide-empty-state">
        <div className="ide-loader" />
        <p>Loading editor...</p>
      </div>
    )}>
      <MonacoEditor {...props} />
    </React.Suspense>
  );
};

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
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const inviteToken = searchParams.get('invite') || '';
  const projectId = routeProjectId || 'sandbox';

  const { user, token } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { sendJoinRequest, hasRequestedProject, isAcceptedProject } = useNotifications();

  const [accessStatus, setAccessStatus] = useState(projectId === 'sandbox' ? 'granted' : 'checking');
  const [blockedProject, setBlockedProject] = useState(null);
  const [blockReason, setBlockReason] = useState('project'); // 'project' | 'private_room'
  const [currentRoom, setCurrentRoom] = useState(null);
  const [roomsModalOpen, setRoomsModalOpen] = useState(false);

  const clientIdRef = useRef(`client-${Math.random().toString(36).slice(2, 10)}`);
  const selfUser = useMemo(
    () => ({
      id: String(user?._id || user?.id || clientIdRef.current),
      name: user?.name || 'Developer',
      avatar: user?.avatar || '',
      color: getUserColor(String(user?._id || user?.id || user?.name || clientIdRef.current))
    }),
    [user]
  );

  // Workspace state
  const [projectTitle, setProjectTitle] = useState(
    projectId === 'sandbox' ? 'DevSync Public Sandbox' : 'Collaborative Workspace'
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
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [bottomPanelOpen, setBottomPanelOpen] = useState(false);

  // Mobile view state: which main area is shown on mobile (<768px)
  const [mobileView, setMobileView] = useState('editor'); // 'editor' | 'explorer' | 'ai' | 'panel' | 'collaborators'
  const [isMobile, setIsMobile] = useState(typeof window !== 'undefined' && window.innerWidth < 768);
  const [editorMountVersion, setEditorMountVersion] = useState(0);
  const [autoSave, setAutoSave] = useState(() => localStorage.getItem('devsync_autosave') !== 'false');
  const [fontSize, setFontSize] = useState(() => Number(localStorage.getItem('devsync_fontsize')) || 14);
  const [wordWrap, setWordWrap] = useState(() => localStorage.getItem('devsync_wordwrap') || 'on');
  const [cursorPosition, setCursorPosition] = useState({ lineNumber: 1, column: 1 });

  // Save & feedback state
  const [savingPaths, setSavingPaths] = useState(() => new Set());
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [toastMessage, setToastMessage] = useState('');

  // Collaboration / Yjs state
  const [socketConnected, setSocketConnected] = useState(false);
  const [syncStatus, setSyncStatus] = useState('offline'); // 'synced' | 'syncing' | 'reconnecting' | 'offline'
  const [remotePeers, setRemotePeers] = useState([]);
  const [offlinePeers, setOfflinePeers] = useState([]);
  const [awarenessUsers, setAwarenessUsers] = useState([]);

  const editorRef = useRef(null);
  const socketRef = useRef(null);
  const yDocRef = useRef(null);
  const yProviderRef = useRef(null);
  const monacoBindingRef = useRef(null);
  const cursorStyleElRef = useRef(null);
  const autoSaveTimersRef = useRef(new Map());
  const toastTimerRef = useRef(null);
  const isResizingRef = useRef(false);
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
    toastTimerRef.current = setTimeout(() => setToastMessage(''), 2400);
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

  // Verify room / project access before loading editor
  useEffect(() => {
    if (!projectId || projectId === 'sandbox') {
      setProjectTitle('DevSync Public Sandbox');
      setCurrentRoom({
        roomId: 'sandbox',
        title: 'DevSync Public Sandbox',
        visibility: 'public',
        isOwner: false
      });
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

    const checkProjectMembership = (proj) => {
      if (!proj) return true;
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

    const resolveAccess = async () => {
      // 1) Check Coding Rooms (public/private with invite token)
      const roomResult = await verifyRoomAccessApi(projectId, inviteToken, token, user);
      if (cancelled) return;

      if (roomResult?.room) {
        setCurrentRoom(roomResult.room);
        setProjectTitle(roomResult.room.title || 'Coding Room');
        if (roomResult.allowed) {
          setBlockedProject(null);
          setAccessStatus('granted');
          if (roomResult.joinedViaInvite) {
            showToast(`Joined private room "${roomResult.room.title}"`);
          }
          return;
        }
        setBlockReason('private_room');
        setBlockedProject(roomResult.room);
        setAccessStatus('denied');
        setLoading(false);
        return;
      }

      // 2) Otherwise check DevSync Project approval gate
      setCurrentRoom({
        roomId: projectId,
        title: 'Project Workspace',
        visibility: 'private',
        isOwner: false
      });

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
          if (res.ok) projectData = await res.json();
        } catch {
          // ignore network errors
        }
      }

      if (!projectData) {
        projectData = STARTER_MOCK_PROJECTS.find((p) => String(p._id) === String(projectId)) || null;
      }

      if (cancelled) return;

      const resolvedTitle = projectData?.title || 'Project Workspace';
      setProjectTitle(resolvedTitle);
      setCurrentRoom({
        roomId: projectId,
        title: resolvedTitle,
        visibility: 'private',
        ownerName: projectData?.owner?.name || 'Project Owner',
        isOwner: false
      });

      if (checkProjectMembership(projectData)) {
        setBlockedProject(null);
        setAccessStatus('granted');
      } else {
        setBlockReason('project');
        setBlockedProject(projectData);
        setAccessStatus('denied');
        setLoading(false);
      }
    };

    resolveAccess();
    return () => {
      cancelled = true;
    };
  }, [projectId, inviteToken, token, user, isAcceptedProject, showToast]);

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
      const yText = yDocRef.current?.getText(`file:${filePath}`);
      const contentToSave = yText && yText.length > 0 ? yText.toString() : contentsRef.current[filePath];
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
      if (activeFileRef.current) await saveFile(activeFileRef.current);
      return;
    }
    await Promise.all(targets.map((p) => saveFile(p, { silent: true })));
    showToast(`Saved ${targets.length} file${targets.length > 1 ? 's' : ''}`);
  }, [dirtyPaths, saveFile, showToast]);

  // Apply remote file tree mutations
  const applyRemoteTreeUpdate = useCallback(({ files, oldPath, newPath, deletedPath }) => {
    if (!Array.isArray(files)) return;
    setNodes(files);

    const updateMap = (prev) => {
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
    };

    setContents(updateMap);
    setSavedContents(updateMap);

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

  // Setup Socket.io + Yjs CRDT Document + Awareness Provider
  useEffect(() => {
    if (accessStatus !== 'granted') return undefined;

    const yDoc = new Y.Doc();
    yDocRef.current = yDoc;

    if (!cursorStyleElRef.current) {
      const styleEl = document.createElement('style');
      styleEl.setAttribute('data-yjs-cursors', 'true');
      document.head.appendChild(styleEl);
      cursorStyleElRef.current = styleEl;
    }

    const socketUrl = getSocketServerUrl();
    const socket = io(socketUrl, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 4000
    });
    socketRef.current = socket;

    const provider = new YjsSocketProvider({
      projectId,
      socket,
      doc: yDoc,
      user: selfUser,
      onStatusChange: (status) => setSyncStatus(status),
      onAwarenessUsers: (list) => {
        setAwarenessUsers(list);
        updateAwarenessCursorStyles(provider.awareness, cursorStyleElRef.current);
      }
    });
    yProviderRef.current = provider;

    socket.on('connect', () => {
      setSocketConnected(true);
      setSyncStatus('syncing');
      socket.emit('workspace:join', {
        projectId,
        user: { ...selfUser, activeFile: activeFileRef.current || '' }
      });
      // Re-run Yjs state-vector recovery handshake automatically on every reconnect
      provider.performSync();
    });

    socket.on('disconnect', () => {
      setSocketConnected(false);
      setSyncStatus('reconnecting');
    });

    socket.on('connect_error', () => {
      setSocketConnected(false);
      setSyncStatus('offline');
    });

    socket.io.on('reconnect_attempt', () => {
      setSyncStatus('reconnecting');
    });

    socket.on('presence:update', ({ collaborators, offlineCollaborators }) => {
      setRemotePeers(collaborators || []);
      setOfflinePeers(offlineCollaborators || []);
    });

    socket.on('file:saved', ({ path, updatedBy, updatedAt }) => {
      if (!path) return;
      const latestText = yDoc.getText(`file:${path}`).toString();
      setSavedContents((prev) => ({
        ...prev,
        [path]: latestText || contentsRef.current[path] || prev[path]
      }));
      setLastSavedAt(updatedAt || new Date().toISOString());
      showToast(`${updatedBy} saved ${path.split('/').pop()}`);
    });

    socket.on('tree:update', (payload) => {
      applyRemoteTreeUpdate(payload);
    });

    socket.on('room:visibility-changed', ({ visibility }) => {
      setCurrentRoom((prev) => (prev ? { ...prev, visibility } : prev));
      showToast(`Room is now ${visibility}`);
    });

    const autoSaveTimers = autoSaveTimersRef.current;

    return () => {
      if (monacoBindingRef.current) {
        monacoBindingRef.current.destroy();
        monacoBindingRef.current = null;
      }
      provider.destroy();
      yProviderRef.current = null;
      yDoc.destroy();
      yDocRef.current = null;

      socket.emit('workspace:leave');
      socket.disconnect();
      socketRef.current = null;

      autoSaveTimers.forEach((timer) => clearTimeout(timer));
      autoSaveTimers.clear();
    };
  }, [projectId, selfUser, accessStatus, applyRemoteTreeUpdate, showToast]);

  // Clean up dynamic cursor stylesheet on unmount
  useEffect(() => {
    return () => {
      if (cursorStyleElRef.current) {
        cursorStyleElRef.current.remove();
        cursorStyleElRef.current = null;
      }
    };
  }, []);

  // Bind active Monaco model to its Yjs CRDT Y.Text + Awareness cursors/selections
  useEffect(() => {
    const editor = editorRef.current;
    const yDoc = yDocRef.current;
    const provider = yProviderRef.current;
    if (!editor || !yDoc || !provider || !activeFile || accessStatus !== 'granted') return undefined;

    const model = editor.getModel();
    if (!model) return undefined;

    // Update active file presence
    provider.setActiveFile(activeFile);
    socketRef.current?.emit('presence:file', { projectId, path: activeFile });

    // Clean up previous file binding
    if (monacoBindingRef.current) {
      monacoBindingRef.current.destroy();
      monacoBindingRef.current = null;
    }

    const yText = yDoc.getText(`file:${activeFile}`);
    const initialContent = contentsRef.current[activeFile] ?? '';

    // Seed once if Y.Text is empty across the room
    if (yText.length === 0 && initialContent) {
      provider.seedFileIfEmpty(activeFile, initialContent);
    }

    let binding = null;
    let disposed = false;
    import('y-monaco').then(({ MonacoBinding }) => {
      if (
        disposed ||
        editorRef.current !== editor ||
        yDocRef.current !== yDoc ||
        yProviderRef.current !== provider
      ) return;

      binding = new MonacoBinding(yText, model, new Set([editor]), provider.awareness);
      monacoBindingRef.current = binding;
      updateAwarenessCursorStyles(provider.awareness, cursorStyleElRef.current);
    }).catch((error) => {
      console.error('Could not initialize collaborative editor binding.', error);
    });

    // Sync Y.Text edits back to React contents state for dirty tracking & auto-save
    const onYTextChange = () => {
      const nextValue = yText.toString();
      contentsRef.current = { ...contentsRef.current, [activeFile]: nextValue };
      setContents((prev) => (prev[activeFile] === nextValue ? prev : { ...prev, [activeFile]: nextValue }));

      if (autoSave) {
        clearTimeout(autoSaveTimersRef.current.get(activeFile));
        const timer = setTimeout(() => {
          saveFileRef.current?.(activeFile, { silent: true });
        }, 1500);
        autoSaveTimersRef.current.set(activeFile, timer);
      }
    };

    yText.observe(onYTextChange);
    // Initial style refresh
    updateAwarenessCursorStyles(provider.awareness, cursorStyleElRef.current);

    return () => {
      disposed = true;
      yText.unobserve(onYTextChange);
      if (binding && monacoBindingRef.current === binding) {
        binding.destroy();
        monacoBindingRef.current = null;
      }
    };
  }, [activeFile, projectId, accessStatus, autoSave, loading, editorMountVersion]);

  // Detect mobile viewport and keep mobile view state in sync
  // Debounced to avoid re-rendering on every pixel of drag.
  const debounce = useCallback((fn, wait) => {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), wait);
    };
  }, []);

  const updateMobile = () => setIsMobile(window.innerWidth < 768);
  const debouncedUpdateMobile = useMemo(() => debounce(updateMobile, 150), [debounce]);

  useEffect(() => {
    updateMobile();
    window.addEventListener('resize', debouncedUpdateMobile);
    return () => {
      window.removeEventListener('resize', debouncedUpdateMobile);
    };
  }, [debouncedUpdateMobile]);

  // On mobile, only one main area at a time: hide sidebar/panels when a dedicated mobile view is active
  const showExplorer = isMobile ? mobileView === 'explorer' : sidebarOpen;
  const showAiPanel = isMobile ? mobileView === 'ai' : aiPanelOpen;
  const showBottomPanel = isMobile ? mobileView === 'panel' : bottomPanelOpen;

  const openRoomManager = () => {
    setRoomsModalOpen(true);
    if (isMobile) setMobileView('collaborators');
  };

  const closeRoomManager = () => {
    setRoomsModalOpen(false);
    if (isMobile) setMobileView('editor');
  };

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

    socketRef.current?.emit('tree:update', { projectId, action: 'create', files, actor: selfUser.name });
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
    socketRef.current?.emit('tree:update', { projectId, action: 'rename', files, oldPath, newPath, actor: selfUser.name });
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
    socketRef.current?.emit('tree:update', { projectId, action: 'delete', files, deletedPath, actor: selfUser.name });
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
    const text = yDocRef.current?.getText(`file:${activeFile}`)?.toString() || contents[activeFile] || '';
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile.split('/').pop() || 'file.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleEditorMount = (editor, monaco) => {
    editorRef.current = editor;
    setEditorMountVersion((version) => version + 1);

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
      if (activeFileRef.current && saveFileRef.current) saveFileRef.current(activeFileRef.current);
    });

    editor.addCommand(monaco.KeyMod.Shift | monaco.KeyMod.Alt | monaco.KeyCode.KeyF, () => {
      editor.getAction('editor.action.formatDocument')?.run();
    });

    editor.onDidChangeCursorPosition((e) => {
      setCursorPosition({ lineNumber: e.position.lineNumber, column: e.position.column });
    });

  };

  const handleSwitchRoom = (room) => {
    if (!room?.roomId) return;
    if (room.visibility === 'private' && room.inviteToken) {
      navigate(`/editor/${encodeURIComponent(room.roomId)}?invite=${encodeURIComponent(room.inviteToken)}`);
    } else {
      navigate(`/editor/${encodeURIComponent(room.roomId)}`);
    }
  };

  const handleRoomUpdated = (updatedRoom) => {
    setCurrentRoom(updatedRoom);
    if (updatedRoom?.visibility) {
      socketRef.current?.emit('room:visibility-changed', {
        projectId,
        visibility: updatedRoom.visibility
      });
    }
  };

  const activeLanguage = activeFile
    ? languageOverrides[activeFile] || detectLanguageFromName(activeFile)
    : 'plaintext';
  const activeLangMeta = getLanguageMeta(activeLanguage);

  // Merge online collaborators from Socket presence & Yjs awareness
  const collaborators = useMemo(() => {
    const map = new Map();
    map.set(selfUser.id, { ...selfUser, isSelf: true, activeFile, status: 'online' });
    remotePeers.forEach((peer) => {
      if (peer?.id) map.set(String(peer.id), { ...peer, isSelf: String(peer.id) === selfUser.id, status: 'online' });
    });
    awarenessUsers.forEach((peer) => {
      if (peer?.id) {
        const prev = map.get(String(peer.id)) || {};
        map.set(String(peer.id), { ...prev, ...peer, isSelf: String(peer.id) === selfUser.id, status: 'online' });
      }
    });
    return Array.from(map.values());
  }, [selfUser, remotePeers, awarenessUsers, activeFile]);

  const collaboratorsInFile = useMemo(() => {
    return collaborators.filter((c) => !c.isSelf && c.activeFile === activeFile);
  }, [collaborators, activeFile]);

  const connectionMode = socketConnected
    ? syncStatus === 'syncing'
      ? 'syncing'
      : 'live'
    : syncStatus === 'reconnecting'
      ? 'reconnecting'
      : collaborators.length > 1
        ? 'tabs'
        : 'offline';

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
          <p>Verifying room access...</p>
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
          <h2>{blockReason === 'private_room' ? 'Private Coding Room' : 'Approval Required'}</h2>
          <p>
            {blockReason === 'private_room' ? (
              <>
                <strong>{blockedProject?.title || projectTitle}</strong> is a private room hosted by{' '}
                <strong>{blockedProject?.ownerName || 'its creator'}</strong>. Open it with a valid invitation link to join.
              </>
            ) : (
              <>
                You cannot enter <strong>{blockedProject?.title || projectTitle}</strong> until{' '}
                <strong>{blockedProject?.owner?.name || 'the project creator'}</strong> approves your join request.
              </>
            )}
          </p>
          <div className="ide-empty-actions" style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
            {blockReason === 'project' &&
              (alreadyRequested ? (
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
              ))}
            <Link to="/editor" className="ide-toolbar-btn" style={{ height: '38px', padding: '0 16px', textDecoration: 'none' }}>
              <Code2 size={15} />
              Open Sandbox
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
        roomVisibility={currentRoom?.visibility || 'public'}
        onOpenRoomsModal={openRoomManager}
        onToggleAI={() => {
          if (isMobile) setMobileView((view) => (view === 'ai' ? 'editor' : 'ai'));
          else setAiPanelOpen((p) => !p);
        }}
        aiPanelOpen={aiPanelOpen}
        onToggleBottomPanel={() => {
          if (isMobile) setMobileView((view) => (view === 'panel' ? 'editor' : 'panel'));
          else setBottomPanelOpen((p) => !p);
        }}
        bottomPanelOpen={bottomPanelOpen}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((p) => !p)}
        mobileView={mobileView}
        setMobileView={setMobileView}
        isMobile={isMobile}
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
        {showExplorer && (
          <>
            <div style={{ width: isMobile ? '100%' : `${sidebarWidth}px`, flexShrink: 0, display: 'flex', minHeight: 0 }}>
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
                isMobile={isMobile}
              />
            </div>
            <div className="ide-resizer" onMouseDown={handleResizeStart} title="Drag to resize sidebar" />
          </>
        )}

        <section className={`ide-editor-pane mobile-view-${mobileView} ${showAiPanel ? 'with-ai-panel' : ''} ${showBottomPanel ? 'with-bottom-panel' : ''}`}>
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
              <LazyMonacoEditor
                isMobile={isMobile}
                isActive={!isMobile || mobileView === 'editor'}
                height="100%"
                width="100%"
                path={`file:///workspace/${projectId}/${activeFile}`}
                language={activeLanguage}
                defaultValue={contents[activeFile] ?? ''}
                theme={theme === 'dark' ? 'devsync-dark' : 'devsync-light'}
                onMount={handleEditorMount}
                options={{
                  fontSize: Math.max(isMobile ? 12 : 11, fontSize),
                  fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', Consolas, monospace",
                  fontLigatures: true,
                  tabSize: activeLangMeta.tabSize,
                  insertSpaces: true,
                  wordWrap,
                  minimap: { enabled: !isMobile },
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

          {showAiPanel && (
            <AIAssistantPanel
              open={true}
              onClose={() => {
                if (isMobile) setMobileView('editor');
                else setAiPanelOpen(false);
              }}
              activeFile={activeFile}
              activeContent={contents[activeFile] ?? ''}
              user={selfUser}
              isMobile={isMobile}
            />
          )}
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
        isMobile={isMobile}
      />

      {showBottomPanel && (
        <BottomPanel
          open={true}
          onClose={() => {
            if (isMobile) setMobileView('editor');
            else setBottomPanelOpen(false);
          }}
          activeFile={activeFile}
          onTogglePanel={() => {
            if (isMobile) setMobileView('editor');
            else setBottomPanelOpen((p) => !p);
          }}
          isMobile={isMobile}
        />
      )}

      <RoomManagerModal
        open={roomsModalOpen}
        onClose={closeRoomManager}
        currentRoom={currentRoom}
        currentProjectId={projectId}
        token={token}
        user={selfUser}
        onlineCollaborators={collaborators}
        offlineCollaborators={offlinePeers}
        onSwitchRoom={handleSwitchRoom}
        onRoomUpdated={handleRoomUpdated}
        isMobile={isMobile}
      />
    </div>
  );
};

export default CodeEditor;
