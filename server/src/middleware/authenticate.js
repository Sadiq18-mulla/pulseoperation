import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import User from '../models/User.js'
import { env } from '../config/env.js'
import { authCookieName } from '../utils/authCookie.js'
import { isDatabaseReady } from './databaseReady.js'

export async function authenticate(req, res, next) {
  const token = req.cookies?.[authCookieName]
  if (!token) {
    return res.status(401).json({ error: { message: 'Authentication required' } })
  }

  let payload
  try {
    payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] })
  } catch {
    return res.status(401).json({ error: { message: 'Invalid or expired session' } })
  }

  if (
    typeof payload !== 'object' ||
    typeof payload.sub !== 'string' ||
    !mongoose.isValidObjectId(payload.sub)
  ) {
    return res.status(401).json({ error: { message: 'Invalid or expired session' } })
  }

  if (!isDatabaseReady()) {
    return res.status(503).json({ error: { message: 'Database unavailable' } })
  }

  try {
    const user = await User.findById(payload.sub)
    if (!user) {
      return res.status(401).json({ error: { message: 'Invalid or expired session' } })
    }

    req.user = user
    return next()
  } catch (error) {
    return next(error)
  }
}
