import passport from 'passport';
import { Strategy as LocalStrategy } from 'passport-local';
import bcrypt from 'bcrypt';

const users = new Map();

export async function createUser({ email, username, password }) {
  const id = String(Date.now());
  const passwordHash = await bcrypt.hash(password, 10);
  const user = { id, email, username, passwordHash };
  users.set(email, user);
  return { id, email, username };
}

export function findUserByEmail(email) {
  return users.get(email) || null;
}

export function findUserById(id) {
  for (const u of users.values()) {
    if (u.id === id) return u;
  }
  return null;
}

passport.use(new LocalStrategy(
  { usernameField: 'email', passwordField: 'password' },
  async (email, password, done) => {
    try {
      const user = findUserByEmail(email);
      if (!user) return done(null, false, { message: 'Користувача не знайдено' });
      const ok = await bcrypt.compare(password, user.passwordHash);
      if (!ok) return done(null, false, { message: 'Невірний пароль' });
      return done(null, { id: user.id, email: user.email, username: user.username });
    } catch (e) {
      return done(e);
    }
  }
));

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser((id, done) => {
  const u = findUserById(id);
  if (!u) return done(null, false);
  done(null, { id: u.id, email: u.email, username: u.username });
});

export default passport;
