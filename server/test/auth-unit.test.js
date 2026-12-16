import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { test } from 'node:test'
import express from 'express'
import cookieParser from 'cookie-parser'
import jwt from 'jsonwebtoken'
import request from 'supertest'

process.env.MONGO_URI ||= 'mongodb://127.0.0.1:1/pulseops_auth_test'
process.env.CLIENT_URL ||= 'http://localhost:5173'
process.env.JWT_SECRET ||= randomBytes(32).toString('hex')

const [
  { authenticate },
  { authorize, authorizeTaskAccess, canAccessTask },
  { validateLogin, validateRegistration },
  { validateTaskBody },
  { authCookieName, authTokenMaxAge, setAuthCookie, clearAuthCookie },
  { default: app },
] = await Promise.all([
  import('../src/middleware/authenticate.js'),
  import('../src/middleware/authorize.js'),
  import('../src/middleware/validateAuth.js'),
  import('../src/middleware/validateTask.js'),
  import('../src/utils/authCookie.js'),
  import('../src/app.js'),
])

function runMiddleware(middleware, req) {
  const result = { status: 200, body: undefined, input: req.body, passed: false }
  const res = {
    status(status) {
      result.status = status
      return this
    },
    json(body) {
      result.body = body
      return this
    },
  }
  middleware(req, res, () => {
    result.passed = true
  })
  return result
}

test('auth validators reject role injection and normalize valid credentials', () => {
  const escalated = runMiddleware(validateRegistration, {
    body: { name: 'Member', email: 'member@example.com', password: 'valid-password', role: 'admin' },
  })

  test('task validator normalizes valid input and rejects unsafe or invalid fields', () => {
    const valid = runMiddleware(validateTaskBody(), {
      body: {
        title: '  Prepare release  ',
        description: '  Review updates ',
        status: 'in-progress',
        priority: 'high',
        dueDate: '2026-12-30',
      },
    })
    assert.equal(valid.passed, true)
    assert.equal(valid.input.title, 'Prepare release')
    assert.equal(valid.input.description, 'Review updates')
    assert.ok(valid.input.dueDate instanceof Date)

    for (const body of [
      { title: '   ' },
      { title: 'x', status: 'blocked' },
      { title: 'x', priority: 'urgent' },
      { title: 'x', dueDate: 'not-a-date' },
      { title: 'x', createdBy: '64b7abdecf2a4b4f1c2d1234' },
      { title: 'x', assignedTo: '64b7abdecf2a4b4f1c2d1234' },
    ]) {
      const result = runMiddleware(validateTaskBody(), { body })
      assert.equal(result.status, 400, JSON.stringify(body))
      assert.equal(result.passed, false, JSON.stringify(body))
    }

    const emptyPatch = runMiddleware(validateTaskBody({ partial: true }), { body: {} })
    assert.equal(emptyPatch.status, 400)
  })
  assert.equal(escalated.status, 400)
  assert.equal(escalated.passed, false)

  const invalid = runMiddleware(validateLogin, {
    body: { email: { $ne: null }, password: 'valid-password' },
  })
  assert.equal(invalid.status, 400)

  const valid = runMiddleware(validateRegistration, {
    body: { name: '  Member  ', email: ' MEMBER@EXAMPLE.COM ', password: 'valid-password' },
  })
  assert.equal(valid.passed, true)
  assert.equal(valid.status, 200)
  assert.equal(valid.input.name, 'Member')
  assert.equal(valid.input.email, 'member@example.com')
})

test('role and task access checks deny other users and allow admins', () => {
  const user = { _id: '64b7abdecf2a4b4f1c2d1234', role: 'employee' }
  const task = { createdBy: '64b7abdecf2a4b4f1c2d9999', assignedTo: null }
  assert.equal(canAccessTask(user, task), false)
  assert.equal(canAccessTask(user, { createdBy: user._id }), true)
  assert.equal(canAccessTask(user, { createdBy: task.createdBy, assignedTo: user._id }), true)
  assert.equal(canAccessTask({ ...user, role: 'admin' }, task), true)

  assert.equal(runMiddleware(authorize('admin'), { user }).status, 403)
  assert.equal(runMiddleware(authorize('employee'), { user }).passed, true)
  assert.equal(runMiddleware(authorizeTaskAccess, { user, task }).status, 404)
  assert.equal(
    runMiddleware(authorizeTaskAccess, { user: { ...user, role: 'admin' }, task }).passed,
    true,
  )
})

test('auth cookie setters use matching HttpOnly, SameSite, and path options', () => {
  const calls = []
  const res = {
    cookie(...args) {
      calls.push(['set', ...args])
    },
    clearCookie(...args) {
      calls.push(['clear', ...args])
    },
  }

  setAuthCookie(res, 'signed-token')
  clearAuthCookie(res)

  assert.equal(calls[0][1], authCookieName)
  assert.equal(calls[0][2], 'signed-token')
  assert.equal(calls[0][3].httpOnly, true)
  assert.equal(calls[0][3].sameSite, 'lax')
  assert.equal(calls[0][3].path, '/')
  assert.equal(calls[0][3].maxAge, authTokenMaxAge)
  assert.equal(calls[1][1], authCookieName)
  assert.equal(calls[1][2].httpOnly, true)
  assert.equal(calls[1][2].sameSite, 'lax')
  assert.equal(calls[1][2].path, '/')
})

test('task API requires authentication before validating request data', async () => {
  const unauthenticated = await request(app)
    .post('/api/tasks')
    .send({ title: 'Unauthenticated task' })
  assert.equal(unauthenticated.status, 401)

  const invalidId = await request(app).get('/api/tasks/not-an-id')
  assert.equal(invalidId.status, 401)
})

test('auth routes reject untrusted origins and registration role injection', async () => {
  const untrusted = await request(app)
    .post('/api/auth/login')
    .set('Origin', 'https://attacker.example')
    .send({})
  assert.equal(untrusted.status, 403)

  const escalation = await request(app)
    .post('/api/auth/register')
    .set('Origin', process.env.CLIENT_URL)
    .send({
      name: 'Injected Admin',
      email: 'injected@example.com',
      password: 'valid-password',
      role: 'admin',
    })

  assert.equal(escalation.status, 400)
})

test('authentication rejects missing, malformed, and expired JWT cookies', async () => {
  const app = express()
  app.use(cookieParser())
  app.get('/protected', authenticate, (_req, res) => res.sendStatus(204))

  const noToken = await request(app).get('/protected')
  assert.equal(noToken.status, 401)

  const invalid = await request(app)
    .get('/protected')
    .set('Cookie', `${authCookieName}=not-a-jwt`)
  assert.equal(invalid.status, 401)

  const expiredToken = jwt.sign(
    { sub: '64b7abdecf2a4b4f1c2d1234', exp: Math.floor(Date.now() / 1000) - 10 },
    process.env.JWT_SECRET,
    { algorithm: 'HS256' },
  )
  const expired = await request(app)
    .get('/protected')
    .set('Cookie', `${authCookieName}=${expiredToken}`)
  assert.equal(expired.status, 401)
})
