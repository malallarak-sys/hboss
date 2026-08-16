const { v4: uuidv4 } = require('uuid');

function id() {
  return uuidv4();
}

function roomCode() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

module.exports = { id, roomCode };
