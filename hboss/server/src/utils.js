const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');

function id() {
  return uuidv4();
}

function roomCode() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

// Configurable upload directory so it can point at a mounted persistent
// volume in production (e.g. Railway) instead of the container's local,
// ephemeral disk.
const UPLOADS_DIR = process.env.UPLOADS_PATH || path.join(__dirname, 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

module.exports = { id, roomCode, UPLOADS_DIR };
