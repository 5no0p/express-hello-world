import { Pool } from "pg";

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 20,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMills: 5_000,
});

pool.on('error', (err) => {
    console.error('Unexpected database pool error', err);
    process.exit(1);
});

export async function query(text, params){
    const start = new Date.now();
    const res = await pool.query(text, params);
    const duration = new Date.now() - start;
    console.log('Excuted query', { text, duration, row: res.rowCount });
    return res;
}