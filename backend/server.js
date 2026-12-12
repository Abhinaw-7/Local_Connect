const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');
const connectDB = require('./config/db');
const User = require('./models/User');
const Message = require('./models/Message');
const { startBannedUserCleanupScheduler } = require('./utils/bannedCleanup');

// Load env vars
dotenv.config();

// Connect to database
connectDB();
startBannedUserCleanupScheduler();

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);

// for uptime robot on health
app.get("/health", (req, res) => {
  res.status(200).json({
    status: "OK",
    message: "Local Connect backend is running",
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

// Initialize Socket.io
const io = new Server(server, {
  cors: {
    origin: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    credentials: true,
  },
});

app.set('io', io); // Make io accessible in routes/controllers

// Middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors());
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(morgan('dev'));
app.use(
  '/uploads',
  express.static(path.join(__dirname, 'uploads'), {
    setHeaders: (res) => {
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Accept-Ranges', 'bytes');
    },
  })
);

// Basic Route
app.get('/', (req, res) => {
  res.send('LocalConnect API is running...');
});

// Define Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/posts', require('./routes/postRoutes'));
app.use('/api/marketplace', require('./routes/marketplaceRoutes'));
app.use('/api/messages', require('./routes/messageRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/upload', require('./routes/uploadRoutes'));

const { notFound, errorHandler } = require('./middlewares/errorMiddleware');

// Error Handling Middlewares
app.use(notFound);
app.use(errorHandler);

// Track connected users (userId -> Set of socketIds)
const onlineUsers = new Map();
app.set('onlineUsers', onlineUsers);

// Socket.io connection & WebRTC call signaling
io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);

  socket.on('register', async (userId) => {
    if (!userId) return;
    const id = userId.toString();

    try {
      const regUser = await User.findById(id).select('status');
      if (!regUser || regUser.status === 'banned') {
        socket.emit('account_banned', {
          message: 'Your account has been banned from LocalConnect.',
        });
        socket.disconnect(true);
        return;
      }
    } catch {
      // continue if lookup fails transiently
    }

    socket.userId = id;
    socket.join(id);

    if (!onlineUsers.has(id)) {
      onlineUsers.set(id, new Set());
    }
    onlineUsers.get(id).add(socket.id);
    io.emit('online_users', Array.from(onlineUsers.keys()));

    // Mark undelivered messages to this user as delivered and notify senders
    try {
      const undelivered = await Message.find({
        receiver: id,
        delivered: false,
      }).distinct('sender');

      if (undelivered.length > 0) {
        await Message.updateMany(
          { receiver: id, delivered: false },
          { $set: { delivered: true } }
        );
        undelivered.forEach((senderId) => {
          io.to(senderId.toString()).emit('messages_delivered', { to: id });
        });
      }
    } catch (err) {
      console.error('Error marking messages delivered on register:', err);
    }
  });

  socket.on('call_user', async ({ to, offer, callType, caller }) => {
    if (!to) return;
    const targetId = to.toString();

    try {
      const targetUser = await User.findById(targetId).select('blockedUsers');
      const isBlocked = targetUser?.blockedUsers?.some(
        (id) => id.toString() === socket.userId
      );
      if (isBlocked) {
        socket.emit('call_offline', { to: targetId });
        return;
      }
    } catch {
      // ignore lookup error and continue signaling
    }

    if (!onlineUsers.has(targetId) || onlineUsers.get(targetId).size === 0) {
      socket.emit('call_offline', { to: targetId });
      return;
    }
    io.to(targetId).emit('incoming_call', {
      from: socket.userId,
      caller,
      offer,
      callType,
    });
    socket.emit('call_ringing', { to: targetId });
  });

  socket.on('typing', ({ to }) => {
    if (!to || !socket.userId) return;
    io.to(to.toString()).emit('user_typing', { from: socket.userId });
  });

  socket.on('stop_typing', ({ to }) => {
    if (!to || !socket.userId) return;
    io.to(to.toString()).emit('user_stop_typing', { from: socket.userId });
  });

  socket.on('answer_call', ({ to, answer }) => {
    if (!to) return;
    io.to(to.toString()).emit('call_answered', {
      from: socket.userId,
      answer,
    });
  });

  socket.on('ice_candidate', ({ to, candidate }) => {
    if (!to || !candidate) return;
    io.to(to.toString()).emit('ice_candidate', {
      from: socket.userId,
      candidate,
    });
  });

  socket.on('reject_call', ({ to, reason }) => {
    if (!to) return;
    io.to(to.toString()).emit('call_rejected', {
      from: socket.userId,
      reason: reason || 'declined',
    });
  });

  socket.on('end_call', ({ to }) => {
    if (!to) return;
    io.to(to.toString()).emit('call_ended', {
      from: socket.userId,
    });
  });

  socket.on('disconnect', async () => {
    console.log(`User disconnected: ${socket.id}`);
    if (socket.userId && onlineUsers.has(socket.userId)) {
      const sockets = onlineUsers.get(socket.userId);
      sockets.delete(socket.id);
      if (sockets.size === 0) {
        onlineUsers.delete(socket.userId);
        const lastSeen = new Date();
        try {
          await User.findByIdAndUpdate(socket.userId, { lastSeen });
        } catch (err) {
          console.error('Error updating lastSeen:', err);
        }
        io.emit('user_last_seen', {
          userId: socket.userId,
          lastSeen: lastSeen.toISOString(),
        });
      }
      io.emit('online_users', Array.from(onlineUsers.keys()));
    }
  });
});

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
});
