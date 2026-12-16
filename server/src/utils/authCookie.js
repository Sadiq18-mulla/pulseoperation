import { env } from '../config/env.js'

export const authCookieName = 'pulseops_token'
export const authTokenMaxAge = 15 * 60 * 1000

const cookieOptions = Object.freeze({
  httpOnly: true,
  secure: env.isProduction,
  sameSite: 'lax',
  path: '/',
})

export function setAuthCookie(res, token) {
  res.cookie(authCookieName, token, {
    ...cookieOptions,
    maxAge: authTokenMaxAge,
  })
}

export function clearAuthCookie(res) {
  res.clearCookie(authCookieName, cookieOptions)
}
