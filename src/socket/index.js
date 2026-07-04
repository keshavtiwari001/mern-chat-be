import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Message from '../models/Message.js';

const onlineUsers = new Map(); // userId -> socketId

export function registerSocket(io) {
  // Verify JWT on handshake — never trust a client-supplied userId directly.
  io.use((socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers.cookie
          ?.split('; ')
          .find((c) => c.startsWith('token='))
          ?.split('=')[1];

      if (!token) return next(new Error('Unauthorized'));
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = decoded.id;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.userId;

    socket.on('join-user', async () => {
      onlineUsers.set(userId, socket.id);
      socket.join(userId);
      await User.findByIdAndUpdate(userId, { isOnline: true });
      io.emit('online-users', [...onlineUsers.keys()]);
    });

    socket.on('typing', ({ to, userId: uid, username }) => {
      io.to(to).emit('user-typing', { userId: uid, username });
    });

    socket.on('stop-typing', ({ to, userId: uid }) => {
      io.to(to).emit('user-stop-typing', { userId: uid });
    });

    socket.on('send-message', async (payload) => {
      if (payload.sender !== userId) return; // guard against spoofed sender
      const saved = await Message.create(payload);
      const out = {
        _id: saved.id,
        sender: saved.sender.toString(),
        receiver: saved.receiver.toString(),
        text: saved.text,
        imageUrl: saved.imageUrl,
        createdAt: saved.createdAt.toISOString(),
      };
      io.to(payload.receiver).to(payload.sender).emit('receive-message', out);
    });

    socket.on('disconnect', async () => {
      if (onlineUsers.get(userId) !== socket.id) return;
      onlineUsers.delete(userId);
      await User.findByIdAndUpdate(userId, { isOnline: false, lastSeen: new Date() });
      io.emit('online-users', [...onlineUsers.keys()]);
    });
  });
}
