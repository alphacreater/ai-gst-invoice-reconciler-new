// Demo users. Passwords are bcrypt hashes, created at startup (never stored
// in plain text). In Mongo mode users are also saved to the User collection;
// otherwise they live in memory for the demo. Demo logins (see README):
//   admin@reconciler.in / admin1234  (Admin)
//   ca@reconciler.in    / ca1234     (CA)
//   demo@reconciler.in  / demo1234   (Trader)
const bcrypt = require('bcryptjs');
const { isMongoConnected } = require('../config/db');
const { User } = require('../models');

const SEED_USERS = [
  { name: 'Admin User', email: 'admin@reconciler.in', password: 'admin1234', role: 'Admin' },
  { name: 'CA Priya', email: 'ca@reconciler.in', password: 'ca1234', role: 'CA' },
  { name: 'Demo Trader', email: 'demo@reconciler.in', password: 'demo1234', role: 'Trader' },
];

let memoryUsers = [];
let initialised = false;

async function initUsers() {
  if (initialised) return;
  initialised = true;
  memoryUsers = SEED_USERS.map((u) => ({
    name: u.name, email: u.email, role: u.role,
    passwordHash: bcrypt.hashSync(u.password, 10),
  }));
  if (isMongoConnected()) {
    for (const u of memoryUsers) {
      await User.updateOne({ email: u.email }, { $setOnInsert: u }, { upsert: true });
    }
  }
}

async function findUserByEmail(email) {
  await initUsers();
  const lower = String(email || '').toLowerCase();
  if (isMongoConnected()) {
    const u = await User.findOne({ email: lower }).lean();
    if (u) return u;
  }
  return memoryUsers.find((u) => u.email === lower) || null;
}

async function createUser({ name, email, password, role }) {
  await initUsers();
  const lower = String(email).toLowerCase();
  if (await findUserByEmail(lower)) {
    const err = new Error('A user with this email already exists.');
    err.status = 409; throw err;
  }
  const user = { name, email: lower, role: role || 'Trader', passwordHash: bcrypt.hashSync(password, 10) };
  memoryUsers.push(user);
  if (isMongoConnected()) await User.create(user);
  return { name: user.name, email: user.email, role: user.role };
}

function verifyPassword(user, password) {
  return bcrypt.compareSync(password, user.passwordHash);
}

function publicUser(user) {
  return { name: user.name, email: user.email, role: user.role };
}

module.exports = { initUsers, findUserByEmail, createUser, verifyPassword, publicUser };
