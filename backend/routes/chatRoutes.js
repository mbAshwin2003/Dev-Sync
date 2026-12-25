import express from 'express';
import passport from 'passport';
import { listConversations, sendMessageRest, markChatRead } from '../controllers/chatController.js';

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

router.get('/', listConversations);
router.post('/send', sendMessageRest);
router.put('/read', markChatRead);

export default router;
