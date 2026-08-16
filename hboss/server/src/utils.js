const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');

function id() {
  return uuidv4();
}

function roomCode() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

// Readable temporary password for accounts an establishment creates on a
// teacher's behalf (login "attribué" by the establishment) — avoids visually
// ambiguous characters (0/O, 1/l/I) since it may be read aloud or copied by hand.
function generateTempPassword() {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < 10; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

// Configurable upload directory so it can point at a mounted persistent
// volume in production (e.g. Railway) instead of the container's local,
// ephemeral disk.
const UPLOADS_DIR = process.env.UPLOADS_PATH || path.join(__dirname, 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

module.exports = { id, roomCode, UPLOADS_DIR, generateTempPassword };
