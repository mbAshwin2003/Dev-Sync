import {
  listAccessibleRooms,
  createRoom,
  verifyRoomAccess,
  regenerateInviteToken,
  updateRoomVisibility,
  deleteRoom
} from '../services/roomStore.js';

const getUserFromReq = (req) => ({
  id: req.user?._id ? String(req.user._id) : String(req.headers['x-user-id'] || ''),
  name: req.user?.name || String(req.headers['x-user-name'] || 'Developer'),
  email: req.user?.email || String(req.headers['x-user-email'] || ''),
  avatar: req.user?.avatar || ''
});

export const getRooms = async (req, res) => {
  try {
    const user = getUserFromReq(req);
    const rooms = await listAccessibleRooms({ userId: user.id, email: user.email });
    return res.status(200).json({ rooms });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const createCodingRoom = async (req, res) => {
  try {
    const user = getUserFromReq(req);
    const { title, description, visibility } = req.body;
    const room = await createRoom({ title, description, visibility, owner: user });
    return res.status(201).json({ room });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ message: error.message });
  }
};

export const getRoomDetails = async (req, res) => {
  try {
    const { roomId } = req.params;
    const inviteToken = String(req.query.invite || req.headers['x-invite-token'] || '');
    const user = getUserFromReq(req);
    const result = await verifyRoomAccess({ roomId, inviteToken, user });

    if (!result.allowed) {
      return res.status(403).json({
        allowed: false,
        room: result.room,
        message: 'This is a private coding room. Use a valid invitation link to join.'
      });
    }

    return res.status(200).json(result);
  } catch (error) {
    return res.status(error.statusCode || 500).json({ message: error.message });
  }
};

export const regenRoomInvite = async (req, res) => {
  try {
    const { roomId } = req.params;
    const user = getUserFromReq(req);
    const room = await regenerateInviteToken({ roomId, userId: user.id, email: user.email });
    return res.status(200).json({ room });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ message: error.message });
  }
};

export const changeRoomVisibility = async (req, res) => {
  try {
    const { roomId } = req.params;
    const { visibility } = req.body;
    const user = getUserFromReq(req);
    const room = await updateRoomVisibility({ roomId, visibility, userId: user.id, email: user.email });
    return res.status(200).json({ room });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ message: error.message });
  }
};

export const removeRoom = async (req, res) => {
  try {
    const { roomId } = req.params;
    const user = getUserFromReq(req);
    const result = await deleteRoom({ roomId, userId: user.id, email: user.email });
    return res.status(200).json(result);
  } catch (error) {
    return res.status(error.statusCode || 500).json({ message: error.message });
  }
};
