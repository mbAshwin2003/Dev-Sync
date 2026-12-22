import mongoose from 'mongoose';
import WorkspaceFile from '../models/WorkspaceFile.js';

const EXTENSION_LANGUAGE_MAP = {
  js: 'javascript',
  jsx: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  ts: 'typescript',
  tsx: 'typescript',
  py: 'python',
  java: 'java',
  cpp: 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  c: 'cpp',
  h: 'cpp',
  hpp: 'cpp',
  html: 'html',
  htm: 'html',
  css: 'css',
  json: 'json'
};

export const detectLanguage = (filename = '') => {
  const ext = filename.includes('.') ? filename.split('.').pop().toLowerCase() : '';
  return EXTENSION_LANGUAGE_MAP[ext] || 'plaintext';
};

export const normalizePath = (inputPath = '') => {
  return String(inputPath)
    .replace(/\\/g, '/')
    .replace(/\/+/g, '/')
    .replace(/^\/+|\/+$/g, '')
    .trim();
};

export const getParentPath = (nodePath = '') => {
  const normalized = normalizePath(nodePath);
  const idx = normalized.lastIndexOf('/');
  return idx === -1 ? '' : normalized.slice(0, idx);
};

export const getBaseName = (nodePath = '') => {
  const normalized = normalizePath(nodePath);
  const idx = normalized.lastIndexOf('/');
  return idx === -1 ? normalized : normalized.slice(idx + 1);
};

