const bcrypt = require('bcryptjs');
const db = require('./db');
const { id, roomCode } = require('./utils');

const PASSWORD = 'Password123!';

function hash(pw) { return bcrypt.hashSync(pw, 10); }

function upsertUser({ email, name, role, phone }) {
  let user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (user) return user;
  const userId = id();
  db.prepare(`INSERT INTO users (id, email, password_hash, role, name, phone, status) VALUES (?,?,?,?,?,?,?)`)
    .run(userId, email, hash(PASSWORD), role, name, phone || null, 'active');
  return db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
}

function runSeed() {
console.log('Seeding H-BOSS demo data...');

const tx = db.transaction(() => {
  // --- Admin ---
  const admin = upsertUser({ email: 'admin@hboss.app', name: 'Admin H-BOSS', role: 'admin' });

  // --- Establishment 1 ---
  const estUser = upsertUser({ email: 'etablissement@hboss.app', name: 'Lycée Étoile du Sud', role: 'establishment' });
  let est = db.prepare('SELECT * FROM establishments WHERE user_id = ?').get(estUser.id);
  if (!est) {
    const estId = id();
    db.prepare(`INSERT INTO establishments (id, user_id, name, description, address, city, phone, website, status, live_enabled)
      VALUES (?,?,?,?,?,?,?,?,?,?)`).run(
      estId, estUser.id, 'Lycée Étoile du Sud',
      'Établissement secondaire proposant un enseignement général et technique, reconnu pour ses résultats au baccalauréat.',
      '12 Lalana Rainandriamampandry', 'Antananarivo', '+261 34 00 000 01', 'https://etoile-du-sud.example.mg',
      'approved', 1
    );
    est = db.prepare('SELECT * FROM establishments WHERE id = ?').get(estId);
  }

  // --- Establishment 2 (for directory variety) ---
  const estUser2 = upsertUser({ email: 'contact@college-victoire.hboss.app', name: 'Collège La Victoire', role: 'establishment' });
  let est2 = db.prepare('SELECT * FROM establishments WHERE user_id = ?').get(estUser2.id);
  if (!est2) {
    const estId2 = id();
    db.prepare(`INSERT INTO establishments (id, user_id, name, description, address, city, phone, website, status, live_enabled)
      VALUES (?,?,?,?,?,?,?,?,?,?)`).run(
      estId2, estUser2.id, 'Collège La Victoire',
      'Collège privé mettant l\'accent sur les sciences et les langues étrangères.',
      '45 Rue de l\'Indépendance', 'Fianarantsoa', '+261 34 00 000 02', 'https://college-victoire.example.mg',
      'approved', 1
    );
    est2 = db.prepare('SELECT * FROM establishments WHERE id = ?').get(estId2);
  }

  // --- Teacher attached to establishment ---
  const teacherUser = upsertUser({ email: 'prof@hboss.app', name: 'Rakoto Andriamanana', role: 'teacher' });
  let teacher = db.prepare('SELECT * FROM teachers WHERE user_id = ?').get(teacherUser.id);
  if (!teacher) {
    const teacherId = id();
    db.prepare(`INSERT INTO teachers (id, user_id, bio, subjects, diploma, hourly_rate, independent, avg_rating, rating_count)
      VALUES (?,?,?,?,?,?,?,?,?)`).run(
      teacherId, teacherUser.id,
      'Professeur de mathématiques depuis 12 ans, spécialisé dans la préparation au baccalauréat.',
      'Mathématiques,Physique', 'Master en Mathématiques Appliquées', 15000, 0, 4.7, 12
    );
    teacher = db.prepare('SELECT * FROM teachers WHERE id = ?').get(teacherId);
  }
  const attached = db.prepare('SELECT 1 FROM teacher_establishments WHERE teacher_id = ? AND establishment_id = ?').get(teacher.id, est.id);
  if (!attached) {
    db.prepare('INSERT INTO teacher_establishments (teacher_id, establishment_id, subject) VALUES (?,?,?)').run(teacher.id, est.id, 'Mathématiques');
  }

  // --- Independent teacher (no establishment) ---
  const teacherUser2 = upsertUser({ email: 'prof.independant@hboss.app', name: 'Hanta Razafindrakoto', role: 'teacher' });
  let teacher2 = db.prepare('SELECT * FROM teachers WHERE user_id = ?').get(teacherUser2.id);
  if (!teacher2) {
    const teacherId2 = id();
    db.prepare(`INSERT INTO teachers (id, user_id, bio, subjects, diploma, hourly_rate, independent, avg_rating, rating_count)
      VALUES (?,?,?,?,?,?,?,?,?)`).run(
      teacherId2, teacherUser2.id,
      'Professeure indépendante de français et d\'anglais, cours particuliers en visio pour tous niveaux.',
      'Français,Anglais', 'Licence de Lettres Modernes', 12000, 1, 4.9, 27
    );
    teacher2 = db.prepare('SELECT * FROM teachers WHERE id = ?').get(teacherId2);
  }

  // --- Student attached to establishment ---
  const studentUser = upsertUser({ email: 'eleve@hboss.app', name: 'Fara Rasoanaivo', role: 'student' });
  let student = db.prepare('SELECT * FROM students WHERE user_id = ?').get(studentUser.id);
  if (!student) {
    const studentId = id();
    db.prepare(`INSERT INTO students (id, user_id, establishment_id, level, class_name) VALUES (?,?,?,?,?)`)
      .run(studentId, studentUser.id, est.id, 'Terminale', 'Tle S1');
    student = db.prepare('SELECT * FROM students WHERE id = ?').get(studentId);
  }

  // --- A second student (sibling) ---
  const studentUser2 = upsertUser({ email: 'eleve2@hboss.app', name: 'Njaka Rasoanaivo', role: 'student' });
  let student2 = db.prepare('SELECT * FROM students WHERE user_id = ?').get(studentUser2.id);
  if (!student2) {
    const studentId2 = id();
    db.prepare(`INSERT INTO students (id, user_id, establishment_id, level, class_name) VALUES (?,?,?,?,?)`)
      .run(studentId2, studentUser2.id, est.id, 'Seconde', '2nde B');
    student2 = db.prepare('SELECT * FROM students WHERE id = ?').get(studentId2);
  }

  // --- Parent linked to both students ---
  const parentUser = upsertUser({ email: 'parent@hboss.app', name: 'Mamy Rasoanaivo', role: 'parent' });
  let parent = db.prepare('SELECT * FROM parents WHERE user_id = ?').get(parentUser.id);
  if (!parent) {
    const parentId = id();
    db.prepare(`INSERT INTO parents (id, user_id) VALUES (?,?)`).run(parentId, parentUser.id);
    parent = db.prepare('SELECT * FROM parents WHERE id = ?').get(parentId);
  }
  for (const sid of [student.id, student2.id]) {
    const link = db.prepare('SELECT 1 FROM parent_student WHERE parent_id = ? AND student_id = ?').get(parent.id, sid);
    if (!link) db.prepare('INSERT INTO parent_student (parent_id, student_id) VALUES (?,?)').run(parent.id, sid);
  }

  // --- Courses ---
  let mathCourse = db.prepare("SELECT * FROM courses WHERE title = 'Mathématiques - Terminale S' AND teacher_id = ?").get(teacher.id);
  if (!mathCourse) {
    const courseId = id();
    db.prepare(`INSERT INTO courses (id, title, subject, type, establishment_id, teacher_id, description, level, price)
      VALUES (?,?,?,?,?,?,?,?,?)`).run(
      courseId, 'Mathématiques - Terminale S', 'Mathématiques', 'establishment', est.id, teacher.id,
      'Cours de mathématiques pour la classe de Terminale S, préparation au baccalauréat.', 'Terminale', null
    );
    mathCourse = db.prepare('SELECT * FROM courses WHERE id = ?').get(courseId);
  }

  let privateCourse = db.prepare("SELECT * FROM courses WHERE title = 'Soutien Anglais - Tous niveaux' AND teacher_id = ?").get(teacher2.id);
  if (!privateCourse) {
    const courseId = id();
    db.prepare(`INSERT INTO courses (id, title, subject, type, establishment_id, teacher_id, description, level, price)
      VALUES (?,?,?,?,?,?,?,?,?)`).run(
      courseId, 'Soutien Anglais - Tous niveaux', 'Anglais', 'private', null, teacher2.id,
      'Cours particuliers d\'anglais en visio, adaptés au niveau et aux objectifs de chaque élève.', 'Tous niveaux', 12000
    );
    privateCourse = db.prepare('SELECT * FROM courses WHERE id = ?').get(courseId);
  }

  // --- Enrollments ---
  for (const [courseId, studentId] of [[mathCourse.id, student.id], [privateCourse.id, student.id]]) {
    const already = db.prepare('SELECT 1 FROM course_enrollments WHERE course_id = ? AND student_id = ?').get(courseId, studentId);
    if (!already) db.prepare('INSERT INTO course_enrollments (id, course_id, student_id) VALUES (?,?,?)').run(id(), courseId, studentId);
  }

  // --- A support document ---
  const existingSupport = db.prepare('SELECT 1 FROM supports WHERE course_id = ?').get(mathCourse.id);
  if (!existingSupport) {
    db.prepare(`INSERT INTO supports (id, course_id, teacher_id, title, link_url, file_type) VALUES (?,?,?,?,?,?)`)
      .run(id(), mathCourse.id, teacher.id, 'Fiche de révision - Dérivées et primitives', 'https://example.com/fiche-derivees.pdf', 'link');
  }

  // --- Results ---
  const existingResults = db.prepare('SELECT COUNT(*) c FROM results WHERE student_id = ?').get(student.id).c;
  if (existingResults === 0) {
    const results = [
      ['Mathématiques', 15.5, 'Trimestre 1'],
      ['Physique-Chimie', 13, 'Trimestre 1'],
      ['Français', 12.5, 'Trimestre 1'],
      ['Anglais', 16, 'Trimestre 1'],
      ['Mathématiques', 17, 'Trimestre 2'],
    ];
    for (const [subject, grade, period] of results) {
      db.prepare(`INSERT INTO results (id, student_id, establishment_id, course_id, subject, grade, max_grade, period)
        VALUES (?,?,?,?,?,?,?,?)`).run(id(), student.id, est.id, subject === 'Mathématiques' ? mathCourse.id : null, subject, grade, 20, period);
    }
  }
  const existingResults2 = db.prepare('SELECT COUNT(*) c FROM results WHERE student_id = ?').get(student2.id).c;
  if (existingResults2 === 0) {
    const results2 = [
      ['Mathématiques', 11, 'Trimestre 1'],
      ['SVT', 14, 'Trimestre 1'],
      ['Histoire-Géographie', 12, 'Trimestre 1'],
    ];
    for (const [subject, grade, period] of results2) {
      db.prepare(`INSERT INTO results (id, student_id, establishment_id, subject, grade, max_grade, period) VALUES (?,?,?,?,?,?,?)`)
        .run(id(), student2.id, est.id, subject, grade, 20, period);
    }
  }

  // --- A scheduled live session ---
  const existingLive = db.prepare('SELECT 1 FROM live_sessions WHERE course_id = ?').get(mathCourse.id);
  if (!existingLive) {
    db.prepare(`INSERT INTO live_sessions (id, course_id, teacher_id, title, room_code, scheduled_at, status)
      VALUES (?,?,?,?,?,?,?)`).run(
      id(), mathCourse.id, teacher.id, 'Séance de révision - Dérivées', roomCode(),
      new Date(Date.now() + 3600 * 1000).toISOString(), 'scheduled'
    );
  }

  // --- An announcement ---
  const existingAnnouncement = db.prepare('SELECT 1 FROM announcements WHERE establishment_id = ?').get(est.id);
  if (!existingAnnouncement) {
    db.prepare('INSERT INTO announcements (id, establishment_id, title, body) VALUES (?,?,?,?)').run(
      id(), est.id, 'Conseil de classe - Trimestre 1',
      'Les conseils de classe du premier trimestre auront lieu la semaine prochaine. Les résultats seront disponibles sur H-BOSS dès leur validation.'
    );
  }

  // --- A review ---
  const existingReview = db.prepare('SELECT 1 FROM reviews WHERE target_type = ? AND target_id = ?').get('teacher', teacher2.id);
  if (!existingReview) {
    db.prepare('INSERT INTO reviews (id, target_type, target_id, author_id, rating, comment) VALUES (?,?,?,?,?,?)')
      .run(id(), 'teacher', teacher2.id, parentUser.id, 5, 'Excellente pédagogue, mon fils a beaucoup progressé en anglais.');
  }
});

tx();

console.log('Seed terminé. Comptes de démonstration (mot de passe: ' + PASSWORD + ') :');
console.table([
  { role: 'admin', email: 'admin@hboss.app' },
  { role: 'establishment', email: 'etablissement@hboss.app' },
  { role: 'teacher (établissement)', email: 'prof@hboss.app' },
  { role: 'teacher (indépendant)', email: 'prof.independant@hboss.app' },
  { role: 'student', email: 'eleve@hboss.app' },
  { role: 'student (fratrie)', email: 'eleve2@hboss.app' },
  { role: 'parent', email: 'parent@hboss.app' },
]);
}

if (require.main === module) {
  runSeed();
}

module.exports = { runSeed };
