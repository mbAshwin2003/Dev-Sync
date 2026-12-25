import * as Y from 'yjs';
import { cacheFileContentInMemory } from './workspaceStore.js';

// Map<roomId, { doc: Y.Doc, initializedFiles: Set<string>, lastActive: number, persistTimers: Map<string, Timeout> }>
const roomDocs = new Map();

export const getRoomDocEntry = (roomId) => {
  const rid = String(roomId || 'sandbox');
  if (!roomDocs.has(rid)) {
    const doc = new Y.Doc();
    roomDocs.set(rid, {
      doc,
      initializedFiles: new Set(),
      lastActive: Date.now(),
      persistTimers: new Map()
    });
  }
  const entry = roomDocs.get(rid);
  entry.lastActive = Date.now();
  return entry;
};

export const getStateVector = (roomId) => {
  const { doc } = getRoomDocEntry(roomId);
  return Y.encodeStateVector(doc);
};

export const getDiffUpdate = (roomId, remoteStateVector) => {
  const { doc } = getRoomDocEntry(roomId);
  const vec = remoteStateVector instanceof Uint8Array
    ? remoteStateVector
    : new Uint8Array(remoteStateVector);
  return Y.encodeStateAsUpdate(doc, vec);
};

export const applyClientUpdate = (roomId, update) => {
  const entry = getRoomDocEntry(roomId);
  const binary = update instanceof Uint8Array ? update : new Uint8Array(update);
  Y.applyUpdate(entry.doc, binary, 'remote-client');
  entry.lastActive = Date.now();
  return binary;
};

export const seedFileTextIfEmpty = (roomId, filePath, initialContent = '') => {
  if (!filePath) return null;
  const entry = getRoomDocEntry(roomId);
  const key = `file:${filePath}`;
  const yText = entry.doc.getText(key);

  if (!entry.initializedFiles.has(filePath) && yText.length === 0 && initialContent) {
    let capturedUpdate = null;
    const onUpdate = (update) => {
      capturedUpdate = update;
    };
    entry.doc.once('update', onUpdate);
    entry.doc.transact(() => {
      yText.insert(0, initialContent);
    }, 'server-seed');
    entry.initializedFiles.add(filePath);
    cacheFileContentInMemory(roomId, filePath, initialContent, 'DevSync');
    return capturedUpdate;
  }

  entry.initializedFiles.add(filePath);
  return null;
};

export const getFileText = (roomId, filePath) => {
  const { doc } = getRoomDocEntry(roomId);
  return doc.getText(`file:${filePath}`).toString();
};

export const syncFileTextSnapshotToMemory = (roomId, filePath) => {
  const entry = getRoomDocEntry(roomId);
  if (entry.persistTimers.has(filePath)) {
    clearTimeout(entry.persistTimers.get(filePath));
  }
  const timer = setTimeout(() => {
    const content = entry.doc.getText(`file:${filePath}`).toString();
    cacheFileContentInMemory(roomId, filePath, content, 'Yjs Collaborator');
    entry.persistTimers.delete(filePath);
  }, 800);
  entry.persistTimers.set(filePath, timer);
};

export const clearRoomDoc = (roomId) => {
  const rid = String(roomId || '');
  const entry = roomDocs.get(rid);
  if (!entry) return;
  entry.persistTimers.forEach((t) => clearTimeout(t));
  entry.doc.destroy();
  roomDocs.delete(rid);
};
