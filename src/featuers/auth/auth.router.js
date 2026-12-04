import { randomUUID } from 'node:crypto';
import { Router } from "express";
import { registerSchema, loginSchema } from './auth.schemas.js';
import { createUser, findUserByEmail, findUserById, verifyPassword, revokeAllUserSessions } from "./auth.db.service.js";
import { requireAuth } from "./auth.middleware.js";

const router = Router();

// POST auth/register
router.post('/register', async (req, res) => {
    const parsed = registerSchema.parse(req.body);

    const existing = await findUserByEmail(parsed.email);
    if (existing) {
        const error = new Error('Email already in use');
        error.statusCode = 409;
        throw error;
    }

    try {
        const user = await createUser(parsed);
        res.status(201).json({
            user:{
                id: user.id,
                name: user.name,
                email: user.email
            }
        });
    } catch (err) {
        if (err.code === '23505') {
            // Unique violation — email already exists
            const error = new Error('Email already in use');
            error.statusCode = 409;
            throw error; 
        }
        throw err;
    }
    
});

export function createLoginHandler({
  findUserByEmail: lookupUserByEmail = findUserByEmail,
  verifyPassword: checkPassword = verifyPassword,
} = {}) {
  return async (req, res, next) => {
    const parsed = loginSchema.parse(req.body);

    const user = await lookupUserByEmail(parsed.email);
    if (!user) {
      const error = new Error('Invalid credentials');
      error.statusCode = 401;
      throw error; // Express 5 auto-forwards
    }

    const valid = await checkPassword(parsed.password, user.password_hash);
    if (!valid) {
      const error = new Error('Invalid credentials');
      error.statusCode = 401;
      throw error;
    }

    req.session.regenerate((err) => {
      if (err) {
        err.statusCode = 500;
        return next(err);
      }

      req.session.csrfToken = randomUUID();
      req.session.userId = user.id;

      // Persist before responding so the client never sees a 200
      // for a session that wasn't actually saved.
      req.session.save((saveErr) => {
        if (saveErr) {
          saveErr.statusCode = 500;
          return next(saveErr);
        }
        res.json({
          user: { id: user.id, email: user.email, name: user.name },
        });
      });
    });
  };
}

// POST auth/login
router.post('/login', createLoginHandler());

// POST /logout
router.post('/logout', (req, res, next) => {
    req.session.destroy((err) => {
        if (err) {
        const e = new Error('Logout failed');
        e.statusCode = 500;
        return next(e);
        }
        res.clearCookie(process.env.SESSION_COOKIE_NAME || 'roadmap_session');
        res.json({ ok: true });
    });
});

// POST /auth/logout-all
router.post('/logout-all', requireAuth, async (req, res) => {
  await revokeAllUserSessions(req.session.userId);
  res.json({ ok: true, message: 'All sessions revoked' });
});

// GET auth/me
export function createMeHandler({
  findUserById: lookupUserById = findUserById,
} = {}) {
  return async (req, res) => {
    const user = await lookupUserById(req.session.userId);
    if (!user) {
      const err = new Error('User not found');
      err.statusCode = 404;
      throw err;
    }
    res.json({ user, csrfToken: req.session.csrfToken });
  };
}

router.get('/me', requireAuth, createMeHandler());

export default router;