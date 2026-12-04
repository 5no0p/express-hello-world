export function requireAuth(req, res, next) {
  if (!req.session?.userId) {
    const err = new Error('Authentication required');
    err.statusCode = 401;
    return next(err);
  }
  next();
}