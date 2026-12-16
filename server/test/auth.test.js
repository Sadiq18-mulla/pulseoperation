import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { describe, test, before, after } from 'node:test'
import dotenv from 'dotenv'
import jwt from 'jsonwebtoken'
import request from 'supertest'

dotenv.config()

const mongoTestUri = process.env.MONGO_TEST_URI?.trim()

if (!mongoTestUri) {
  test('authentication integration tests require MONGO_TEST_URI', { skip: true }, () => {})
} else {
  const testDatabaseName = mongoTestUri.match(/\/([^/?]+)(?:\?|$)/)?.[1] ?? ''
  if (!/(?:^|[_-])test(?:$|[_-])/i.test(testDatabaseName)) {
    throw new Error('MONGO_TEST_URI must point to a database with "test" in its name')
  }
  if (process.env.MONGO_URI?.trim() === mongoTestUri) {
    throw new Error('MONGO_TEST_URI must be different from MONGO_URI')
  }

  process.env.MONGO_URI = mongoTestUri
  process.env.JWT_SECRET ||= randomBytes(32).toString('hex')

  const [
    { default: app },
    { default: mongoose },
    { default: User },
    { default: cookieParser },
    { default: express },
    { authenticate },
    { authorize, authorizeTaskAccess },
    { authCookieName },
    { env },
  ] = await Promise.all([
    import('../src/app.js'),
    import('mongoose'),
    import('../src/models/User.js'),
    import('cookie-parser'),
    import('express'),
    import('../src/middleware/authenticate.js'),
    import('../src/middleware/authorize.js'),
    import('../src/utils/authCookie.js'),
    import('../src/config/env.js'),
  ])

  const authCookie = (response) => response.headers['set-cookie'][0].split(';')[0]
  const origin = env.clientUrl
  const password = 'correct-horse-battery'
  let employee
  let employeeCookie
  let accessApp
  let taskAccessApp

  describe('authentication and authorization', () => {
    before(async () => {
      await mongoose.connect(mongoTestUri)
      await User.deleteMany({})
      await User.init()

      accessApp = express()
      accessApp.use(cookieParser())
      accessApp.get('/admin', authenticate, authorize('admin'), (_req, res) => {
        res.sendStatus(204)
      })

      taskAccessApp = express()
      taskAccessApp.use(cookieParser())
      taskAccessApp.get(
        '/tasks/:ownerId',
        authenticate,
        (req, _res, next) => {
          req.task = { createdBy: req.params.ownerId }
          next()
        },
        authorizeTaskAccess,
        (_req, res) => res.sendStatus(204),
      )
    })

    after(async () => {
      await User.deleteMany({})
      await mongoose.disconnect()
    })

    test('registers employees, hashes passwords, and sets a secure HttpOnly cookie', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .set('Origin', origin)
        .send({ name: 'Test Employee', email: 'employee@example.com', password })

      assert.equal(response.status, 201)
      assert.equal(response.body.user.role, 'employee')
      assert.equal(response.body.user.password, undefined)
      assert.match(response.headers['set-cookie'][0], /HttpOnly/i)
      assert.match(response.headers['set-cookie'][0], /SameSite=Lax/i)

      employeeCookie = authCookie(response)
      employee = await User.findOne({ email: 'employee@example.com' }).select('+password')
      assert.ok(employee)
      assert.notEqual(employee.password, password)
      assert.equal(await employee.comparePassword(password), true)
    })

    test('rejects duplicate registration and role mass assignment', async () => {
      const duplicate = await request(app)
        .post('/api/auth/register')
        .set('Origin', origin)
        .send({ name: 'Test Employee', email: 'employee@example.com', password })
      assert.equal(duplicate.status, 409)

      const escalation = await request(app)
        .post('/api/auth/register')
        .set('Origin', origin)
        .send({
          name: 'Injected Admin',
          email: 'injected@example.com',
          password,
          role: 'admin',
        })
      assert.equal(escalation.status, 400)
      assert.equal(await User.exists({ email: 'injected@example.com' }), null)
    })

    test('authenticates valid credentials and rejects invalid credentials', async () => {
      const valid = await request(app)
        .post('/api/auth/login')
        .set('Origin', origin)
        .send({ email: 'employee@example.com', password })
      assert.equal(valid.status, 200)
      assert.match(valid.headers['set-cookie'][0], /HttpOnly/i)

      const invalid = await request(app)
        .post('/api/auth/login')
        .set('Origin', origin)
        .send({ email: 'employee@example.com', password: 'wrong-password' })
      assert.equal(invalid.status, 401)
      assert.equal(invalid.body.error.message, 'Invalid email or password')
    })

    test('rejects requests without a token, with an invalid token, or with an expired token', async () => {
      assert.equal((await request(app).get('/api/auth/me')).status, 401)
      assert.equal(
        (await request(app).get('/api/auth/me').set('Cookie', `${authCookieName}=invalid`)).status,
        401,
      )

      const expiredToken = jwt.sign(
        { sub: employee._id.toString(), exp: Math.floor(Date.now() / 1000) - 10 },
        process.env.JWT_SECRET,
        { algorithm: 'HS256' },
      )
      const expired = await request(app)
        .get('/api/auth/me')
        .set('Cookie', `${authCookieName}=${expiredToken}`)
      assert.equal(expired.status, 401)
      assert.equal(expired.body.error.message, 'Invalid or expired session')

      const malformedSubject = jwt.sign(
        { sub: 'not-an-object-id' },
        process.env.JWT_SECRET,
        { algorithm: 'HS256', expiresIn: '1m' },
      )
      const malformed = await request(app)
        .get('/api/auth/me')
        .set('Cookie', `${authCookieName}=${malformedSubject}`)
      assert.equal(malformed.status, 401)
    })

    test('returns the active user and clears the cookie on logout', async () => {
      const profile = await request(app)
        .get('/api/auth/me')
        .set('Cookie', employeeCookie)
      assert.equal(profile.status, 200)
      assert.equal(profile.body.user.email, 'employee@example.com')
      assert.equal(profile.body.user.password, undefined)

      const logout = await request(app)
        .post('/api/auth/logout')
        .set('Origin', origin)
      assert.equal(logout.status, 204)
      assert.match(logout.headers['set-cookie'][0], /pulseops_token=;/)
    })

    test('enforces admin roles and denies access to another user’s task', async () => {
      const forbidden = await request(accessApp)
        .get('/admin')
        .set('Cookie', employeeCookie)
      assert.equal(forbidden.status, 403)

      const ownTask = await request(taskAccessApp)
        .get(`/tasks/${employee._id}`)
        .set('Cookie', employeeCookie)
      assert.equal(ownTask.status, 204)

      const otherTask = await request(taskAccessApp)
        .get('/tasks/64b7abdecf2a4b4f1c2d1234')
        .set('Cookie', employeeCookie)
      assert.equal(otherTask.status, 404)

      const admin = new User({
        name: 'Test Admin',
        email: 'admin@example.com',
        password,
        role: 'admin',
      })
      await admin.save()
      const adminToken = jwt.sign(
        { sub: admin._id.toString() },
        process.env.JWT_SECRET,
        { algorithm: 'HS256', expiresIn: '15m' },
      )
      const adminTask = await request(taskAccessApp)
        .get('/tasks/64b7abdecf2a4b4f1c2d1234')
        .set('Cookie', `${authCookieName}=${adminToken}`)
      assert.equal(adminTask.status, 204)
    })

    test('rejects state-changing requests from an untrusted origin', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .set('Origin', 'https://attacker.example')
        .send({ email: 'employee@example.com', password })
      assert.equal(response.status, 403)
    })
  })
}