const isInvalidName = (name = '') => {
  if (!name || name === '.' || name === '..') return true;
  return /[\\/:*?"<>|]/.test(name);
};

const createStarterNodes = (projectId) => {
  const now = new Date().toISOString();
  const rawNodes = [
    { name: 'src', path: 'src', type: 'folder', parentPath: '' },
    { name: 'examples', path: 'examples', type: 'folder', parentPath: '' },
    {
      name: 'index.html',
      path: 'index.html',
      type: 'file',
      parentPath: '',
      language: 'html',
      content: `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>DevSync Workspace</title>
    <link rel="stylesheet" href="styles.css" />
  </head>
  <body>
    <main class="card">
      <h1>Welcome to DevSync Studio</h1>
      <p>Edit this file collaboratively in real time.</p>
      <button id="greet-btn">Run Demo</button>
    </main>
    <script src="src/app.js"></script>
  </body>
</html>
`
    },
    {
      name: 'styles.css',
      path: 'styles.css',
      type: 'file',
      parentPath: '',
      language: 'css',
      content: `:root {
  --surface: #141926;
  --accent: #7c3aed;
  --accent-2: #06b6d4;
  --text: #f8fafc;
}

body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at top, #1e293b, var(--surface));
  color: var(--text);
  font-family: system-ui, sans-serif;
}

.card {
  padding: 2rem;
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(15, 23, 42, 0.72);
  backdrop-filter: blur(12px);
}
`
    },
    {
      name: 'package.json',
      path: 'package.json',
      type: 'file',
      parentPath: '',
      language: 'json',
      content: `{
  "name": "devsync-workspace",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "vite",
    "build": "vite build"
  },
  "keywords": ["devsync", "collaboration", "monaco"]
}
`
    },
    {
      name: 'app.js',
      path: 'src/app.js',
      type: 'file',
      parentPath: 'src',
      language: 'javascript',
      content: `// DevSync Collaborative JavaScript Entry
const collaborators = ['Alex', 'Sarah', 'Marcus'];

function broadcastStatus(team) {
  return team.map((member, index) => ({
    id: index + 1,
    name: member,
    status: 'online'
  }));
}

const activeTeam = broadcastStatus(collaborators);
console.log('Active collaborators:', activeTeam);
`
    },
    {
      name: 'types.ts',
      path: 'src/types.ts',
      type: 'file',
      parentPath: 'src',
      language: 'typescript',
      content: `// Shared TypeScript interfaces for your DevSync project
export interface Collaborator {
  id: string;
  name: string;
  role: 'owner' | 'editor' | 'viewer';
  activeFile?: string;
}

export function formatCollaboratorBadge(user: Collaborator): string {
  const fileInfo = user.activeFile ? \` editing \${user.activeFile}\` : ' idle';
  return \`\${user.name} (\${user.role}) —\${fileInfo}\`;
}
`
    },
    {
      name: 'two_sum.py',
      path: 'examples/two_sum.py',
      type: 'file',
      parentPath: 'examples',
      language: 'python',
      content: `# Python starter snippet
def two_sum(nums, target):
    seen = {}
    for index, value in enumerate(nums):
        complement = target - value
        if complement in seen:
            return [seen[complement], index]
        seen[value] = index
    return []


if __name__ == "__main__":
    print(two_sum([2, 7, 11, 15], 9))
`
    },
    {
      name: 'Main.java',
      path: 'examples/Main.java',
      type: 'file',
      parentPath: 'examples',
      language: 'java',
      content: `// Java starter snippet
import java.util.List;

public class Main {
    public static void main(String[] args) {
        List<String> languages = List.of("JavaScript", "TypeScript", "Python", "Java", "C++");
        for (String lang : languages) {
            System.out.println("DevSync supports: " + lang);
        }
    }
}
`
    },
    {
      name: 'fibonacci.cpp',
      path: 'examples/fibonacci.cpp',
      type: 'file',
      parentPath: 'examples',
      language: 'cpp',
      content: `// C++ starter snippet
#include <iostream>
#include <vector>

int main() {
    std::vector<int> fib = {0, 1};
    for (int i = 2; i < 10; ++i) {
        fib.push_back(fib[i - 1] + fib[i - 2]);
    }

    for (int n : fib) {
        std::cout << n << " ";
    }
    std::cout << std::endl;
    return 0;
}
`
    }
  ];

  return rawNodes.map((node) => ({
    projectId,
    content: '',
    language: node.type === 'folder' ? 'plaintext' : (node.language || detectLanguage(node.name)),
    updatedBy: 'DevSync Template',
    updatedAt: now,
    createdAt: now,
    ...node
  }));
};

// In-memory fallback store used when MongoDB is not connected
const memoryStore = new Map();

const isDbConnected = () => mongoose.connection.readyState === 1;

const sortNodes = (nodes) => {
  return [...nodes].sort((a, b) => {
    if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
    return a.path.localeCompare(b.path);
  });
};

const serializeNode = (node) => {
  if (!node) return null;
  const plain = typeof node.toObject === 'function' ? node.toObject() : node;
  return {
    id: plain._id ? String(plain._id) : `${plain.projectId}:${plain.path}`,
    projectId: plain.projectId,
    name: plain.name,
    path: plain.path,
    parentPath: plain.parentPath || '',
    type: plain.type,
    language: plain.language || (plain.type === 'file' ? detectLanguage(plain.name) : 'plaintext'),
    content: plain.content || '',
    updatedBy: plain.updatedBy || 'DevSync',
    updatedAt: plain.updatedAt || new Date().toISOString(),
    createdAt: plain.createdAt || new Date().toISOString()
  };
};

const getMemoryWorkspace = (projectId) => {
  if (!memoryStore.has(projectId)) {
    const map = new Map();
    for (const node of createStarterNodes(projectId)) {
      map.set(node.path, node);
    }
    memoryStore.set(projectId, map);
  }
  return memoryStore.get(projectId);
};

export const listWorkspaceNodes = async (projectId) => {
  const pid = String(projectId || 'sandbox');

  if (isDbConnected()) {
    const existing = await WorkspaceFile.find({ projectId: pid }).lean();
    if (existing.length === 0) {
      const starter = createStarterNodes(pid);
      await WorkspaceFile.insertMany(starter, { ordered: false }).catch(() => {});
      const seeded = await WorkspaceFile.find({ projectId: pid }).lean();
      return sortNodes(seeded.map(serializeNode));
    }
    return sortNodes(existing.map(serializeNode));
  }

  const ws = getMemoryWorkspace(pid);
  return sortNodes(Array.from(ws.values()).map(serializeNode));
};

export const createWorkspaceNode = async (projectId, { name, parentPath = '', type = 'file', content = '', updatedBy = 'Developer' }) => {
  const pid = String(projectId || 'sandbox');
  const cleanName = String(name || '').trim();
  const cleanParent = normalizePath(parentPath);

  if (isInvalidName(cleanName)) {
    const error = new Error('Invalid file or folder name');
    error.statusCode = 400;
    throw error;
  }

  if (type !== 'file' && type !== 'folder') {
    const error = new Error('Node type must be "file" or "folder"');
    error.statusCode = 400;
    throw error;
  }

  const fullPath = cleanParent ? `${cleanParent}/${cleanName}` : cleanName;
  const language = type === 'file' ? detectLanguage(cleanName) : 'plaintext';
  const now = new Date().toISOString();

  if (isDbConnected()) {
    const exists = await WorkspaceFile.findOne({ projectId: pid, path: fullPath });
    if (exists) {
      const error = new Error(`"${cleanName}" already exists in this location`);
      error.statusCode = 409;
      throw error;
    }

    const doc = await WorkspaceFile.create({
      projectId: pid,
      name: cleanName,
      path: fullPath,
      parentPath: cleanParent,
      type,
      language,
      content: type === 'file' ? content : '',
      updatedBy
    });
    return serializeNode(doc);
  }

  const ws = getMemoryWorkspace(pid);
  if (ws.has(fullPath)) {
    const error = new Error(`"${cleanName}" already exists in this location`);
    error.statusCode = 409;
    throw error;
  }

  const node = {
    projectId: pid,
    name: cleanName,
    path: fullPath,
    parentPath: cleanParent,
    type,
    language,
    content: type === 'file' ? content : '',
    updatedBy,
    createdAt: now,
    updatedAt: now
  };
  ws.set(fullPath, node);
  return serializeNode(node);
};

export const updateWorkspaceFileContent = async (projectId, { path: nodePath, content = '', updatedBy = 'Developer' }) => {
  const pid = String(projectId || 'sandbox');
  const cleanPath = normalizePath(nodePath);
  const now = new Date();

  if (!cleanPath) {
    const error = new Error('File path is required');
    error.statusCode = 400;
    throw error;
  }

  if (isDbConnected()) {
    const doc = await WorkspaceFile.findOneAndUpdate(
      { projectId: pid, path: cleanPath, type: 'file' },
      { $set: { content, updatedBy, updatedAt: now } },
      { new: true }
    );
    if (!doc) {
      const error = new Error('File not found');
      error.statusCode = 404;
      throw error;
    }
    return serializeNode(doc);
  }

  const ws = getMemoryWorkspace(pid);
  const existing = ws.get(cleanPath);
  if (!existing || existing.type !== 'file') {
    const error = new Error('File not found');
    error.statusCode = 404;
    throw error;
  }

  const updated = {
    ...existing,
    content,
    updatedBy,
    updatedAt: now.toISOString()
  };
  ws.set(cleanPath, updated);
  return serializeNode(updated);
};

export const renameWorkspaceNode = async (projectId, { oldPath, newName, updatedBy = 'Developer' }) => {
  const pid = String(projectId || 'sandbox');
  const cleanOldPath = normalizePath(oldPath);
  const cleanNewName = String(newName || '').trim();

  if (!cleanOldPath || isInvalidName(cleanNewName)) {
    const error = new Error('Valid path and new name are required');
    error.statusCode = 400;
    throw error;
  }

  const parent = getParentPath(cleanOldPath);
  const newPath = parent ? `${parent}/${cleanNewName}` : cleanNewName;
  const now = new Date();

  if (newPath === cleanOldPath) {
    const nodes = await listWorkspaceNodes(pid);
    return { oldPath: cleanOldPath, newPath, nodes };
  }

  if (isDbConnected()) {
    const target = await WorkspaceFile.findOne({ projectId: pid, path: cleanOldPath });
    if (!target) {
      const error = new Error('File or folder not found');
      error.statusCode = 404;
      throw error;
    }

    const collision = await WorkspaceFile.findOne({ projectId: pid, path: newPath });
    if (collision) {
      const error = new Error(`"${cleanNewName}" already exists in this location`);
      error.statusCode = 409;
      throw error;
    }

    if (target.type === 'folder') {
      const prefix = `${cleanOldPath}/`;
      const descendants = await WorkspaceFile.find({
        projectId: pid,
        path: { $regex: `^${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}` }
      });

      const ops = [
        {
          updateOne: {
            filter: { _id: target._id },
            update: { $set: { name: cleanNewName, path: newPath, updatedBy, updatedAt: now } }
          }
        },
        ...descendants.map((child) => {
          const updatedChildPath = `${newPath}/${child.path.slice(prefix.length)}`;
          return {
            updateOne: {
              filter: { _id: child._id },
              update: {
                $set: {
                  path: updatedChildPath,
                  parentPath: getParentPath(updatedChildPath),
                  updatedAt: now
                }
              }
            }
          };
        })
      ];

      await WorkspaceFile.bulkWrite(ops);
    } else {
      target.name = cleanNewName;
      target.path = newPath;
      target.language = detectLanguage(cleanNewName);
      target.updatedBy = updatedBy;
      target.updatedAt = now;
      await target.save();
    }

    const nodes = await listWorkspaceNodes(pid);
    return { oldPath: cleanOldPath, newPath, nodes };
  }

  const ws = getMemoryWorkspace(pid);
  const target = ws.get(cleanOldPath);
  if (!target) {
    const error = new Error('File or folder not found');
    error.statusCode = 404;
    throw error;
  }
  if (ws.has(newPath)) {
    const error = new Error(`"${cleanNewName}" already exists in this location`);
    error.statusCode = 409;
    throw error;
  }

  ws.delete(cleanOldPath);
  ws.set(newPath, {
    ...target,
    name: cleanNewName,
    path: newPath,
    language: target.type === 'file' ? detectLanguage(cleanNewName) : 'plaintext',
    updatedBy,
    updatedAt: now.toISOString()
  });

  if (target.type === 'folder') {
    const prefix = `${cleanOldPath}/`;
    const entries = Array.from(ws.entries()).filter(([k]) => k.startsWith(prefix));
    for (const [key, child] of entries) {
      ws.delete(key);
      const updatedChildPath = `${newPath}/${key.slice(prefix.length)}`;
      ws.set(updatedChildPath, {
        ...child,
        path: updatedChildPath,
        parentPath: getParentPath(updatedChildPath),
        updatedAt: now.toISOString()
      });
    }
  }

  const nodes = await listWorkspaceNodes(pid);
  return { oldPath: cleanOldPath, newPath, nodes };
};

export const deleteWorkspaceNode = async (projectId, rawPath) => {
  const pid = String(projectId || 'sandbox');
  const cleanPath = normalizePath(rawPath);

  if (!cleanPath) {
    const error = new Error('Path is required');
    error.statusCode = 400;
    throw error;
  }

  if (isDbConnected()) {
    const target = await WorkspaceFile.findOne({ projectId: pid, path: cleanPath });
    if (!target) {
      const error = new Error('File or folder not found');
      error.statusCode = 404;
      throw error;
    }

    if (target.type === 'folder') {
      const prefix = `${cleanPath}/`;
      await WorkspaceFile.deleteMany({
        projectId: pid,
        $or: [
          { path: cleanPath },
          { path: { $regex: `^${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}` } }
        ]
      });
    } else {
      await WorkspaceFile.deleteOne({ _id: target._id });
    }

    const nodes = await listWorkspaceNodes(pid);
    return { deletedPath: cleanPath, nodes };
  }

  const ws = getMemoryWorkspace(pid);
  const target = ws.get(cleanPath);
  if (!target) {
    const error = new Error('File or folder not found');
    error.statusCode = 404;
    throw error;
  }

  ws.delete(cleanPath);
  if (target.type === 'folder') {
    const prefix = `${cleanPath}/`;
    for (const key of Array.from(ws.keys())) {
      if (key.startsWith(prefix)) {
        ws.delete(key);
      }
    }
  }

  const nodes = await listWorkspaceNodes(pid);
  return { deletedPath: cleanPath, nodes };
};

export const cacheFileContentInMemory = (projectId, nodePath, content, updatedBy = 'Collaborator') => {
  if (isDbConnected()) return;
  const pid = String(projectId || 'sandbox');
  const cleanPath = normalizePath(nodePath);
  const ws = getMemoryWorkspace(pid);
  const existing = ws.get(cleanPath);
  if (existing && existing.type === 'file') {
    ws.set(cleanPath, {
      ...existing,
      content,
      updatedBy,
      updatedAt: new Date().toISOString()
    });
  }
};
