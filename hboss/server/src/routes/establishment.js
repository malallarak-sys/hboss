const express = require('express');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const path = require('path');
const sanitizeHtml = require('sanitize-html');
const db = require('../db');
const { id, UPLOADS_DIR, generateTempPassword } = require('../utils');
const { authenticate, requireRole } = require('../middleware/auth');
const { establishmentIdForUser } = require('../helpers');

// Announcements support a small rich-text toolbar (bold/italic/underline,
// font family/size, color, alignment, bullet list, inline images). Sanitize
// on the way into the DB so a compromised/careless establishment account
// can't stash arbitrary scripts in content served to student/parent accounts.
function sanitizeAnnouncementBody(body) {
  return sanitizeHtml(body || '', {
    allowedTags: ['b', 'strong', 'i', 'em', 'u', 'span', 'p', 'br', 'div', 'ul', 'ol', 'li', 'a', 'img', 'h1', 'h2', 'h3'],
    allowedAttributes: {
      span: ['style'],
      p: ['style'],
      div: ['style'],
      a: ['href', 'target', 'rel'],
      img: ['src', 'alt', 'style'],
      '*': ['style'],
    },
    allowedStyles: {
      '*': {
        color: [/.*/],
        'background-color': [/.*/],
        'font-size': [/.*/],
        'font-family': [/.*/],
        'text-align': [/.*/],
        'font-weight': [/.*/],
        'font-style': [/.*/],
        'text-decoration': [/.*/],
      },
    },
    allowedSchemes: ['http', 'https', 'data'],
    transformTags: {
      a: sanitizeHtml.simpleTransform('a', { target: '_blank', rel: 'noopener noreferrer' }),
    },
  });
}

const router = express.Router();
router.use(authenticate, requireRole('establishment'));

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS_DIR,
    filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_')}`),
  }),
  limits: { fileSize: 25 * 1024 * 1024 },
});

function serializeEst(est) {
  if (!est) return est;
  let gallery = [];
  try { gallery = JSON.parse(est.gallery_images || '[]'); } catch { gallery = []; }
  return { ...est, gallery_images: gallery };
}

router.get('/me', (req, res) => {
  const est = db.prepare('SELECT * FROM establishments WHERE user_id = ?').get(req.user.id);
  if (!est) return res.status(404).json({ error: 'Profil établissement introuvable' });
  res.json(serializeEst(est));
});

router.patch('/me', (req, res) => {
  const est = db.prepare('SELECT * FROM establishments WHERE user_id = ?').get(req.user.id);
  if (!est) return res.status(404).json({ error: 'Profil établissement introuvable' });
  const fields = ['name', 'description', 'address', 'city', 'phone', 'website', 'cover_image', 'latitude', 'longitude', 'map_url'];
  const updates = []; const values = [];
  for (const f of fields) { if (req.body[f] !== undefined) { updates.push(`${f} = ?`); values.push(req.body[f]); } }
  if (updates.length) { values.push(est.id); db.prepare(`UPDATE establishments SET ${updates.join(', ')} WHERE id = ?`).run(...values); }
  res.json(serializeEst(db.prepare('SELECT * FROM establishments WHERE id = ?').get(est.id)));
});

router.post('/me/cover-image', upload.single('file'), (req, res) => {
  const est = db.prepare('SELECT * FROM establishments WHERE user_id = ?').get(req.user.id);
  if (!est) return res.status(404).json({ error: 'Profil établissement introuvable' });
  if (!req.file) return res.status(400).json({ error: 'Fichier requis' });
  const coverUrl = `/uploads/${req.file.filename}`;
  db.prepare('UPDATE establishments SET cover_image = ? WHERE id = ?').run(coverUrl, est.id);
  res.status(201).json(serializeEst(db.prepare('SELECT * FROM establishments WHERE id = ?').get(est.id)));
});

