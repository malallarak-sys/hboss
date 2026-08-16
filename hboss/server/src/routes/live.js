const express = require('express');
const db = require('../db');
const { authenticate } = require('../middleware/auth');
const { studentIdForUser, parentIdForUser, teacherIdForUser } = require('../helpers');

const router = express.Router();
router.use(authenticate);

// Resolve a live session by room code, checking the requester has access
router.get('/rooms/:code', (req, res) => {
  const session = db.prepare('SELECT * FROM live_sessions WHERE room_code = ?').get(req.params.code.toUpperCase());
  if (!session) return res.status(404).json({ error: 'Session introuvable' });
  const course = db.prepare('SELECT * FROM courses WHERE id = ?').get(session.course_id);

  let allowed = false;
  if (req.user.role === 'teacher' && teacherIdForUser(req.user.id) === session.teacher_id) allowed = true;
  if (req.user.role === 'student') {
    const sid = studentIdForUser(req.user.id);
    allowed = !!db.prepare('SELECT 1 FROM course_enrollments WHERE course_id = ? AND student_id = ?').get(course.id, sid);
  }
  if (req.user.role === 'parent') {
    const pid = parentIdForUser(req.user.id);
    const kids = db.prepare('SELECT student_id FROM parent_student WHERE parent_id = ?').all(pid).map(r => r.student_id);
    allowed = kids.some(sid => db.prepare('SELECT 1 FROM course_enrollments WHERE course_id = ? AND student_id = ?').get(course.id, sid));
  }
  if (req.user.role === 'admin') allowed = true;

  if (!allowed) return res.status(403).json({ error: 'Vous n\'êtes pas inscrit à ce cours' });

  res.json({ session, course });
});

module.exports = router;
