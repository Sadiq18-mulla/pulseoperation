import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import { env } from '../config/env.js'
import { clearAuthCookie, setAuthCookie } from '../utils/authCookie.js'

function createToken(user) {
  return jwt.sign(
    { sub: user._id.toString() },
    env.jwtSecret,
    { algorithm: 'HS256', expiresIn: '15m' },
  )
}

export async function register(req, res) {
  const user = new User({
    name: req.body.name,
    email: req.body.email,
    password: req.body.password,
  })
  await user.save()

  setAuthCookie(res, createToken(user))
  return res.status(201).json({ user })
}

export async function login(req, res) {
  const user = await User.findOne({ email: req.body.email }).select('+password')
  if (!user || !(await user.comparePassword(req.body.password))) {
    return res.status(401).json({ error: { message: 'Invalid email or password' } })
  }

  setAuthCookie(res, createToken(user))
  return res.status(200).json({ user })
}

export async function logout(_req, res) {
  clearAuthCookie(res)
  return res.status(204).end()
}

export function currentUser(req, res) {
  return res.status(200).json({ user: req.user })
}
