const express = require('express');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { validateBody } = require('../middleware/errorHandler');
const { loginSchema, registerSchema } = require('./validation');
const { findUserByEmail, createUser, verifyPassword, publicUser, initUsers } = require('../store/users');

const router = express.Router();

function sign(user) {
  return jwt.sign({ email: user.email, name: user.name, role: user.role }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
}

router.post('/register', validateBody(registerSchema), async (req, res, next) => {
  try {
    const user = await createUser(req.body);
    res.status(201).json({ user, token: sign(user) });
  } catch (err) { next(err); }
});

router.post('/login', validateBody(loginSchema), async (req, res, next) => {
  try {
    await initUsers();
    const user = await findUserByEmail(req.body.email);
    if (!user || !verifyPassword(user, req.body.password)) {
      const err = new Error('Wrong email or password.');
      err.status = 401; throw err;
    }
    res.json({ user: publicUser(user), token: sign(user) });
  } catch (err) { next(err); }
});

router.get('/me', require('../middleware/auth').authRequired, (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
