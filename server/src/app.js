import cors from 'cors'
import cookieParser from 'cookie-parser'
import express from 'express'
import helmet from 'helmet'
import morgan from 'morgan'
import { env } from './config/env.js'
import { isDatabaseReady } from './middleware/databaseReady.js'
import authRoutes from './routes/auth.routes.js'
import taskRoutes from './routes/task.routes.js'

const app = express()

app.disable('x-powered-by')
app.use(helmet())
app.use(cors({ origin: env.clientUrl, credentials: true }))
app.use(express.json({ limit: '100kb' }))
app.use(cookieParser())
app.use(morgan('combined'))

const liveness = (_req, res) => {
  res.status(200).json({ status: 'ok' })
}

app.get('/api/health', liveness)
app.get('/api/health/live', liveness)
app.get('/api/health/ready', (_req, res) => {
  if (!isDatabaseReady()) {
    return res.status(503).json({ status: 'not_ready' })
  }

  return res.status(200).json({ status: 'ready' })
})

app.use('/api/auth', authRoutes)
app.use('/api/tasks', taskRoutes)

app.use((_req, res) => {
  res.status(404).json({ error: { message: 'Not found' } })
})

app.use((err, _req, res, _next) => {
  let status = Number.isInteger(err.status) && err.status >= 400 && err.status < 600
    ? err.status
    : 500
  let message = status === 500 ? 'Internal server error' : err.message

  if (err.code === 11000) {
    status = 409
    message = 'A record with these details already exists'
  } else if (err.name === 'ValidationError') {
    status = 400
    message = 'Invalid request data'
  } else if (err.type === 'entity.parse.failed') {
    status = 400
    message = 'Invalid JSON request body'
  }

  if (status === 500) {
    console.error('Unhandled request error')
  }

  res.status(status).json({ error: { message } })
})

export default app
