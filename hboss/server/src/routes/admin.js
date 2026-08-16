const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { id } = require('../utils');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate, requireRole('admin'));

router.get('/stats', (req, res) => {
  const counts = {};
  counts.users = db.prepare('SELECT COUNT(*) c FROM users').get().c;
  counts.establishments = db.prepare('SELECT COUNT(*) c FROM establishments').get().c;
  counts.teachers = db.prepare('SELECT COUNT(*) c FROM teachers').get().c;
  counts.students = db.prepare('SELECT COUNT(*) c FROM students').get().c;
  counts.courses = db.prepare('SELECT COUNT(*) c FROM courses').get().c;
  counts.liveSessions = db.prepare('SELECT COUNT(*) c FROM live_sessions').get().c;
  counts.pendingEstablishments = db.prepare("SELECT COUNT(*) c FROM establishments WHERE status='pending'").get().c;
  res.json(counts);
});

router.get('/establishments', (req, res) => {
  const rows = db.prepare('SELECT * FROM establishments ORDER BY created_at DESC').all();
  res.json(rows);
});

router.post('/establishments', (req, res) => {
  const { name, email, password, description, city, address } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'Champs requis manquants' });
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase().trim());
  if (existing) return res.status(409).json({ error: 'Email déjà utilisé' });
  const userId = id();
  const estId = id();
  const tx = db.transaction(() => {
    db.prepare(`INSERT INTO users (id, email, password_hash, role, name, status) VALUES (?,?,?,?,?,?)`)
      .run(userId, email.toLowerCase().trim(), bcrypt.hashSync(password, 10), 'establishment', name, 'active');
    db.prepare(`INSERT INTO establishments (id, user_id, name, description, city, address, status) VALUES (?,?,?,?,?,?,?)`)
      .run(estId, userId, name, description || '', city || '', address || '', 'approved');
  });
  tx();
  res.status(201).json(db.prepare('SELECT * FROM establishments WHERE id = ?').get(estId));
});

router.patch('/establishments/:id', (req, res) => {
  const est = db.prepare('SELECT * FROM establishments WHERE id = ?').get(req.params.id);
  if (!est) return res.status(404).json({ error: 'Établissement introuvable' });
  const fields = ['status', 'live_enabled', 'name', 'description', 'city', 'address', 'phone', 'website'];
  const updates = [];
  const values = [];
  for (const f of fields) {
    if (req.body[f] !== undefined) { updates.push(`${f} = ?`); values.push(req.body[f]); }
  }
  if (updates.length === 0) return res.status(400).json({ error: 'Aucune modification' });
  values.push(req.params.id);
  db.prepare(`UPDATE establishments SET ${updates.join(', ')} WHERE id = ?`).run(...values);
  res.json(db.prepare('SELECT * FROM establishments WHERE id = ?').get(req.params.id));
});

router.delete('/establishments/:id', (req, res) => {
  const est = db.prepare('SELECT * FROM establishments WHERE id = ?').get(req.params.id);
  if (!est) return res.status(404).json({ error: 'Établissement introuvable' });
  db.prepare('DELETE FROM establishments WHERE id = ?').run(req.params.id);
  if (est.user_id) db.prepare('DELETE FROM users WHERE id = ?').run(est.user_id);
  res.json({ ok: true });
});

router.get('/users', (req, res) => {
  const { role } = req.query;
  let rows;
  if (role) {
    rows = db.prepare('SELECT id, email, role, name, phone, status, created_at FROM users WHERE role = ? ORDER BY created_at DESC').all(role);
  } else {
    rows = db.prepare('SELECT id, email, role, name, phone, status, created_at FROM users ORDER BY created_at DESC').all();
  }
  res.json(rows);
});

router.patch('/users/:id', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ error: 'Utilisateur introuvable' });
  if (req.body.status) {
    db.prepare('UPDATE users SET status = ? WHERE id = ?').run(req.body.status, req.params.id);
  }
  res.json(db.prepare('SELECT id, email, role, name, phone, status FROM users WHERE id = ?').get(req.params.id));
});

router.delete('/users/:id', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ error: 'Utilisateur introuvable' });
  if (user.role === 'admin') return res.status(400).json({ error: 'Impossible de supprimer un administrateur' });
  db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
