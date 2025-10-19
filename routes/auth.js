import { Router } from 'express';
import passport from 'passport';
import { createUser, findUserByEmail } from '../config/passport.js';

const router = Router();

router.get('/login', (req, res) => {
  res.render('ejs/login.ejs', { title: 'Логін' });
});

router.post('/register', async (req, res) => {
  const { email, username, password } = (req.body || {});
  if (!email || !password) {
    return res.status(400).json({ error: 'email і password обовʼязкові' });
  }
  if (findUserByEmail(email)) {
    return res.status(409).json({ error: 'Такий email вже існує' });
  }
  const safeUser = await createUser({ email, username: username || email, password });
  return res.status(201).json({ message: 'Користувача створено', user: safeUser });
});

router.post('/login',
  passport.authenticate('local', { failWithError: true }),
  (req, res) => {
    res.json({ message: 'Увійшли', user: req.user });
  },
  (err, req, res, next) => {
    if (err) return next(err);
    res.status(401).json({ error: 'Невірні облікові дані' });
  }
);

router.post('/logout', (req, res, next) => {
  req.logout(err => {
    if (err) return next(err);
    res.clearCookie('connect.sid');
    res.json({ message: 'Вийшли' });
  });
});

router.get('/me', (req, res) => {
  if (!req.user) return res.json({ user: null });
  res.json({ user: req.user });
});

export default router;
