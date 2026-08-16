const express = require('express');
const multer = require('multer');
const path = require('path');
const db = require('../db');
const { id, roomCode, UPLOADS_DIR } = require('../utils');
const { authenticate, requireRole } = require('../middleware/auth');
const { teacherIdForUser } = require('../helpers');

const router = express.Router();
router.use(authenticate, requireRole('teacher'));

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS_DIR,
    filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_')}`),
  }),
  limits: { fileSize: 25 * 1024 * 1024 },
});

router.get('/me', (req, res) => {
  const t = db.prepare(`
    SELECT t.*, u.name, u.email, u.phone FROM teachers t JOIN users u ON t.user_id = u.id WHERE t.user_id = ?
  `).get(req.user.id);
  if (!t) return res.status(404).json({ error: 'Profil professeur introuvable' });
  const establishments = db.prepare(`
    SELECT e.id, e.name FROM teacher_establishments te JOIN establishments e ON te.establishment_id = e.id WHERE te.teacher_id = ?
  `).all(t.id);
  res.json({ ...t, establishments });
});

router.patch('/me', (req, res) => {
  const teacherId = teacherIdForUser(req.user.id);
  const fields = ['bio', 'subjects', 'diploma', 'hourly_rate', 'independent'];
  const updates = []; const values = [];
  for (const f of fields) { if (req.body[f] !== undefined) { updates.push(`${f} = ?`); values.push(req.body[f]); } }
  if (updates.length) { values.push(teacherId); db.prepare(`UPDATE teachers SET ${updates.join(', ')} WHERE id = ?`).run(...values); }
  res.json(db.prepare('SELECT * FROM teachers WHERE id = ?').get(teacherId));
});

// --- Courses ---
router.get('/courses', (req, res) => {
  const teacherId = teacherIdForUser(req.user.id);
  const rows = db.prepare(`
    SELECT c.*, e.name as establishment_name,
      (SELECT COUNT(*) FROM course_enrollments ce WHERE ce.course_id = c.id) as enrolled_count
    FROM courses c LEFT JOIN establishments e ON c.establishment_id = e.id
    WHERE c.teacher_id = ? ORDER BY c.created_at DESC
  `).all(teacherId);
  res.json(rows);
});

router.post('/courses', (req, res) => {
  const teacherId = teacherIdForUser(req.user.id);
  const { title, subject, type, establishment_id, description, level, price } = req.body;
  if (!title || !subject || !type) return res.status(400).json({ error: 'Champs requis manquants' });
  const courseId = id();
  db.prepare(`INSERT INTO courses (id, title, subject, type, establishment_id, teacher_id, description, level, price) VALUES (?,?,?,?,?,?,?,?,?)`)
    .run(courseId, title, subject, type, type === 'establishment' ? (establishment_id || null) : null, teacherId, description || '', level || '', price || null);
  res.status(201).json(db.prepare('SELECT * FROM courses WHERE id = ?').get(courseId));
});

router.patch('/courses/:id', (req, res) => {
  const teacherId = teacherIdForUser(req.user.id);
  const course = db.prepare('SELECT * FROM courses WHERE id = ? AND teacher_id = ?').get(req.params.id, teacherId);
  if (!course) return res.status(404).json({ error: 'Cours introuvable' });
  const fields = ['title', 'subject', 'description', 'level', 'price'];
  const updates = []; const values = [];
  for (const f of fields) { if (req.body[f] !== undefined) { updates.push(`${f} = ?`); values.push(req.body[f]); } }
  if (updates.length) { values.push(req.params.id); db.prepare(`UPDATE courses SET ${updates.join(', ')} WHERE id = ?`).run(...values); }
  res.json(db.prepare('SELECT * FROM courses WHERE id = ?').get(req.params.id));
});

