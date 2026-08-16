const express = require('express');
const db = require('../db');

const router = express.Router();

router.get('/establishments', (req, res) => {
  const { city, q } = req.query;
  let sql = "SELECT id, name, description, city, address, cover_image FROM establishments WHERE status = 'approved'";
  const params = [];
  if (city) { sql += ' AND city LIKE ?'; params.push(`%${city}%`); }
  if (q) { sql += ' AND (name LIKE ? OR description LIKE ?)'; params.push(`%${q}%`, `%${q}%`); }
  sql += ' ORDER BY name';
  res.json(db.prepare(sql).all(...params));
});

router.get('/establishments/:id', (req, res) => {
  const est = db.prepare("SELECT * FROM establishments WHERE id = ? AND status = 'approved'").get(req.params.id);
  if (!est) return res.status(404).json({ error: 'Établissement introuvable' });
  const teachers = db.prepare(`
    SELECT t.id, u.name, te.subject FROM teacher_establishments te
    JOIN teachers t ON te.teacher_id = t.id JOIN users u ON t.user_id = u.id
    WHERE te.establishment_id = ?
  `).all(est.id);
  const reviews = db.prepare("SELECT r.*, u.name as author_name FROM reviews r JOIN users u ON r.author_id = u.id WHERE target_type='establishment' AND target_id = ? ORDER BY r.created_at DESC").all(est.id);
  let gallery = [];
  try { gallery = JSON.parse(est.gallery_images || '[]'); } catch { gallery = []; }
  res.json({ ...est, gallery_images: gallery, teachers, reviews });
});

router.get('/teachers', (req, res) => {
  const { subject, q } = req.query;
  let sql = `
    SELECT t.id, t.bio, t.subjects, t.hourly_rate, t.avg_rating, t.rating_count, t.independent, u.name
    FROM teachers t JOIN users u ON t.user_id = u.id WHERE t.independent = 1
  `;
  const params = [];
  if (subject) { sql += ' AND t.subjects LIKE ?'; params.push(`%${subject}%`); }
  if (q) { sql += ' AND (u.name LIKE ? OR t.bio LIKE ?)'; params.push(`%${q}%`, `%${q}%`); }
  sql += ' ORDER BY t.avg_rating DESC';
  res.json(db.prepare(sql).all(...params));
});

router.get('/teachers/:id', (req, res) => {
  const t = db.prepare(`SELECT t.*, u.name, u.email FROM teachers t JOIN users u ON t.user_id = u.id WHERE t.id = ?`).get(req.params.id);
  if (!t) return res.status(404).json({ error: 'Professeur introuvable' });
  const courses = db.prepare("SELECT * FROM courses WHERE teacher_id = ? AND type = 'private'").all(t.id);
  const reviews = db.prepare("SELECT r.*, u.name as author_name FROM reviews r JOIN users u ON r.author_id = u.id WHERE target_type='teacher' AND target_id = ? ORDER BY r.created_at DESC").all(t.id);
  res.json({ ...t, courses, reviews });
});

module.exports = router;
