import express from 'express';
import passport from 'passport';
import {
  getRooms,
  createCodingRoom,
  getRoomDetails,
  regenRoomInvite,
  changeRoomVisibility,
  removeRoom
} from '../controllers/roomController.js';

const router = express.Router();

const optionalAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ') || authHeader.includes('mock-')) {
    return next();
  }
  passport.authenticate('jwt', { session: false }, (err, developer) => {
    if (!err && developer) {
      req.user = developer;
    }
    next();
  })(req, res, next);
};

router.use(optionalAuth);

router.get('/', getRooms);
router.post('/', createCodingRoom);
router.get('/:roomId', getRoomDetails);
router.post('/:roomId/invite/regenerate', regenRoomInvite);
router.patch('/:roomId/visibility', changeRoomVisibility);
router.delete('/:roomId', removeRoom);

export default router;
