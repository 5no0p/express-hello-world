import express from 'express'
import healthRouter from './featuers/health/health.router.js'
import authRouter from './featuers/auth/auth.router.js';

const app = express()

app.use(express.json())

app.use('/health', healthRouter)
app.use('/auth', authRouter);

app.use((err, req, res, next) => {
    const status = err.statusCode || (err.name === 'ZodError' ? 400 : 500);
    const message = err.name == 'ZodError' ? 'Validation faild' : err.message;
    if (status >= 500) console.error(err);
    res.status(status).json({error: message, details: err.details || undefined})
})

export default app