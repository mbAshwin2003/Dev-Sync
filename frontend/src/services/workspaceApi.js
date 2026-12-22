import { API_URL } from '../context/AuthContext';
import { createOfflineStarterNodes, detectLanguageFromName, getStarterContentForFile } from '../utils/editorLanguages';

const STORAGE_PREFIX = 'devsync_workspace_';

export const getSocketServerUrl = () => {
  return API_URL.replace(/\/api\/?$/, '');
};

const getAuthHeaders = (token, user) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token && !token.startsWith('mock-')) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (user?.name) {
    headers['X-Editor-Name'] = user.name;
  }
  if (user?.id || user?._id) {
    headers['x-user-id'] = String(user._id || user.id);
  }
  if (user?.email) {
    headers['x-user-email'] = user.email;
  }
  return headers;
};

const normalizePath = (p = '') =>
  String(p).replace(/\\/g, '/').replace(/\/+/g, '/').replace(/^\/+|\/+$/g, '').trim();

const getParentPath = (p = '') => {
  const clean = normalizePath(p);
  const idx = clean.lastIndexOf('/');
  return idx === -1 ? '' : clean.slice(0, idx);
};

const sortNodes = (nodes) =>
  [...nodes].sort((a, b) => {
    if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
    return a.path.localeCompare(b.path);
  });

const readLocalWorkspace = (projectId) => {
  const key = `${STORAGE_PREFIX}${projectId}`;
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return sortNodes(parsed);
    }
  } catch {
    // ignore storage errors
  }
  const starter = createOfflineStarterNodes(projectId);
  writeLocalWorkspace(projectId, starter);
  return sortNodes(starter);
};

