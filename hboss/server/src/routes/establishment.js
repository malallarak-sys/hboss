const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { id } = require('../utils');
const { authenticate, requireRole } = require('../middleware/auth');
const { establishmentIdForUser } = require('../helpers');

const router = express.Router();
router.use(authenticate, requireRole('establishment'));

router.get('/me', (req, res) => {
  const est = db.prepare('SELECT * FROM establishments WHERE user_id = ?').get(req.user.id);
  if (!est) return res.status(404).json({ error: 'Profil établissement introuvable' });
  res.json(est);
});

router.patch('/me', (req, res) => {
  const est = db.prepare('SELECT * FROM establishments WHERE user_id = ?').get(req.user.id);
  if (!est) return res.status(404).json({ error: 'Profil établissement introuvable' });
  const fields = ['name', 'description', 'address', 'city', 'phone', 'website', 'cover_image'];
  const updates = []; const values = [];
  for (const f of fields) { if (req.body[f] !== undefined) { updates.push(`${f} = ?`); values.push(req.body[f]); } }
  if (updates.length) { values.push(est.id); db.prepare(`UPDATE establishments SET ${updates.join(', ')} WHERE id = ?`).run(...values); }
  res.json(db.prepare('SELECT * FROM establishments WHERE id = ?').get(est.id));
});

router.get('/dashboard', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  if (!estId) return res.status(404).json({ error: 'Profil établissement introuvable' });
  const studentCount = db.prepare('SELECT COUNT(*) c FROM students WHERE establishment_id = ?').get(estId).c;
  const teacherCount = db.prepare('SELECT COUNT(*) c FROM teacher_establishments WHERE establishment_id = ?').get(estId).c;
  const courseCount = db.prepare('SELECT COUNT(*) c FROM courses WHERE establishment_id = ?').get(estId).c;
  const avgBySubject = db.prepare(`
    SELECT r.subject, ROUND(AVG(r.grade * 20.0 / r.max_grade), 2) as average, COUNT(*) as count
    FROM results r JOIN students s ON r.student_id = s.id
    WHERE s.establishment_id = ?
    GROUP BY r.subject ORDER BY r.subject
  `).all(estId);
  const avgByClass = db.prepare(`
    SELECT s.class_name, ROUND(AVG(r.grade * 20.0 / r.max_grade), 2) as average, COUNT(*) as count
    FROM results r JOIN students s ON r.student_id = s.id
    WHERE s.establishment_id = ? AND s.class_name IS NOT NULL
    GROUP BY s.class_name ORDER BY s.class_name
  `).all(estId);
  const recentResults = db.prepare(`
    SELECT r.*, u.name as student_name FROM results r
    JOIN students s ON r.student_id = s.id JOIN users u ON s.user_id = u.id
    WHERE s.establishment_id = ? ORDER BY r.created_at DESC LIMIT 10
  `).all(estId);
  res.json({ studentCount, teacherCount, courseCount, avgBySubject, avgByClass, recentResults });
});

// --- Teachers management ---
router.get('/teachers', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const rows = db.prepare(`
    SELECT t.id, t.bio, t.subjects, t.diploma, t.avg_rating, u.name, u.email, u.phone, te.subject as teaching_subject
    FROM teacher_establishments te
    JOIN teachers t ON te.teacher_id = t.id
    JOIN users u ON t.user_id = u.id
    WHERE te.establishment_id = ?
  `).all(estId);
  res.json(rows);
});

// Attach an existing teacher by email, or create a new teacher account rattaché
router.post('/teachers', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const { email, name, password, subject } = req.body;
  if (!email) return res.status(400).json({ error: 'Email requis' });
  let user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase().trim());
  let teacherId;
  if (user) {
    if (user.role !== 'teacher') return res.status(400).json({ error: 'Cet utilisateur n\'est pas un professeur' });
    const t = db.prepare('SELECT id FROM teachers WHERE user_id = ?').get(user.id);
    teacherId = t.id;
  } else {
    if (!name || !password) return res.status(400).json({ error: 'Nom et mot de passe requis pour créer le compte' });
    const userId = id();
    teacherId = id();
    const tx = db.transaction(() => {
      db.prepare(`INSERT INTO users (id, email, password_hash, role, name, status) VALUES (?,?,?,?,?,?)`)
        .run(userId, email.toLowerCase().trim(), bcrypt.hashSync(password, 10), 'teacher', name, 'active');
      db.prepare(`INSERT INTO teachers (id, user_id, independent, bio, subjects) VALUES (?,?,?,?,?)`)
        .run(teacherId, userId, 0, '', subject || '');
    });
    tx();
  }
  const already = db.prepare('SELECT 1 FROM teacher_establishments WHERE teacher_id = ? AND establishment_id = ?').get(teacherId, estId);
  if (!already) {
    db.prepare('INSERT INTO teacher_establishments (teacher_id, establishment_id, subject) VALUES (?,?,?)').run(teacherId, estId, subject || '');
  }
  res.status(201).json({ ok: true, teacherId });
});

