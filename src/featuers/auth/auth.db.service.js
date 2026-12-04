import bcrypt from 'bcrypt';
import { query } from '../../db/index.js';

export async function findUserByEmail(email) {
    const { rows } = await query(
        'SELECT id, email, password_hash, name FROM users WHERE email = $1',
        [email]
    );
    return rows[0] ?? null;
}

export async function createUser({email, password, name}) {
    const password_hash = await bcrypt.hash(password, 12);
    const { rows } = await query(
        `INSERT INTO users (email, password_hash, name)
        VALUES ($1, $2, $3)
        RETURNING id, email, name
        `,
        [email, password_hash, name]
    );
    return rows[0];
}

export async function verifyPassword(planPassword, hashedPassword) {
    return bcrypt.compare(planPassword, hashedPassword);
}

export async function findUserById(id) {        
    const { rows } = await query(
        'SELECT id, email, name FROM users WHERE id = $1',
        [id]
    );
    return rows[0] ?? null;
}

export async function revokeAllUserSessions(userId) {
  await query(`DELETE FROM "session" WHERE sess->>'userId' = $1`, [userId]);
}