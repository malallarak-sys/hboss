const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'data.sqlite');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

const schema = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('admin','establishment','teacher','parent','student')),
  name TEXT NOT NULL,
  phone TEXT,
  avatar_url TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS establishments (
  id TEXT PRIMARY KEY,
  user_id TEXT UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  address TEXT,
  city TEXT,
  phone TEXT,
  website TEXT,
  cover_image TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','suspended')),
  live_enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS teachers (
  id TEXT PRIMARY KEY,
  user_id TEXT UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  bio TEXT,
  subjects TEXT,
  diploma TEXT,
  hourly_rate REAL,
  independent INTEGER NOT NULL DEFAULT 0,
  avg_rating REAL DEFAULT 0,
  rating_count INTEGER DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS teacher_establishments (
  teacher_id TEXT REFERENCES teachers(id) ON DELETE CASCADE,
  establishment_id TEXT REFERENCES establishments(id) ON DELETE CASCADE,
  subject TEXT,
  PRIMARY KEY (teacher_id, establishment_id)
);

CREATE TABLE IF NOT EXISTS students (
  id TEXT PRIMARY KEY,
  user_id TEXT UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  establishment_id TEXT REFERENCES establishments(id) ON DELETE SET NULL,
  level TEXT,
  class_name TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS parents (
  id TEXT PRIMARY KEY,
  user_id TEXT UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS parent_student (
  parent_id TEXT REFERENCES parents(id) ON DELETE CASCADE,
  student_id TEXT REFERENCES students(id) ON DELETE CASCADE,
  PRIMARY KEY (parent_id, student_id)
);

CREATE TABLE IF NOT EXISTS courses (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  subject TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('establishment','private')),
  establishment_id TEXT REFERENCES establishments(id) ON DELETE SET NULL,
  teacher_id TEXT REFERENCES teachers(id) ON DELETE CASCADE,
  description TEXT,
  level TEXT,
  price REAL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS course_enrollments (
  id TEXT PRIMARY KEY,
  course_id TEXT REFERENCES courses(id) ON DELETE CASCADE,
  student_id TEXT REFERENCES students(id) ON DELETE CASCADE,
  enrolled_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(course_id, student_id)
);

CREATE TABLE IF NOT EXISTS supports (
  id TEXT PRIMARY KEY,
  course_id TEXT REFERENCES courses(id) ON DELETE CASCADE,
  teacher_id TEXT REFERENCES teachers(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  file_path TEXT,
  link_url TEXT,
  file_type TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS results (
  id TEXT PRIMARY KEY,
  student_id TEXT REFERENCES students(id) ON DELETE CASCADE,
  establishment_id TEXT REFERENCES establishments(id) ON DELETE SET NULL,
  course_id TEXT REFERENCES courses(id) ON DELETE SET NULL,
  subject TEXT NOT NULL,
  grade REAL NOT NULL,
  max_grade REAL NOT NULL DEFAULT 20,
  period TEXT,
  comment TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS live_sessions (
  id TEXT PRIMARY KEY,
  course_id TEXT REFERENCES courses(id) ON DELETE CASCADE,
  teacher_id TEXT REFERENCES teachers(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  room_code TEXT UNIQUE NOT NULL,
  scheduled_at TEXT,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled','live','ended')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  target_type TEXT NOT NULL CHECK(target_type IN ('teacher','establishment')),
  target_id TEXT NOT NULL,
  author_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY,
  establishment_id TEXT REFERENCES establishments(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS student_documents (
  id TEXT PRIMARY KEY,
  student_id TEXT REFERENCES students(id) ON DELETE CASCADE,
  uploaded_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_type TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS teacher_payroll (
  id TEXT PRIMARY KEY,
  teacher_id TEXT REFERENCES teachers(id) ON DELETE CASCADE,
  establishment_id TEXT REFERENCES establishments(id) ON DELETE CASCADE,
  period TEXT NOT NULL,
  amount REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','paid')),
  paid_at TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS teacher_schedule (
  id TEXT PRIMARY KEY,
  teacher_id TEXT REFERENCES teachers(id) ON DELETE CASCADE,
  establishment_id TEXT REFERENCES establishments(id) ON DELETE CASCADE,
  day_of_week TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  subject TEXT,
  class_name TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS student_tuition (
  id TEXT PRIMARY KEY,
  student_id TEXT REFERENCES students(id) ON DELETE CASCADE,
  establishment_id TEXT REFERENCES establishments(id) ON DELETE CASCADE,
  period TEXT NOT NULL,
  amount_due REAL NOT NULL,
  amount_paid REAL NOT NULL DEFAULT 0,
  due_date TEXT,
  paid_at TEXT,
  status TEXT NOT NULL DEFAULT 'unpaid' CHECK(status IN ('unpaid','partial','paid')),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS expenses (
  id TEXT PRIMARY KEY,
  establishment_id TEXT REFERENCES establishments(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'autre',
  label TEXT NOT NULL,
  amount REAL NOT NULL,
  spent_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS student_contacts (
  id TEXT PRIMARY KEY,
  student_id TEXT REFERENCES students(id) ON DELETE CASCADE,
  relation TEXT,
  name TEXT,
  job TEXT,
  contact TEXT,
  address TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Purchase request for a paid private course from an independent teacher.
-- No online payment gateway is wired up (consistent with student_tuition,
-- which is also recorded manually) — the teacher confirms once paid
-- offline/by mobile money/etc., which grants access via course_enrollments.
CREATE TABLE IF NOT EXISTS course_orders (
  id TEXT PRIMARY KEY,
  course_id TEXT REFERENCES courses(id) ON DELETE CASCADE,
  student_id TEXT REFERENCES students(id) ON DELETE CASCADE,
  amount REAL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','paid','cancelled')),
  payment_note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  paid_at TEXT
);
`;

db.exec(schema);

// Lightweight migration: add columns to pre-existing tables that predate them.
// CREATE TABLE IF NOT EXISTS above only covers brand-new databases, so any
// database that already had a `students` table (e.g. on a persistent volume
// from an earlier deploy) needs these columns added explicitly.
function ensureColumns(table, columns) {
  const existing = new Set(db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name));
  for (const [name, def] of Object.entries(columns)) {
    if (!existing.has(name)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${def}`);
    }
  }
}

ensureColumns('students', {
  matricule: 'TEXT',
  parent_name: 'TEXT',
  parent_job: 'TEXT',
  parent_contact: 'TEXT',
  parent_address: 'TEXT',
  registration_number: 'TEXT',
});

ensureColumns('results', {
  period_type: "TEXT NOT NULL DEFAULT 'trimestriel'",
});

ensureColumns('teachers', {
  address: 'TEXT',
  city: 'TEXT',
});

ensureColumns('establishments', {
  latitude: 'REAL',
  longitude: 'REAL',
  map_url: 'TEXT',
  gallery_images: "TEXT NOT NULL DEFAULT '[]'",
});

// Numéro d'inscription: auto-generated on enrollment, scoped per establishment
// and per calendar year (format INS-<year>-<sequence, 4 digits>). Looks at
// already-assigned numbers for that establishment/year to find the next free
// sequence, so it stays correct even if called repeatedly during a backfill.
function nextRegistrationNumber(estId, year) {
  const prefix = `INS-${year}-`;
  const rows = db.prepare(`
    SELECT registration_number FROM students WHERE establishment_id = ? AND registration_number LIKE ?
  `).all(estId, `${prefix}%`);
  let maxSeq = 0;
  for (const r of rows) {
    const m = /-(\d+)$/.exec(r.registration_number || '');
    if (m) maxSeq = Math.max(maxSeq, parseInt(m[1], 10));
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

// One-time data migration: backfill a registration number for students that
// were enrolled before this feature existed, in their original enrollment
// order, using the year they were actually registered.
const studentsMissingRegNumber = db.prepare(`
  SELECT id, establishment_id, created_at FROM students
  WHERE establishment_id IS NOT NULL AND (registration_number IS NULL OR registration_number = '')
  ORDER BY establishment_id, created_at ASC
`).all();
if (studentsMissingRegNumber.length) {
  const updateRegNumber = db.prepare('UPDATE students SET registration_number = ? WHERE id = ?');
  const tx = db.transaction((rows) => {
    for (const r of rows) {
      const year = (r.created_at || '').slice(0, 4) || new Date().getFullYear().toString();
      updateRegNumber.run(nextRegistrationNumber(r.establishment_id, year), r.id);
    }
  });
  tx(studentsMissingRegNumber);
}

// One-time data migration: the student profile used to store a single set of
// parent/tuteur fields directly on `students` (parent_name/parent_job/...).
// It now supports several contacts per student via `student_contacts`. Carry
// over any previously-entered parent info as that student's first contact,
// so nothing is lost when the new multi-contact UI ships.
const legacyParents = db.prepare(`
  SELECT id, parent_name, parent_job, parent_contact, parent_address FROM students
  WHERE parent_name IS NOT NULL
    AND id NOT IN (SELECT DISTINCT student_id FROM student_contacts)
`).all();
if (legacyParents.length) {
  const insertContact = db.prepare(`
    INSERT INTO student_contacts (id, student_id, relation, name, job, contact, address)
    VALUES (?,?,?,?,?,?,?)
  `);
  const tx = db.transaction((rows) => {
    for (const r of rows) {
      insertContact.run(uuidv4(), r.id, 'Parent', r.parent_name, r.parent_job, r.parent_contact, r.parent_address);
    }
  });
  tx(legacyParents);
}

// Exposed so routes (e.g. establishment.js on new student enrollment) can
// generate a registration number using the exact same scheme as the migration.
db.nextRegistrationNumber = nextRegistrationNumber;

module.exports = db;
