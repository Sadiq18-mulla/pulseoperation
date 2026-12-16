import mongoose from 'mongoose'

export function isDatabaseReady() {
  return mongoose.connection.readyState === 1
}

export function requireDatabase(_req, res, next) {
  if (!isDatabaseReady()) {
    return res.status(503).json({ error: { message: 'Database unavailable' } })
  }

  return next()
}
