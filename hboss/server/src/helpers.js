const db = require('./db');

function establishmentIdForUser(userId) {
  const row = db.prepare('SELECT id FROM establishments WHERE user_id = ?').get(userId);
  return row ? row.id : null;
}
function teacherIdForUser(userId) {
  const row = db.prepare('SELECT id FROM teachers WHERE user_id = ?').get(userId);
  return row ? row.id : null;
}
function studentIdForUser(userId) {
  const row = db.prepare('SELECT id FROM students WHERE user_id = ?').get(userId);
  return row ? row.id : null;
}
function parentIdForUser(userId) {
  const row = db.prepare('SELECT id FROM parents WHERE user_id = ?').get(userId);
  return row ? row.id : null;
}

module.exports = { establishmentIdForUser, teacherIdForUser, studentIdForUser, parentIdForUser };
