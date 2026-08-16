const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');
const { id } = require('../utils');
const { authenticate, JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

function signToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role, email: user.email, name: user.name },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function sanitize(user) {
  const { password_hash, ...rest } = user;
  return rest;
}

router.post('/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email et mot de passe requis' });
  }
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase().trim());
  if (!user) return res.status(401).json({ error: 'Identifiants invalides' });
  if (user.status !== 'active') return res.status(403).json({ error: 'Compte désactivé' });
  const ok = bcrypt.compareSync(password, user.password_hash);
  if (!ok) return res.status(401).json({ error: 'Identifiants invalides' });
  const token = signToken(user);
  res.json({ token, user: sanitize(user) });
});

// Self-service registration: parent, student, independent teacher, establishment (pending approval for the last two)
router.post('/register', (req, res) => {
  const { email, password, name, role, phone } = req.body;
  const allowedRoles = ['parent', 'student', 'teacher', 'establishment'];
  if (!email || !password || !name || !allowedRoles.includes(role)) {
    return res.status(400).json({ error: 'Champs invalides' });
  }
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase().trim());
  if (existing) return res.status(409).json({ error: 'Email déjà utilisé' });

  const userId = id();
  const hash = bcrypt.hashSync(password, 10);
  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO users (id, email, password_hash, role, name, phone, status) VALUES (?,?,?,?,?,?,?)`
    ).run(userId, email.toLowerCase().trim(), hash, role, name, phone || null, 'active');

    if (role === 'parent') {
      db.prepare(`INSERT INTO parents (id, user_id) VALUES (?,?)`).run(id(), userId);
    } else if (role === 'student') {
      db.prepare(`INSERT INTO students (id, user_id) VALUES (?,?)`).run(id(), userId);
    } else if (role === 'teacher') {
      db.prepare(
        `INSERT INTO teachers (id, user_id, independent, bio, subjects) VALUES (?,?,?,?,?)`
      ).run(id(), userId, 1, '', '');
    } else if (role === 'establishment') {
      db.prepare(
        `INSERT INTO establishments (id, user_id, name, status) VALUES (?,?,?,?)`
      ).run(id(), userId, name, 'pending');
    }
  });
  tx();

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  const token = signToken(user);
  res.status(201).json({ token, user: sanitize(user) });
});

router.get('/me', authenticate, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'Utilisateur introuvable' });
  res.json({ user: sanitize(user) });
});

module.exports = router;