router.delete('/teachers/:teacherId', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  db.prepare('DELETE FROM teacher_establishments WHERE teacher_id = ? AND establishment_id = ?').run(req.params.teacherId, estId);
  res.json({ ok: true });
});

// --- Students management ---
router.get('/students', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const rows = db.prepare(`
    SELECT s.id, s.level, s.class_name, u.name, u.email, u.phone
    FROM students s JOIN users u ON s.user_id = u.id
    WHERE s.establishment_id = ? ORDER BY u.name
  `).all(estId);
  res.json(rows);
});

router.post('/students', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const { email, name, password, level, class_name } = req.body;
  if (!email) return res.status(400).json({ error: 'Email requis' });
  let user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase().trim());
  let studentId;
  if (user) {
    if (user.role !== 'student') return res.status(400).json({ error: 'Cet utilisateur n\'est pas un élève' });
    const s = db.prepare('SELECT id FROM students WHERE user_id = ?').get(user.id);
    studentId = s.id;
    db.prepare('UPDATE students SET establishment_id = ?, level = COALESCE(?, level), class_name = COALESCE(?, class_name) WHERE id = ?')
      .run(estId, level || null, class_name || null, studentId);
  } else {
    if (!name || !password) return res.status(400).json({ error: 'Nom et mot de passe requis pour créer le compte' });
    const userId = id();
    studentId = id();
    const tx = db.transaction(() => {
      db.prepare(`INSERT INTO users (id, email, password_hash, role, name, status) VALUES (?,?,?,?,?,?)`)
        .run(userId, email.toLowerCase().trim(), bcrypt.hashSync(password, 10), 'student', name, 'active');
      db.prepare(`INSERT INTO students (id, user_id, establishment_id, level, class_name) VALUES (?,?,?,?,?)`)
        .run(studentId, userId, estId, level || null, class_name || null);
    });
    tx();
  }
  res.status(201).json({ ok: true, studentId });
});

router.delete('/students/:studentId', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  db.prepare('UPDATE students SET establishment_id = NULL WHERE id = ? AND establishment_id = ?').run(req.params.studentId, estId);
  res.json({ ok: true });
});

// --- Results ---
router.get('/results', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const rows = db.prepare(`
    SELECT r.*, u.name as student_name FROM results r
    JOIN students s ON r.student_id = s.id JOIN users u ON s.user_id = u.id
    WHERE s.establishment_id = ? ORDER BY r.created_at DESC
  `).all(estId);
  res.json(rows);
});

router.post('/results', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const { student_id, subject, grade, max_grade, period, comment, course_id } = req.body;
  if (!student_id || !subject || grade === undefined) return res.status(400).json({ error: 'Champs requis manquants' });
  const student = db.prepare('SELECT * FROM students WHERE id = ? AND establishment_id = ?').get(student_id, estId);
  if (!student) return res.status(404).json({ error: 'Élève introuvable dans cet établissement' });
  const resultId = id();
  db.prepare(`INSERT INTO results (id, student_id, establishment_id, course_id, subject, grade, max_grade, period, comment) VALUES (?,?,?,?,?,?,?,?,?)`)
    .run(resultId, student_id, estId, course_id || null, subject, grade, max_grade || 20, period || null, comment || null);
  res.status(201).json(db.prepare('SELECT * FROM results WHERE id = ?').get(resultId));
});

// --- Courses (read-only view for establishment) ---
router.get('/courses', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const rows = db.prepare(`
    SELECT c.*, u.name as teacher_name FROM courses c
    JOIN teachers t ON c.teacher_id = t.id JOIN users u ON t.user_id = u.id
    WHERE c.establishment_id = ? ORDER BY c.created_at DESC
  `).all(estId);
  res.json(rows);
});

// --- Announcements ---
router.get('/announcements', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  res.json(db.prepare('SELECT * FROM announcements WHERE establishment_id = ? ORDER BY created_at DESC').all(estId));
});

router.post('/announcements', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const { title, body } = req.body;
  if (!title) return res.status(400).json({ error: 'Titre requis' });
  const annId = id();
  db.prepare('INSERT INTO announcements (id, establishment_id, title, body) VALUES (?,?,?,?)').run(annId, estId, title, body || '');
  res.status(201).json(db.prepare('SELECT * FROM announcements WHERE id = ?').get(annId));
});

module.exports = router;
