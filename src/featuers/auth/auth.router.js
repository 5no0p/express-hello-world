import { Router } from "express";
import jwt from 'jsonwebtoken';
import { registerSchema, loginSchema } from './auth.schemas.js';
import { createUser, findUserByEmail, verifyPassword } from "./auth.db.service.js";
import { authanticate } from "./auth.middleware.js";

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '15m';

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

// POST auth/login
router.post('/login', async (req, res) => {
    const parsed = loginSchema.parse(req.body);

    const user = await findUserByEmail(parsed.email);
    if (!user){
        const error = new Error('Invalid credentials');
        error.statusCode = 401;
        throw error;
    }

    const valid = await verifyPassword(parsed.password, user.password);
    if (!valid){
        const error = new Error('Invalid credentials');
        error.statusCode = 401;
        throw error;
    }

    const token = jwt.sign(
        {
            sub: user.id,
            email: user.email,
        },
        JWT_SECRET,
        {
            expiresIn: JWT_EXPIRES_IN,
            algorithm: 'HS256'
        }
    );
    res.json({ token });
});

// GET auth/me
router.get('/me', authanticate, (req, res) => {
    res.json({
        user: req.user
    });
});

export default router;