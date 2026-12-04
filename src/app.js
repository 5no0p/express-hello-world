import express from 'express'
import session from 'cookie-session'
import healthRouter from './featuers/health/health.router.js'
import authRouter from './featuers/auth/auth.router.js';
import csrfRouter from './featuers/auth/csrf.router.js'
import { ensureCsrfToken, csrfProtection } from './featuers/auth/csrf.middleware.js';

const app = express()

app.use(express.json())

const keys = (process.env.SESSION_KEYS || '').split(',').filter(Boolean);
if (keys.length === 0) {
    throw new Error('SESSION_KEYS must be set (comma-separated)');
}

app.use(session({
    name: process.env.SESSION_COOKIE_NAME || 'express_session',
    keys,
    maxAge: 24 * 60 * 60 * 1000,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax'
}))
app.use(ensureCsrfToken)
app.use(csrfProtection)
app.use('/health', healthRouter)
app.use('/auth', csrfRouter)
app.use('/auth', authRouter);

app.use((err, req, res, next) => {
    const status = err.statusCode || (err.name === 'ZodError' ? 400 : 500);
    const message = err.name == 'ZodError' ? 'Validation faild' : err.message;
    if (status >= 500) console.error(err);
    res.status(status).json({error: message, details: err.details || undefined})
})

export default app