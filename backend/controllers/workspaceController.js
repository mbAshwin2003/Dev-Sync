import {
  listWorkspaceNodes,
  createWorkspaceNode,
  updateWorkspaceFileContent,
  renameWorkspaceNode,
  deleteWorkspaceNode
} from '../services/workspaceStore.js';

const getEditorName = (req) => {
  return req.user?.name || req.body?.updatedBy || req.headers['x-editor-name'] || 'Developer';
};

export const getWorkspaceFiles = async (req, res) => {
  try {
    const { projectId } = req.params;
    const files = await listWorkspaceNodes(projectId);
    res.status(200).json({ projectId, files });
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

export const createWorkspaceFile = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { name, parentPath, type, content } = req.body;
    const node = await createWorkspaceNode(projectId, {
      name,
      parentPath,
      type,
      content,
      updatedBy: getEditorName(req)
    });
    const files = await listWorkspaceNodes(projectId);
    res.status(201).json({ node, files });
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

export const saveWorkspaceFileContent = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { path, content } = req.body;
    const node = await updateWorkspaceFileContent(projectId, {
      path,
      content,
      updatedBy: getEditorName(req)
    });
    res.status(200).json({ node });
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

export const renameWorkspaceFile = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { oldPath, newName } = req.body;
    const result = await renameWorkspaceNode(projectId, {
      oldPath,
      newName,
      updatedBy: getEditorName(req)
    });
    res.status(200).json(result);
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

export const removeWorkspaceFile = async (req, res) => {
  try {
    const { projectId } = req.params;
    const targetPath = req.query.path || req.body?.path;
    const result = await deleteWorkspaceNode(projectId, targetPath);
    res.status(200).json(result);
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};