router.post('/me/gallery', upload.single('file'), (req, res) => {
  const est = db.prepare('SELECT * FROM establishments WHERE user_id = ?').get(req.user.id);
  if (!est) return res.status(404).json({ error: 'Profil établissement introuvable' });
  if (!req.file) return res.status(400).json({ error: 'Fichier requis' });
  const url = `/uploads/${req.file.filename}`;
  let gallery = [];
  try { gallery = JSON.parse(est.gallery_images || '[]'); } catch { gallery = []; }
  gallery.push(url);
  db.prepare('UPDATE establishments SET gallery_images = ? WHERE id = ?').run(JSON.stringify(gallery), est.id);
  res.status(201).json(serializeEst(db.prepare('SELECT * FROM establishments WHERE id = ?').get(est.id)));
});

router.delete('/me/gallery', (req, res) => {
  const est = db.prepare('SELECT * FROM establishments WHERE user_id = ?').get(req.user.id);
  if (!est) return res.status(404).json({ error: 'Profil établissement introuvable' });
  const { url } = req.body;
  let gallery = [];
  try { gallery = JSON.parse(est.gallery_images || '[]'); } catch { gallery = []; }
  gallery = gallery.filter((g) => g !== url);
  db.prepare('UPDATE establishments SET gallery_images = ? WHERE id = ?').run(JSON.stringify(gallery), est.id);
  res.json(serializeEst(db.prepare('SELECT * FROM establishments WHERE id = ?').get(est.id)));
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

// Attach an existing teacher by email, or create a new teacher account rattaché.
// The establishment only needs to provide the teacher's email + name — the
// login (password) is generated automatically and returned once so it can be
// communicated to the teacher.
router.post('/teachers', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const { email, name, subject } = req.body;
  if (!email) return res.status(400).json({ error: 'Email requis' });
  let user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase().trim());
  let teacherId;
  let generatedPassword = null;
  if (user) {
    if (user.role !== 'teacher') return res.status(400).json({ error: 'Cet utilisateur n\'est pas un professeur' });
    const t = db.prepare('SELECT id FROM teachers WHERE user_id = ?').get(user.id);
    teacherId = t.id;
  } else {
    if (!name) return res.status(400).json({ error: 'Nom requis pour créer le compte' });
    const userId = id();
    teacherId = id();
    generatedPassword = generateTempPassword();
    const tx = db.transaction(() => {
      db.prepare(`INSERT INTO users (id, email, password_hash, role, name, status) VALUES (?,?,?,?,?,?)`)
        .run(userId, email.toLowerCase().trim(), bcrypt.hashSync(generatedPassword, 10), 'teacher', name, 'active');
      db.prepare(`INSERT INTO teachers (id, user_id, independent, bio, subjects) VALUES (?,?,?,?,?)`)
        .run(teacherId, userId, 0, '', subject || '');
    });
    tx();
  }
  const already = db.prepare('SELECT 1 FROM teacher_establishments WHERE teacher_id = ? AND establishment_id = ?').get(teacherId, estId);
  if (!already) {
    db.prepare('INSERT INTO teacher_establishments (teacher_id, establishment_id, subject) VALUES (?,?,?)').run(teacherId, estId, subject || '');
  }
  res.status(201).json({ ok: true, teacherId, email: email.toLowerCase().trim(), generatedPassword });
});

router.delete('/teachers/:teacherId', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  db.prepare('DELETE FROM teacher_establishments WHERE teacher_id = ? AND establishment_id = ?').run(req.params.teacherId, estId);
  res.json({ ok: true });
});

// --- Teacher profile (fiche professeur) ---
function getTeacherInEstablishment(teacherId, estId) {
  const link = db.prepare('SELECT * FROM teacher_establishments WHERE teacher_id = ? AND establishment_id = ?').get(teacherId, estId);
  if (!link) return null;
  const teacher = db.prepare('SELECT * FROM teachers WHERE id = ?').get(teacherId);
  return teacher ? { ...teacher, teaching_subject: link.subject } : null;
}

