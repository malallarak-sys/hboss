const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('./middleware/auth');

// In-memory presence per room (fine for a demo; a production version would use Redis)
const rooms = new Map(); // roomCode -> Set of {socketId, userId, name, role}

function attachLiveSocket(io) {
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Auth requise'));
      const payload = jwt.verify(token, JWT_SECRET);
      socket.user = payload;
      next();
    } catch (err) {
      next(new Error('Token invalide'));
    }
  });

  io.on('connection', (socket) => {
    let currentRoom = null;

    socket.on('live:join', ({ roomCode }) => {
      currentRoom = roomCode;
      socket.join(roomCode);
      if (!rooms.has(roomCode)) rooms.set(roomCode, new Map());
      const roomPeers = rooms.get(roomCode);

      // Tell the newcomer about existing peers so it can initiate WebRTC offers
      const existingPeers = Array.from(roomPeers.values());
      socket.emit('live:peers', existingPeers);

      const me = { socketId: socket.id, userId: socket.user.id, name: socket.user.name, role: socket.user.role };
      roomPeers.set(socket.id, me);

      socket.to(roomCode).emit('live:peer-joined', me);
    });

    socket.on('live:signal', ({ to, data }) => {
      io.to(to).emit('live:signal', { from: socket.id, data, user: { id: socket.user.id, name: socket.user.name, role: socket.user.role } });
    });

    socket.on('live:chat', ({ roomCode, message }) => {
      if (!roomCode || !message) return;
      io.to(roomCode).emit('live:chat', {
        author: socket.user.name,
        role: socket.user.role,
        message: String(message).slice(0, 2000),
        at: new Date().toISOString(),
      });
    });

    socket.on('live:hand', ({ roomCode, raised }) => {
      io.to(roomCode).emit('live:hand', { userId: socket.user.id, name: socket.user.name, raised: !!raised });
    });

    socket.on('disconnect', () => {
      if (currentRoom && rooms.has(currentRoom)) {
        rooms.get(currentRoom).delete(socket.id);
        socket.to(currentRoom).emit('live:peer-left', { socketId: socket.id });
        if (rooms.get(currentRoom).size === 0) rooms.delete(currentRoom);
      }
    });
  });
}

module.exports = { attachLiveSocket };
