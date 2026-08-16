const express = require('express');
const db = require('../db');
const { id } = require('../utils');
const { authenticate, requireRole } = require('../middleware/auth');
const { studentIdForUser, parentIdForUser } = require('../helpers');

const router = express.Router();
router.use(authenticate, requireRole('student', 'parent'));

// Resolve which student ids the current user can access
function accessibleStudentIds(req) {
  if (req.user.role === 'student') {
    const sid = studentIdForUser(req.user.id);
    return sid ? [sid] : [];
  }
  const pid = parentIdForUser(req.user.id);
  if (!pid) return [];
  return db.prepare('SELECT student_id FROM parent_student WHERE parent_id = ?').all(pid).map(r => r.student_id);
}

router.get('/me-id', (req, res) => {
  if (req.user.role !== 'student') return res.status(400).json({ error: 'Réservé aux comptes élève' });
  const sid = studentIdForUser(req.user.id);
  if (!sid) return res.status(404).json({ error: 'Profil élève introuvable' });
  res.json({ id: sid });
});

router.get('/children', (req, res) => {
  if (req.user.role !== 'parent') return res.status(400).json({ error: 'Réservé aux comptes parent' });
  const pid = parentIdForUser(req.user.id);
  const rows = db.prepare(`
    SELECT s.id, s.level, s.class_name, u.name, e.name as establishment_name FROM parent_student ps
    JOIN students s ON ps.student_id = s.id JOIN users u ON s.user_id = u.id
    LEFT JOIN establishments e ON s.establishment_id = e.id
    WHERE ps.parent_id = ?
  `).all(pid);
  res.json(rows);
});

router.post('/children/link', (req, res) => {
  if (req.user.role !== 'parent') return res.status(400).json({ error: 'Réservé aux comptes parent' });
  const pid = parentIdForUser(req.user.id);
  const { email } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE email = ? AND role = ?').get((email || '').toLowerCase().trim(), 'student');
  if (!user) return res.status(404).json({ error: 'Aucun compte élève avec cet email' });
  const student = db.prepare('SELECT * FROM students WHERE user_id = ?').get(user.id);
  const already = db.prepare('SELECT 1 FROM parent_student WHERE parent_id = ? AND student_id = ?').get(pid, student.id);
  if (!already) db.prepare('INSERT INTO parent_student (parent_id, student_id) VALUES (?,?)').run(pid, student.id);
  res.status(201).json({ ok: true });
});

router.get('/:studentId/courses', (req, res) => {
  const allowed = accessibleStudentIds(req);
  if (!allowed.includes(req.params.studentId)) return res.status(403).json({ error: 'Accès refusé' });
  const rows = db.prepare(`
    SELECT c.*, u.name as teacher_name, e.name as establishment_name FROM course_enrollments ce
    JOIN courses c ON ce.course_id = c.id
    JOIN teachers t ON c.teacher_id = t.id JOIN users u ON t.user_id = u.id
    LEFT JOIN establishments e ON c.establishment_id = e.id
    WHERE ce.student_id = ? ORDER BY c.created_at DESC
  `).all(req.params.studentId);
  res.json(rows);
});

router.get('/:studentId/results', (req, res) => {
  const allowed = accessibleStudentIds(req);
  if (!allowed.includes(req.params.studentId)) return res.status(403).json({ error: 'Accès refusé' });
  res.json(db.prepare('SELECT * FROM results WHERE student_id = ? ORDER BY created_at DESC').all(req.params.studentId));
});

router.get('/:studentId/announcements', (req, res) => {
  const allowed = accessibleStudentIds(req);
  if (!allowed.includes(req.params.studentId)) return res.status(403).json({ error: 'Accès refusé' });
  const student = db.prepare('SELECT * FROM students WHERE id = ?').get(req.params.studentId);
  if (!student.establishment_id) return res.json([]);
  res.json(db.prepare('SELECT * FROM announcements WHERE establishment_id = ? ORDER BY created_at DESC').all(student.establishment_id));
});

router.get('/courses/:courseId/supports', (req, res) => {
  const allowed = accessibleStudentIds(req);
  const enrolled = db.prepare('SELECT student_id FROM course_enrollments WHERE course_id = ?').all(req.params.courseId).map(r => r.student_id);
  if (!allowed.some(id => enrolled.includes(id))) return res.status(403).json({ error: 'Accès refusé' });
  res.json(db.prepare('SELECT * FROM supports WHERE course_id = ? ORDER BY created_at DESC').all(req.params.courseId));
});

router.post('/courses/:courseId/enroll', (req, res) => {
  // Self-enrollment to a private course (e.g. found via the public directory).
  // Free courses grant instant access. Paid courses create a pending purchase
  // request instead — no online payment gateway is wired up, so the teacher
  // confirms once paid (offline/mobile money/etc.), which then grants access.
  let studentId;
  if (req.user.role === 'student') {
    studentId = studentIdForUser(req.user.id);
  } else {
    return res.status(400).json({ error: 'Seul un compte élève peut s\'inscrire directement' });
  }
  const course = db.prepare('SELECT * FROM courses WHERE id = ?').get(req.params.courseId);
  if (!course) return res.status(404).json({ error: 'Cours introuvable' });
  const alreadyEnrolled = db.prepare('SELECT 1 FROM course_enrollments WHERE course_id = ? AND student_id = ?').get(req.params.courseId, studentId);
  if (alreadyEnrolled) return res.status(409).json({ error: 'Déjà inscrit' });

  if (course.price && course.price > 0) {
    const pendingOrder = db.prepare(`SELECT * FROM course_orders WHERE course_id = ? AND student_id = ? AND status = 'pending'`).get(req.params.courseId, studentId);
    if (pendingOrder) return res.status(409).json({ error: 'Une demande d\'achat est déjà en attente pour ce cours' });
    const orderId = id();
    db.prepare('INSERT INTO course_orders (id, course_id, student_id, amount) VALUES (?,?,?,?)').run(orderId, req.params.courseId, studentId, course.price);
    return res.status(202).json({ ok: true, pending: true, orderId, message: 'Demande d\'achat envoyée. Le professeur confirmera ton inscription après réception du paiement.' });
  }

  db.prepare('INSERT INTO course_enrollments (id, course_id, student_id) VALUES (?,?,?)').run(id(), req.params.courseId, studentId);
  res.status(201).json({ ok: true, pending: false });
});

router.get('/:studentId/orders', (req, res) => {
  const allowed = accessibleStudentIds(req);
  if (!allowed.includes(req.params.studentId)) return res.status(403).json({ error: 'Accès refusé' });
  const rows = db.prepare(`
    SELECT o.*, c.title as course_title, c.subject, u.name as teacher_name
    FROM course_orders o
    JOIN courses c ON o.course_id = c.id
    JOIN teachers t ON c.teacher_id = t.id JOIN users u ON t.user_id = u.id
    WHERE o.student_id = ? ORDER BY o.created_at DESC
  `).all(req.params.studentId);
  res.json(rows);
});

module.exports = router;
