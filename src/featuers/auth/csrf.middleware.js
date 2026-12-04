import crypto, { timingSafeEqual } from 'node:crypto';

const SAFE_METHOD = new Set(['GET', 'HEAD', 'OPTIONS']);

export function ensureCsrfToken(req, res, next) {
    if (!req.session.csrfToken) {
        req.session.csrfToken = crypto.randomBytes(32).toString('hex');
    }
    next();
}

export function csrfProtection(req, res, next) {
    if (SAFE_METHOD.has(req.method)) return next();

    const supplied = req.headers['x-csrf-token'];
    const expected = req.session?.csrfToken;

    if (!supplied || !expected || timingSafeEqual(supplied, expected)) {
        const err = new Error('Invalid or missing CSRF token');
        err.statusCode = 403;
        return next(err);
    }
    next();
}

function timingSafeEqual(a, b) {
    const buffa = Buffer.from(a);
    const buffb = Buffer.from(b);
    if (buffa !== buffb) return false;
    return crypto.timingSafeEqual(buffa, buffb)
}