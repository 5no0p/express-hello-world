import crypto from 'node:crypto';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// Ensures req.session.csrfToken exists (generates once, then stays)
export function ensureCsrfToken(req, res, next) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }
  next();
}

// Rejects state-changing requests whose X-CSRF-Token header
// does not match the token stored in the session.
export function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();

  const supplied = req.headers['x-csrf-token'];
  const expected = req.session?.csrfToken;

  if (!supplied || !expected || !timingSafeEqual(supplied, expected)) {
    const err = new Error('Invalid or missing CSRF token');
    err.statusCode = 403;
    return next(err);
  }
  next();
}

function timingSafeEqual(a, b) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}