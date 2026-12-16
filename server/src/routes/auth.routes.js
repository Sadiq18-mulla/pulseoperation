import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import {
  currentUser,
  login,
  logout,
  register,
} from '../controllers/auth.controller.js'
import { authenticate } from '../middleware/authenticate.js'
import { validateLogin, validateRegistration } from '../middleware/validateAuth.js'
import { requireDatabase } from '../middleware/databaseReady.js'
import { env } from '../config/env.js'

const router = Router()
const asyncRoute = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next)
}
const registrationLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { message: 'Too many registration attempts' } },
})
const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { message: 'Too many login attempts' } },
})

function verifyOrigin(req, res, next) {
  if (req.get('origin') !== env.clientUrl) {
    return res.status(403).json({ error: { message: 'Origin not allowed' } })
  }
  return next()
}

router.post('/register', verifyOrigin, registrationLimit, validateRegistration, requireDatabase, asyncRoute(register))
router.post('/login', verifyOrigin, loginLimit, validateLogin, requireDatabase, asyncRoute(login))
router.post('/logout', verifyOrigin, asyncRoute(logout))
router.get('/me', authenticate, asyncRoute(currentUser))

export default router
