const express = require('express');
const db = require('../db');
const { id } = require('../utils');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', (req, res) => {
  const { target_type, target_id } = req.query;
  if (!target_type || !target_id) return res.status(400).json({ error: 'Paramètres manquants' });
  res.json(db.prepare(`
    SELECT r.*, u.name as author_name FROM reviews r JOIN users u ON r.author_id = u.id
    WHERE target_type = ? AND target_id = ? ORDER BY r.created_at DESC
  `).all(target_type, target_id));
});

router.post('/', authenticate, requireRole('student', 'parent'), (req, res) => {
  const { target_type, target_id, rating, comment } = req.body;
  if (!['teacher', 'establishment'].includes(target_type) || !target_id || !rating) {
    return res.status(400).json({ error: 'Champs invalides' });
  }
  const reviewId = id();
  db.prepare(`INSERT INTO reviews (id, target_type, target_id, author_id, rating, comment) VALUES (?,?,?,?,?,?)`)
    .run(reviewId, target_type, target_id, req.user.id, rating, comment || null);

  if (target_type === 'teacher') {
    const stats = db.prepare('SELECT AVG(rating) avg, COUNT(*) c FROM reviews WHERE target_type=? AND target_id=?').get('teacher', target_id);
    db.prepare('UPDATE teachers SET avg_rating = ?, rating_count = ? WHERE id = ?').run(Math.round(stats.avg * 10) / 10, stats.c, target_id);
  }
  res.status(201).json(db.prepare('SELECT * FROM reviews WHERE id = ?').get(reviewId));
});

module.exports = router;
