const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const registrationFields = new Set(['name', 'email', 'password'])
const loginFields = new Set(['email', 'password'])

function validateBody(fields, validate) {
  return (req, res, next) => {
    const body = req.body
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return res.status(400).json({ error: { message: 'A JSON object is required' } })
    }

    if (Object.keys(body).some((field) => !fields.has(field))) {
      return res.status(400).json({ error: { message: 'Request contains unsupported fields' } })
    }

    const error = validate(body)
    if (error) {
      return res.status(400).json({ error: { message: error } })
    }

    if (typeof body.email === 'string') {
      body.email = body.email.trim().toLowerCase()
    }
    if (typeof body.name === 'string') {
      body.name = body.name.trim()
    }

    return next()
  }
}

function validateCredentials(body, needsName) {
  if (needsName && (typeof body.name !== 'string' || body.name.trim().length < 2 || body.name.trim().length > 100)) {
    return 'Name must be between 2 and 100 characters'
  }
  if (typeof body.email !== 'string' || !emailPattern.test(body.email.trim()) || body.email.length > 254) {
    return 'A valid email is required'
  }
  if (typeof body.password !== 'string' || body.password.length < 8) {
    return 'Password must be at least 8 characters'
  }
  if (Buffer.byteLength(body.password, 'utf8') > 72) {
    return 'Password cannot exceed 72 UTF-8 bytes'
  }
  return null
}

export const validateRegistration = validateBody(
  registrationFields,
  (body) => validateCredentials(body, true),
)

export const validateLogin = validateBody(
  loginFields,
  (body) => validateCredentials(body, false),
)