router.get('/teachers/:teacherId', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const teacher = getTeacherInEstablishment(req.params.teacherId, estId);
  if (!teacher) return res.status(404).json({ error: 'Professeur introuvable dans cet établissement' });
  const user = db.prepare('SELECT id, name, email, phone, avatar_url FROM users WHERE id = ?').get(teacher.user_id);
  const courses = db.prepare(`
    SELECT c.id, c.title, c.subject, c.level,
      (SELECT COUNT(*) FROM course_enrollments ce WHERE ce.course_id = c.id) as enrolled_count
    FROM courses c WHERE c.teacher_id = ? AND c.establishment_id = ? ORDER BY c.title
  `).all(teacher.id, estId);
  const courseIds = courses.map((c) => c.id);
  let classes = [];
  let results = [];
  if (courseIds.length) {
    const placeholders = courseIds.map(() => '?').join(',');
    classes = db.prepare(`
      SELECT DISTINCT s.class_name FROM course_enrollments ce
      JOIN students s ON ce.student_id = s.id
      WHERE ce.course_id IN (${placeholders}) AND s.class_name IS NOT NULL
      ORDER BY s.class_name
    `).all(...courseIds).map((r) => r.class_name);
    results = db.prepare(`
      SELECT r.*, u.name as student_name, c.title as course_title FROM results r
      JOIN students s ON r.student_id = s.id JOIN users u ON s.user_id = u.id
      JOIN courses c ON r.course_id = c.id
      WHERE r.course_id IN (${placeholders})
      ORDER BY r.created_at DESC
    `).all(...courseIds);
  }
  res.json({ ...teacher, ...user, courses, classes, results });
});

router.patch('/teachers/:teacherId', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const teacher = getTeacherInEstablishment(req.params.teacherId, estId);
  if (!teacher) return res.status(404).json({ error: 'Professeur introuvable dans cet établissement' });
  const teacherFields = ['bio', 'address', 'city', 'diploma'];
  const tUpdates = []; const tValues = [];
  for (const f of teacherFields) { if (req.body[f] !== undefined) { tUpdates.push(`${f} = ?`); tValues.push(req.body[f]); } }
  if (tUpdates.length) { tValues.push(teacher.id); db.prepare(`UPDATE teachers SET ${tUpdates.join(', ')} WHERE id = ?`).run(...tValues); }
  const userFields = ['name', 'phone'];
  const uUpdates = []; const uValues = [];
  for (const f of userFields) { if (req.body[f] !== undefined) { uUpdates.push(`${f} = ?`); uValues.push(req.body[f]); } }
  if (uUpdates.length) { uValues.push(teacher.user_id); db.prepare(`UPDATE users SET ${uUpdates.join(', ')} WHERE id = ?`).run(...uValues); }
  if (req.body.teaching_subject !== undefined) {
    db.prepare('UPDATE teacher_establishments SET subject = ? WHERE teacher_id = ? AND establishment_id = ?').run(req.body.teaching_subject, teacher.id, estId);
  }
  res.json({ ok: true });
});

