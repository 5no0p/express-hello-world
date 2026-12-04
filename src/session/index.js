import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import { pool } from '../db/index.js';

const PgSession = connectPgSimple(session);

export const sessionStore = new PgSession({
    pool,
    tableName: process.env.SESSION_TABLE_NAME || 'session',
    pruneSessionInterval: 60 * 15,
});

export const sessionMiddleware = session({
    name: process.env.SESSION_COOKIE_NAME || 'express_session',
    secret: process.env.SESSION_SECRET,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
        maxAge: 24 * 60 * 60 * 1000,
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
    },
});