const writeLocalWorkspace = (projectId, nodes) => {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${projectId}`, JSON.stringify(nodes));
  } catch {
    // ignore quota errors
  }
};

const fetchWithTimeout = (url, options = {}, timeoutMs = 4500) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
};

export const fetchWorkspaceFiles = async (projectId, token, user) => {
  try {
    const res = await fetchWithTimeout(`${API_URL}/workspaces/${encodeURIComponent(projectId)}/files`, {
      headers: getAuthHeaders(token, user)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const files = sortNodes(data.files || []);
    writeLocalWorkspace(projectId, files);
    return { files, source: 'server' };
  } catch {
    return { files: readLocalWorkspace(projectId), source: 'local' };
  }
};

export const createWorkspaceNodeApi = async (projectId, payload, token, user) => {
  const cleanName = String(payload.name || '').trim();
  const cleanParent = normalizePath(payload.parentPath || '');
  const type = payload.type === 'folder' ? 'folder' : 'file';
  const content = type === 'file' ? (payload.content ?? getStarterContentForFile(cleanName)) : '';

  try {
    const res = await fetchWithTimeout(`${API_URL}/workspaces/${encodeURIComponent(projectId)}/files`, {
      method: 'POST',
      headers: getAuthHeaders(token, user),
      body: JSON.stringify({ name: cleanName, parentPath: cleanParent, type, content })
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      if (res.status >= 400 && res.status < 500) {
        throw new Error(errData.message || 'Could not create item');
      }
      throw new Error('server_unavailable');
    }
    const data = await res.json();
    writeLocalWorkspace(projectId, data.files);
    return { node: data.node, files: sortNodes(data.files), source: 'server' };
  } catch (err) {
    if (err.message && !err.message.includes('server_unavailable') && err.name !== 'AbortError' && !err.message.includes('fetch')) {
      throw err;
    }
    const current = readLocalWorkspace(projectId);
    const fullPath = cleanParent ? `${cleanParent}/${cleanName}` : cleanName;
    if (current.some((n) => n.path === fullPath)) {
      throw new Error(`"${cleanName}" already exists in this location`);
    }
    const now = new Date().toISOString();
    const newNode = {
      id: `${projectId}:${fullPath}`,
      projectId,
      name: cleanName,
      path: fullPath,
      parentPath: cleanParent,
      type,
      language: type === 'file' ? detectLanguageFromName(cleanName) : 'plaintext',
      content,
      updatedBy: user?.name || 'Local User',
      createdAt: now,
      updatedAt: now
    };
    const next = sortNodes([...current, newNode]);
    writeLocalWorkspace(projectId, next);
    return { node: newNode, files: next, source: 'local' };
  }
};

export const saveWorkspaceFileApi = async (projectId, { path, content }, token, user) => {
  const cleanPath = normalizePath(path);
  try {
    const res = await fetchWithTimeout(`${API_URL}/workspaces/${encodeURIComponent(projectId)}/files/content`, {
      method: 'PUT',
      headers: getAuthHeaders(token, user),
      body: JSON.stringify({ path: cleanPath, content, updatedBy: user?.name || 'Developer' })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    // Mirror saved content locally as well
    const current = readLocalWorkspace(projectId);
    const next = current.map((n) => (n.path === cleanPath ? { ...n, ...data.node } : n));
    writeLocalWorkspace(projectId, next);
    return { node: data.node, source: 'server' };
  } catch {
    const now = new Date().toISOString();
    const current = readLocalWorkspace(projectId);
    let updatedNode = null;
    const next = current.map((n) => {
      if (n.path === cleanPath) {
        updatedNode = { ...n, content, updatedBy: user?.name || 'Local User', updatedAt: now };
        return updatedNode;
      }
      return n;
    });
    writeLocalWorkspace(projectId, next);
    return { node: updatedNode || { path: cleanPath, content, updatedAt: now }, source: 'local' };
  }
};

export const renameWorkspaceNodeApi = async (projectId, { oldPath, newName }, token, user) => {
  const cleanOld = normalizePath(oldPath);
  const cleanNewName = String(newName || '').trim();

  try {
    const res = await fetchWithTimeout(`${API_URL}/workspaces/${encodeURIComponent(projectId)}/files/rename`, {
      method: 'PUT',
      headers: getAuthHeaders(token, user),
      body: JSON.stringify({ oldPath: cleanOld, newName: cleanNewName, updatedBy: user?.name || 'Developer' })
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      if (res.status >= 400 && res.status < 500) {
        throw new Error(errData.message || 'Could not rename item');
      }
      throw new Error('server_unavailable');
    }
    const data = await res.json();
    writeLocalWorkspace(projectId, data.nodes);
    return { oldPath: data.oldPath, newPath: data.newPath, files: sortNodes(data.nodes), source: 'server' };
  } catch (err) {
    if (err.message && !err.message.includes('server_unavailable') && err.name !== 'AbortError' && !err.message.includes('fetch')) {
      throw err;
    }
    const current = readLocalWorkspace(projectId);
    const parent = getParentPath(cleanOld);
    const newPath = parent ? `${parent}/${cleanNewName}` : cleanNewName;
    if (newPath !== cleanOld && current.some((n) => n.path === newPath)) {
      throw new Error(`"${cleanNewName}" already exists in this location`);
    }
    const target = current.find((n) => n.path === cleanOld);
    if (!target) throw new Error('Item not found');

    const now = new Date().toISOString();
    const prefix = `${cleanOld}/`;
    const next = sortNodes(
      current.map((node) => {
        if (node.path === cleanOld) {
          return {
            ...node,
            name: cleanNewName,
            path: newPath,
            language: node.type === 'file' ? detectLanguageFromName(cleanNewName) : 'plaintext',
            updatedAt: now
          };
        }
        if (target.type === 'folder' && node.path.startsWith(prefix)) {
          const updatedChildPath = `${newPath}/${node.path.slice(prefix.length)}`;
          return {
            ...node,
            path: updatedChildPath,
            parentPath: getParentPath(updatedChildPath),
            updatedAt: now
          };
        }
        return node;
      })
    );
    writeLocalWorkspace(projectId, next);
    return { oldPath: cleanOld, newPath, files: next, source: 'local' };
  }
};

export const deleteWorkspaceNodeApi = async (projectId, targetPath, token, user) => {
  const cleanPath = normalizePath(targetPath);

  try {
    const res = await fetchWithTimeout(
      `${API_URL}/workspaces/${encodeURIComponent(projectId)}/files?path=${encodeURIComponent(cleanPath)}`,
      {
        method: 'DELETE',
        headers: getAuthHeaders(token, user)
      }
    );
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      if (res.status >= 400 && res.status < 500) {
        throw new Error(errData.message || 'Could not delete item');
      }
      throw new Error('server_unavailable');
    }
    const data = await res.json();
    writeLocalWorkspace(projectId, data.nodes);
    return { deletedPath: data.deletedPath, files: sortNodes(data.nodes), source: 'server' };
  } catch (err) {
    if (err.message && !err.message.includes('server_unavailable') && err.name !== 'AbortError' && !err.message.includes('fetch')) {
      throw err;
    }
    const current = readLocalWorkspace(projectId);
    const prefix = `${cleanPath}/`;
    const next = current.filter((n) => n.path !== cleanPath && !n.path.startsWith(prefix));
    writeLocalWorkspace(projectId, next);
    return { deletedPath: cleanPath, files: sortNodes(next), source: 'local' };
  }
};
