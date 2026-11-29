import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET
if (!JWT_SECRET || JWT_SECRET.length < 32) {
    throw new Error('JWT_SERCTET must be set to at least 32 characters');
}

export function authanticate(req, res, next) {
    const authHeader = req.get('Authorization');

    if (!authHeader?.startsWith('Bearer ')) {
        const error = new Error('Missing or malformed token');
        error.statusCode = 401;
        return next(error);
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
        const error = new Error('Missing or malformed token');
        error.statusCode = 401;
        return next(error);
    }

    try {
        const payload = jwt.verify(token, JWT_SECRET);
        req.user = payload
        next();
    } catch (err) {
        const error = new Error('Expired or invalid token');
        error.statusCode = 401;
        next(error);
    }
}
