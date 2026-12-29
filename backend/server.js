import express from 'express';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import passport from 'passport';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import connectDB from './config/db.js';
import configurePassport from './config/passport.js';
import authRoutes from './routes/authRoutes.js';
import developerRoutes from './routes/developerRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import workspaceRoutes from './routes/workspaceRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import roomRoutes from './routes/roomRoutes.js';
import githubRoutes from './routes/githubRoutes.js';
import { initEditorSocket } from './socket/editorSocket.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 5000;

const io = new SocketIOServer(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE']
  }
});

initEditorSocket(io);
app.set('io', io);

// Connect database
connectDB();

// Middlewares
app.use(cors());
app.use(
  express.json({
    limit: '5mb',
    verify: (req, res, buf) => {
      if (req.originalUrl?.startsWith('/api/github/webhooks')) {
        req.rawBody = buf;
      }
    }
  })
);
app.use(passport.initialize());

// Setup Passport Strategy
configurePassport(passport);

// API Endpoints
app.use('/api/auth', authRoutes);
app.use('/api/developers', developerRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/workspaces', workspaceRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/chats', chatRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/github', githubRoutes);

// Frontend static assets & SPA routing fallback (when built)
const frontendDistPath = path.resolve(__dirname, '../frontend/dist');
if (fs.existsSync(frontendDistPath)) {
  app.use(express.static(frontendDistPath));

  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      return next();
    }
    res.sendFile(path.join(frontendDistPath, 'index.html'));
  });
} else {
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      return next();
    }
    res.json({
      message: 'DevSync API is running',
      status: 'online',
      note: 'If you are looking for the DevSync web app, please access it via the frontend deployment URL.'
    });
  });
}

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: err.message || 'Server Error' });
});

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