router.delete('/courses/:id', (req, res) => {
  const teacherId = teacherIdForUser(req.user.id);
  const course = db.prepare('SELECT * FROM courses WHERE id = ? AND teacher_id = ?').get(req.params.id, teacherId);
  if (!course) return res.status(404).json({ error: 'Cours introuvable' });
  db.prepare('DELETE FROM courses WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

router.get('/courses/:id/students', (req, res) => {
  const teacherId = teacherIdForUser(req.user.id);
  const course = db.prepare('SELECT * FROM courses WHERE id = ? AND teacher_id = ?').get(req.params.id, teacherId);
  if (!course) return res.status(404).json({ error: 'Cours introuvable' });
  const rows = db.prepare(`
    SELECT s.id, u.name, u.email, ce.enrolled_at FROM course_enrollments ce
    JOIN students s ON ce.student_id = s.id JOIN users u ON s.user_id = u.id
    WHERE ce.course_id = ? ORDER BY u.name
  `).all(req.params.id);
  res.json(rows);
});

router.post('/courses/:id/students', (req, res) => {
  const teacherId = teacherIdForUser(req.user.id);
  const course = db.prepare('SELECT * FROM courses WHERE id = ? AND teacher_id = ?').get(req.params.id, teacherId);
  if (!course) return res.status(404).json({ error: 'Cours introuvable' });
  const { email } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE email = ? AND role = ?').get((email || '').toLowerCase().trim(), 'student');
  if (!user) return res.status(404).json({ error: 'Aucun compte élève avec cet email' });
  const student = db.prepare('SELECT * FROM students WHERE user_id = ?').get(user.id);
  try {
    db.prepare('INSERT INTO course_enrollments (id, course_id, student_id) VALUES (?,?,?)').run(id(), req.params.id, student.id);
  } catch (e) {
    return res.status(409).json({ error: 'Élève déjà inscrit à ce cours' });
  }
  res.status(201).json({ ok: true });
});

router.delete('/courses/:id/students/:studentId', (req, res) => {
  db.prepare('DELETE FROM course_enrollments WHERE course_id = ? AND student_id = ?').run(req.params.id, req.params.studentId);
  res.json({ ok: true });
});

// --- Ventes (achats de cours particuliers payants) ---
router.get('/orders', (req, res) => {
  const teacherId = teacherIdForUser(req.user.id);
  const rows = db.prepare(`
    SELECT o.*, c.title as course_title, u.name as student_name, u.email as student_email
    FROM course_orders o
    JOIN courses c ON o.course_id = c.id
    JOIN students s ON o.student_id = s.id JOIN users u ON s.user_id = u.id
    WHERE c.teacher_id = ? ORDER BY o.created_at DESC
  `).all(teacherId);
  res.json(rows);
});

router.patch('/orders/:id', (req, res) => {
  const teacherId = teacherIdForUser(req.user.id);
  const order = db.prepare(`
    SELECT o.* FROM course_orders o JOIN courses c ON o.course_id = c.id WHERE o.id = ? AND c.teacher_id = ?
  `).get(req.params.id, teacherId);
  if (!order) return res.status(404).json({ error: 'Commande introuvable' });
  const { status, payment_note } = req.body;
  if (!['paid', 'cancelled', 'pending'].includes(status)) return res.status(400).json({ error: 'Statut invalide' });
  const tx = db.transaction(() => {
    db.prepare('UPDATE course_orders SET status = ?, payment_note = COALESCE(?, payment_note), paid_at = ? WHERE id = ?')
      .run(status, payment_note ?? null, status === 'paid' ? new Date().toISOString() : order.paid_at, order.id);
    if (status === 'paid') {
      const already = db.prepare('SELECT 1 FROM course_enrollments WHERE course_id = ? AND student_id = ?').get(order.course_id, order.student_id);
      if (!already) {
        db.prepare('INSERT INTO course_enrollments (id, course_id, student_id) VALUES (?,?,?)').run(id(), order.course_id, order.student_id);
      }
    }
  });
  tx();
  res.json(db.prepare('SELECT * FROM course_orders WHERE id = ?').get(order.id));
});

// --- Supports ---
router.get('/courses/:id/supports', (req, res) => {
  res.json(db.prepare('SELECT * FROM supports WHERE course_id = ? ORDER BY created_at DESC').all(req.params.id));
});

router.post('/courses/:id/supports', upload.single('file'), (req, res) => {
  const teacherId = teacherIdForUser(req.user.id);
  const course = db.prepare('SELECT * FROM courses WHERE id = ? AND teacher_id = ?').get(req.params.id, teacherId);
  if (!course) return res.status(404).json({ error: 'Cours introuvable' });
  const { title, link_url } = req.body;
  const supportId = id();
  const filePath = req.file ? `/uploads/${req.file.filename}` : null;
  const fileType = req.file ? path.extname(req.file.originalname).slice(1) : (link_url ? 'link' : null);
  db.prepare(`INSERT INTO supports (id, course_id, teacher_id, title, file_path, link_url, file_type) VALUES (?,?,?,?,?,?,?)`)
    .run(supportId, req.params.id, teacherId, title || req.file?.originalname || 'Support', filePath, link_url || null, fileType);
  res.status(201).json(db.prepare('SELECT * FROM supports WHERE id = ?').get(supportId));
});

router.delete('/supports/:id', (req, res) => {
  const teacherId = teacherIdForUser(req.user.id);
  db.prepare('DELETE FROM supports WHERE id = ? AND teacher_id = ?').run(req.params.id, teacherId);
  res.json({ ok: true });
});

// --- Live sessions ---
router.get('/live-sessions', (req, res) => {
  const teacherId = teacherIdForUser(req.user.id);
  res.json(db.prepare(`
    SELECT ls.*, c.title as course_title FROM live_sessions ls
    JOIN courses c ON ls.course_id = c.id WHERE ls.teacher_id = ? ORDER BY ls.created_at DESC
  `).all(teacherId));
});

router.post('/courses/:id/live', (req, res) => {
  const teacherId = teacherIdForUser(req.user.id);
  const course = db.prepare('SELECT * FROM courses WHERE id = ? AND teacher_id = ?').get(req.params.id, teacherId);
  if (!course) return res.status(404).json({ error: 'Cours introuvable' });
  const { title, scheduled_at } = req.body;
  const sessionId = id();
  const code = roomCode();
  db.prepare(`INSERT INTO live_sessions (id, course_id, teacher_id, title, room_code, scheduled_at, status) VALUES (?,?,?,?,?,?,?)`)
    .run(sessionId, req.params.id, teacherId, title || course.title, code, scheduled_at || null, 'scheduled');
  res.status(201).json(db.prepare('SELECT * FROM live_sessions WHERE id = ?').get(sessionId));
});

router.post('/live-sessions/:id/start', (req, res) => {
  const teacherId = teacherIdForUser(req.user.id);
  const session = db.prepare('SELECT * FROM live_sessions WHERE id = ? AND teacher_id = ?').get(req.params.id, teacherId);
  if (!session) return res.status(404).json({ error: 'Session introuvable' });
  db.prepare("UPDATE live_sessions SET status = 'live' WHERE id = ?").run(req.params.id);
  res.json(db.prepare('SELECT * FROM live_sessions WHERE id = ?').get(req.params.id));
});

router.post('/live-sessions/:id/end', (req, res) => {
  const teacherId = teacherIdForUser(req.user.id);
  const session = db.prepare('SELECT * FROM live_sessions WHERE id = ? AND teacher_id = ?').get(req.params.id, teacherId);
  if (!session) return res.status(404).json({ error: 'Session introuvable' });
  db.prepare("UPDATE live_sessions SET status = 'ended' WHERE id = ?").run(req.params.id);
  res.json(db.prepare('SELECT * FROM live_sessions WHERE id = ?').get(req.params.id));
});

module.exports = router;
