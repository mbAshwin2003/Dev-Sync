import express from 'express';
import passport from 'passport';
import {
  getNotifications,
  createJoinRequestNotification,
  respondToNotification,
  markAllNotificationsRead
} from '../controllers/notificationController.js';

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

router.get('/', getNotifications);
router.post('/request-join', createJoinRequestNotification);
router.put('/:id/respond', respondToNotification);
router.put('/read-all', markAllNotificationsRead);

export default router;
