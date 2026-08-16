require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { Server } = require('socket.io');

const db = require('./db');
const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const establishmentRoutes = require('./routes/establishment');
const teacherRoutes = require('./routes/teacher');
const studentRoutes = require('./routes/student');
const publicRoutes = require('./routes/public');
const reviewRoutes = require('./routes/reviews');
const liveRoutes = require('./routes/live');
const { attachLiveSocket } = require('./liveSocket');
const { UPLOADS_DIR } = require('./utils');

// Auto-seed demo data on first boot (fresh/empty database only) — makes the
// deployed instance immediately usable without a manual seed step.
const userCount = db.prepare('SELECT COUNT(*) c FROM users').get().c;
if (userCount === 0) {
  console.log('Base de données vide : lancement du seed de démonstration…');
  require('./seed').runSeed();
}

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(UPLOADS_DIR));

app.get('/api/health', (req, res) => res.json({ ok: true, service: 'hboss-api' }));

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/establishment', establishmentRoutes);
app.use('/api/teacher', teacherRoutes);
app.use('/api/student', studentRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/live', liveRoutes);

attachLiveSocket(io);

// Serve the built React app (client/dist) in production, with an SPA
// fallback so client-side routes (e.g. /admin, /live/:code) work on refresh.
const clientDist = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api|\/uploads|\/socket\.io).*/, (req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Erreur serveur' });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`H-BOSS API + Live socket en écoute sur le port ${PORT}`);
});