// --- Students management ---
router.get('/students', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const rows = db.prepare(`
    SELECT s.id, s.level, s.class_name, s.matricule, s.registration_number, u.name, u.email, u.phone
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
    const s = db.prepare('SELECT * FROM students WHERE user_id = ?').get(user.id);
    studentId = s.id;
    // A new enrollment at this establishment (first time here, or moving from
    // another/no establishment) gets a fresh numéro d'inscription; re-linking
    // to the same establishment keeps the one it already has.
    const needsNewRegNumber = s.establishment_id !== estId || !s.registration_number;
    const registrationNumber = needsNewRegNumber
      ? db.nextRegistrationNumber(estId, new Date().getFullYear().toString())
      : s.registration_number;
    db.prepare('UPDATE students SET establishment_id = ?, level = COALESCE(?, level), class_name = COALESCE(?, class_name), registration_number = ? WHERE id = ?')
      .run(estId, level || null, class_name || null, registrationNumber, studentId);
  } else {
    if (!name || !password) return res.status(400).json({ error: 'Nom et mot de passe requis pour créer le compte' });
    const userId = id();
    studentId = id();
    const registrationNumber = db.nextRegistrationNumber(estId, new Date().getFullYear().toString());
    const tx = db.transaction(() => {
      db.prepare(`INSERT INTO users (id, email, password_hash, role, name, status) VALUES (?,?,?,?,?,?)`)
        .run(userId, email.toLowerCase().trim(), bcrypt.hashSync(password, 10), 'student', name, 'active');
      db.prepare(`INSERT INTO students (id, user_id, establishment_id, level, class_name, registration_number) VALUES (?,?,?,?,?,?)`)
        .run(studentId, userId, estId, level || null, class_name || null, registrationNumber);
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

// --- Student profile (fiche élève) ---
function getStudentInEstablishment(studentId, estId) {
  return db.prepare('SELECT * FROM students WHERE id = ? AND establishment_id = ?').get(studentId, estId);
}

router.get('/students/:studentId', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const student = getStudentInEstablishment(req.params.studentId, estId);
  if (!student) return res.status(404).json({ error: 'Élève introuvable dans cet établissement' });
  const user = db.prepare('SELECT id, name, email, phone, avatar_url, created_at FROM users WHERE id = ?').get(student.user_id);
  const documents = db.prepare('SELECT * FROM student_documents WHERE student_id = ? ORDER BY created_at DESC').all(student.id);
  const results = db.prepare('SELECT * FROM results WHERE student_id = ? ORDER BY created_at DESC').all(student.id);
  const courses = db.prepare(`
    SELECT c.id, c.title, c.subject, u.name as teacher_name FROM course_enrollments ce
    JOIN courses c ON ce.course_id = c.id JOIN teachers t ON c.teacher_id = t.id JOIN users u ON t.user_id = u.id
    WHERE ce.student_id = ? ORDER BY c.title
  `).all(student.id);
  const tuition = db.prepare('SELECT * FROM student_tuition WHERE student_id = ? ORDER BY period DESC, created_at DESC').all(student.id);
  const contacts = db.prepare('SELECT * FROM student_contacts WHERE student_id = ? ORDER BY created_at ASC').all(student.id);
  res.json({ ...student, ...user, documents, results, courses, tuition, contacts });
});

router.patch('/students/:studentId', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const student = getStudentInEstablishment(req.params.studentId, estId);
  if (!student) return res.status(404).json({ error: 'Élève introuvable dans cet établissement' });
  const studentFields = ['level', 'class_name', 'matricule', 'parent_name', 'parent_job', 'parent_contact', 'parent_address'];
  const sUpdates = []; const sValues = [];
  for (const f of studentFields) { if (req.body[f] !== undefined) { sUpdates.push(`${f} = ?`); sValues.push(req.body[f]); } }
  if (sUpdates.length) { sValues.push(student.id); db.prepare(`UPDATE students SET ${sUpdates.join(', ')} WHERE id = ?`).run(...sValues); }
  const userFields = ['name', 'phone'];
  const uUpdates = []; const uValues = [];
  for (const f of userFields) { if (req.body[f] !== undefined) { uUpdates.push(`${f} = ?`); uValues.push(req.body[f]); } }
  if (uUpdates.length) { uValues.push(student.user_id); db.prepare(`UPDATE users SET ${uUpdates.join(', ')} WHERE id = ?`).run(...uValues); }
  res.json({ ok: true });
});

router.post('/students/:studentId/photo', upload.single('file'), (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const student = getStudentInEstablishment(req.params.studentId, estId);
  if (!student) return res.status(404).json({ error: 'Élève introuvable dans cet établissement' });
  if (!req.file) return res.status(400).json({ error: 'Aucune image envoyée' });
  const avatarUrl = `/uploads/${req.file.filename}`;
  db.prepare('UPDATE users SET avatar_url = ? WHERE id = ?').run(avatarUrl, student.user_id);
  res.json({ avatar_url: avatarUrl });
});

// --- Parents / tuteurs (plusieurs contacts possibles par élève) ---
router.get('/students/:studentId/contacts', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const student = getStudentInEstablishment(req.params.studentId, estId);
  if (!student) return res.status(404).json({ error: 'Élève introuvable dans cet établissement' });
  res.json(db.prepare('SELECT * FROM student_contacts WHERE student_id = ? ORDER BY created_at ASC').all(student.id));
});

router.post('/students/:studentId/contacts', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const student = getStudentInEstablishment(req.params.studentId, estId);
  if (!student) return res.status(404).json({ error: 'Élève introuvable dans cet établissement' });
  const { relation, name, job, contact, address } = req.body;
  const contactId = id();
  db.prepare('INSERT INTO student_contacts (id, student_id, relation, name, job, contact, address) VALUES (?,?,?,?,?,?,?)')
    .run(contactId, student.id, relation || null, name || null, job || null, contact || null, address || null);
  res.status(201).json(db.prepare('SELECT * FROM student_contacts WHERE id = ?').get(contactId));
});

router.patch('/students/contacts/:contactId', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const contact = db.prepare(`
    SELECT sc.* FROM student_contacts sc JOIN students s ON sc.student_id = s.id
    WHERE sc.id = ? AND s.establishment_id = ?
  `).get(req.params.contactId, estId);
  if (!contact) return res.status(404).json({ error: 'Contact introuvable' });
  const fields = ['relation', 'name', 'job', 'contact', 'address'];
  const updates = []; const values = [];
  for (const f of fields) { if (req.body[f] !== undefined) { updates.push(`${f} = ?`); values.push(req.body[f]); } }
  if (updates.length) { values.push(req.params.contactId); db.prepare(`UPDATE student_contacts SET ${updates.join(', ')} WHERE id = ?`).run(...values); }
  res.json(db.prepare('SELECT * FROM student_contacts WHERE id = ?').get(req.params.contactId));
});

router.delete('/students/contacts/:contactId', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const contact = db.prepare(`
    SELECT sc.* FROM student_contacts sc JOIN students s ON sc.student_id = s.id
    WHERE sc.id = ? AND s.establishment_id = ?
  `).get(req.params.contactId, estId);
  if (!contact) return res.status(404).json({ error: 'Contact introuvable' });
  db.prepare('DELETE FROM student_contacts WHERE id = ?').run(req.params.contactId);
  res.json({ ok: true });
});

router.get('/students/:studentId/documents', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const student = getStudentInEstablishment(req.params.studentId, estId);
  if (!student) return res.status(404).json({ error: 'Élève introuvable dans cet établissement' });
  res.json(db.prepare('SELECT * FROM student_documents WHERE student_id = ? ORDER BY created_at DESC').all(student.id));
});

router.post('/students/:studentId/documents', upload.single('file'), (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const student = getStudentInEstablishment(req.params.studentId, estId);
  if (!student) return res.status(404).json({ error: 'Élève introuvable dans cet établissement' });
  if (!req.file) return res.status(400).json({ error: 'Aucun fichier envoyé' });
  const docId = id();
  const filePath = `/uploads/${req.file.filename}`;
  const fileType = path.extname(req.file.originalname).slice(1);
  const title = req.body.title || req.file.originalname;
  db.prepare('INSERT INTO student_documents (id, student_id, uploaded_by, title, file_path, file_type) VALUES (?,?,?,?,?,?)')
    .run(docId, student.id, req.user.id, title, filePath, fileType);
  res.status(201).json(db.prepare('SELECT * FROM student_documents WHERE id = ?').get(docId));
});

router.delete('/students/documents/:docId', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const doc = db.prepare(`
    SELECT sd.* FROM student_documents sd JOIN students s ON sd.student_id = s.id
    WHERE sd.id = ? AND s.establishment_id = ?
  `).get(req.params.docId, estId);
  if (!doc) return res.status(404).json({ error: 'Document introuvable' });
  db.prepare('DELETE FROM student_documents WHERE id = ?').run(req.params.docId);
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

const VALID_PERIOD_TYPES = ['trimestriel', 'mensuel', 'global'];

router.post('/results', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const { student_id, subject, grade, max_grade, period, period_type, comment, course_id } = req.body;
  if (!student_id || !subject || grade === undefined) return res.status(400).json({ error: 'Champs requis manquants' });
  const student = db.prepare('SELECT * FROM students WHERE id = ? AND establishment_id = ?').get(student_id, estId);
  if (!student) return res.status(404).json({ error: 'Élève introuvable dans cet établissement' });
  const pType = VALID_PERIOD_TYPES.includes(period_type) ? period_type : 'trimestriel';
  const resultId = id();
  db.prepare(`INSERT INTO results (id, student_id, establishment_id, course_id, subject, grade, max_grade, period, period_type, comment) VALUES (?,?,?,?,?,?,?,?,?,?)`)
    .run(resultId, student_id, estId, course_id || null, subject, grade, max_grade || 20, period || null, pType, comment || null);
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

// --- Matières connues de l'établissement (pour les menus déroulants) ---
router.get('/subjects', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const rows = db.prepare(`
    SELECT DISTINCT subject FROM (
      SELECT te.subject as subject FROM teacher_establishments te WHERE te.establishment_id = ?
      UNION
      SELECT c.subject as subject FROM courses c WHERE c.establishment_id = ?
      UNION
      SELECT r.subject as subject FROM results r WHERE r.establishment_id = ?
    ) WHERE subject IS NOT NULL AND subject != '' ORDER BY subject
  `).all(estId, estId, estId);
  res.json(rows.map((r) => r.subject));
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
  db.prepare('INSERT INTO announcements (id, establishment_id, title, body) VALUES (?,?,?,?)')
    .run(annId, estId, title, sanitizeAnnouncementBody(body));
  res.status(201).json(db.prepare('SELECT * FROM announcements WHERE id = ?').get(annId));
});

router.patch('/announcements/:annId', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const ann = db.prepare('SELECT * FROM announcements WHERE id = ? AND establishment_id = ?').get(req.params.annId, estId);
  if (!ann) return res.status(404).json({ error: 'Annonce introuvable' });
  const { title, body } = req.body;
  db.prepare('UPDATE announcements SET title = ?, body = ? WHERE id = ?')
    .run(title ?? ann.title, body !== undefined ? sanitizeAnnouncementBody(body) : ann.body, ann.id);
  res.json(db.prepare('SELECT * FROM announcements WHERE id = ?').get(ann.id));
});

router.delete('/announcements/:annId', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const ann = db.prepare('SELECT * FROM announcements WHERE id = ? AND establishment_id = ?').get(req.params.annId, estId);
  if (!ann) return res.status(404).json({ error: 'Annonce introuvable' });
  db.prepare('DELETE FROM announcements WHERE id = ?').run(ann.id);
  res.json({ ok: true });
});

router.post('/announcements/upload-image', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Fichier requis' });
  res.status(201).json({ url: `/uploads/${req.file.filename}` });
});

// ============ Comptabilité ============

// --- Paie professeurs ---
router.get('/payroll', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const rows = db.prepare(`
    SELECT p.*, u.name as teacher_name FROM teacher_payroll p
    JOIN teachers t ON p.teacher_id = t.id JOIN users u ON t.user_id = u.id
    WHERE p.establishment_id = ? ORDER BY p.period DESC, u.name
  `).all(estId);
  res.json(rows);
});

router.post('/payroll', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const { teacher_id, period, amount, status, notes } = req.body;
  if (!teacher_id || !period || amount === undefined) return res.status(400).json({ error: 'Champs requis manquants' });
  const attached = db.prepare('SELECT 1 FROM teacher_establishments WHERE teacher_id = ? AND establishment_id = ?').get(teacher_id, estId);
  if (!attached) return res.status(404).json({ error: 'Professeur non rattaché à cet établissement' });
  const payId = id();
  const st = status === 'paid' ? 'paid' : 'pending';
  db.prepare(`INSERT INTO teacher_payroll (id, teacher_id, establishment_id, period, amount, status, paid_at, notes) VALUES (?,?,?,?,?,?,?,?)`)
    .run(payId, teacher_id, estId, period, amount, st, st === 'paid' ? new Date().toISOString() : null, notes || null);
  res.status(201).json(db.prepare('SELECT * FROM teacher_payroll WHERE id = ?').get(payId));
});

router.patch('/payroll/:id', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const row = db.prepare('SELECT * FROM teacher_payroll WHERE id = ? AND establishment_id = ?').get(req.params.id, estId);
  if (!row) return res.status(404).json({ error: 'Entrée introuvable' });
  const { status, amount, notes } = req.body;
  const updates = []; const values = [];
  if (amount !== undefined) { updates.push('amount = ?'); values.push(amount); }
  if (notes !== undefined) { updates.push('notes = ?'); values.push(notes); }
  if (status !== undefined) {
    updates.push('status = ?'); values.push(status);
    updates.push('paid_at = ?'); values.push(status === 'paid' ? new Date().toISOString() : null);
  }
  if (updates.length) { values.push(req.params.id); db.prepare(`UPDATE teacher_payroll SET ${updates.join(', ')} WHERE id = ?`).run(...values); }
  res.json(db.prepare('SELECT * FROM teacher_payroll WHERE id = ?').get(req.params.id));
});

router.delete('/payroll/:id', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  db.prepare('DELETE FROM teacher_payroll WHERE id = ? AND establishment_id = ?').run(req.params.id, estId);
  res.json({ ok: true });
});

// --- Emploi du temps professeurs ---
router.get('/schedule', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const order = "CASE sc.day_of_week WHEN 'Lundi' THEN 1 WHEN 'Mardi' THEN 2 WHEN 'Mercredi' THEN 3 WHEN 'Jeudi' THEN 4 WHEN 'Vendredi' THEN 5 WHEN 'Samedi' THEN 6 ELSE 7 END";
  const rows = db.prepare(`
    SELECT sc.*, u.name as teacher_name FROM teacher_schedule sc
    JOIN teachers t ON sc.teacher_id = t.id JOIN users u ON t.user_id = u.id
    WHERE sc.establishment_id = ? ORDER BY ${order}, sc.start_time
  `).all(estId);
  res.json(rows);
});

router.post('/schedule', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const { teacher_id, day_of_week, start_time, end_time, subject, class_name } = req.body;
  if (!teacher_id || !day_of_week || !start_time || !end_time) return res.status(400).json({ error: 'Champs requis manquants' });
  const attached = db.prepare('SELECT 1 FROM teacher_establishments WHERE teacher_id = ? AND establishment_id = ?').get(teacher_id, estId);
  if (!attached) return res.status(404).json({ error: 'Professeur non rattaché à cet établissement' });
  const schedId = id();
  db.prepare(`INSERT INTO teacher_schedule (id, teacher_id, establishment_id, day_of_week, start_time, end_time, subject, class_name) VALUES (?,?,?,?,?,?,?,?)`)
    .run(schedId, teacher_id, estId, day_of_week, start_time, end_time, subject || null, class_name || null);
  res.status(201).json(db.prepare('SELECT * FROM teacher_schedule WHERE id = ?').get(schedId));
});

router.delete('/schedule/:id', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  db.prepare('DELETE FROM teacher_schedule WHERE id = ? AND establishment_id = ?').run(req.params.id, estId);
  res.json({ ok: true });
});

// --- Écolage élèves ---
function computeTuitionStatus(amountDue, amountPaid) {
  if (amountPaid <= 0) return 'unpaid';
  if (amountPaid >= amountDue) return 'paid';
  return 'partial';
}

router.get('/tuition', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const rows = db.prepare(`
    SELECT tu.*, u.name as student_name FROM student_tuition tu
    JOIN students s ON tu.student_id = s.id JOIN users u ON s.user_id = u.id
    WHERE tu.establishment_id = ? ORDER BY tu.period DESC, u.name
  `).all(estId);
  res.json(rows);
});

router.post('/tuition', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const { student_id, period, amount_due, due_date, notes } = req.body;
  if (!student_id || !period || amount_due === undefined) return res.status(400).json({ error: 'Champs requis manquants' });
  const student = getStudentInEstablishment(student_id, estId);
  if (!student) return res.status(404).json({ error: 'Élève introuvable dans cet établissement' });
  const tId = id();
  db.prepare(`INSERT INTO student_tuition (id, student_id, establishment_id, period, amount_due, amount_paid, due_date, status, notes) VALUES (?,?,?,?,?,0,?,?,?)`)
    .run(tId, student_id, estId, period, amount_due, due_date || null, 'unpaid', notes || null);
  res.status(201).json(db.prepare('SELECT * FROM student_tuition WHERE id = ?').get(tId));
});

router.patch('/tuition/:id', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const row = db.prepare('SELECT * FROM student_tuition WHERE id = ? AND establishment_id = ?').get(req.params.id, estId);
  if (!row) return res.status(404).json({ error: 'Entrée introuvable' });
  const { amount_paid, amount_due, notes } = req.body;
  const newPaid = amount_paid !== undefined ? Number(amount_paid) : row.amount_paid;
  const newDue = amount_due !== undefined ? Number(amount_due) : row.amount_due;
  const status = computeTuitionStatus(newDue, newPaid);
  db.prepare('UPDATE student_tuition SET amount_paid = ?, amount_due = ?, status = ?, paid_at = ?, notes = ? WHERE id = ?')
    .run(newPaid, newDue, status, newPaid > 0 ? new Date().toISOString() : null, notes !== undefined ? notes : row.notes, req.params.id);
  res.json(db.prepare('SELECT * FROM student_tuition WHERE id = ?').get(req.params.id));
});

router.delete('/tuition/:id', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  db.prepare('DELETE FROM student_tuition WHERE id = ? AND establishment_id = ?').run(req.params.id, estId);
  res.json({ ok: true });
});

// --- Autres charges ---
router.get('/expenses', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  res.json(db.prepare('SELECT * FROM expenses WHERE establishment_id = ? ORDER BY spent_at DESC, created_at DESC').all(estId));
});

router.post('/expenses', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const { category, label, amount, spent_at } = req.body;
  if (!label || amount === undefined) return res.status(400).json({ error: 'Champs requis manquants' });
  const expId = id();
  db.prepare('INSERT INTO expenses (id, establishment_id, category, label, amount, spent_at) VALUES (?,?,?,?,?,?)')
    .run(expId, estId, category || 'autre', label, amount, spent_at || new Date().toISOString().slice(0, 10));
  res.status(201).json(db.prepare('SELECT * FROM expenses WHERE id = ?').get(expId));
});

router.delete('/expenses/:id', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  db.prepare('DELETE FROM expenses WHERE id = ? AND establishment_id = ?').run(req.params.id, estId);
  res.json({ ok: true });
});

// --- Tableau de bord financier (charge / revenu global) ---
router.get('/finance', (req, res) => {
  const estId = establishmentIdForUser(req.user.id);
  const revenue = db.prepare('SELECT COALESCE(SUM(amount_paid),0) as total FROM student_tuition WHERE establishment_id = ?').get(estId).total;
  const tuitionDue = db.prepare('SELECT COALESCE(SUM(amount_due),0) as total FROM student_tuition WHERE establishment_id = ?').get(estId).total;
  const payrollPaid = db.prepare("SELECT COALESCE(SUM(amount),0) as total FROM teacher_payroll WHERE establishment_id = ? AND status='paid'").get(estId).total;
  const payrollPending = db.prepare("SELECT COALESCE(SUM(amount),0) as total FROM teacher_payroll WHERE establishment_id = ? AND status='pending'").get(estId).total;
  const otherExpenses = db.prepare('SELECT COALESCE(SUM(amount),0) as total FROM expenses WHERE establishment_id = ?').get(estId).total;
  const totalCharges = payrollPaid + otherExpenses;
  const balance = revenue - totalCharges;
  const revenueByMonth = db.prepare(`
    SELECT substr(paid_at,1,7) as month, SUM(amount_paid) as total FROM student_tuition
    WHERE establishment_id = ? AND paid_at IS NOT NULL GROUP BY month ORDER BY month
  `).all(estId);
  const chargesByMonth = db.prepare(`
    SELECT month, SUM(total) as total FROM (
      SELECT substr(paid_at,1,7) as month, amount as total FROM teacher_payroll WHERE establishment_id = ? AND status='paid' AND paid_at IS NOT NULL
      UNION ALL
      SELECT substr(spent_at,1,7) as month, amount as total FROM expenses WHERE establishment_id = ? AND spent_at IS NOT NULL
    ) GROUP BY month ORDER BY month
  `).all(estId, estId);
  res.json({
    revenue, tuitionDue, tuitionOutstanding: Math.max(0, tuitionDue - revenue),
    payrollPaid, payrollPending, otherExpenses, totalCharges, balance,
    revenueByMonth, chargesByMonth,
  });
});

module.exports = router;
