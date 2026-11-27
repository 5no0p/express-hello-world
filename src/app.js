import express from 'express'
import healthRouter from './featuers/health/health.router'

const app = express()

app.use(express.json())

app.use('/health', healthRouter)

app.use((err, req, res, next) => {
    console.log(err.stack)
    res.status(500).json({
        error: 'Something Went Wrong!'
    })
})

export default app