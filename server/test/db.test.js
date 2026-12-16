import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { randomBytes } from 'node:crypto'
import { test } from 'node:test'
import jwt from 'jsonwebtoken'
import request from 'supertest'

process.env.MONGO_URI ||= 'mongodb://127.0.0.1:1/pulseops_db_test'
process.env.CLIENT_URL ||= 'http://localhost:5173'
process.env.JWT_SECRET ||= randomBytes(32).toString('hex')

const [
  { default: app },
  { default: mongoose },
  { createDatabaseConnectionManager },
  { authCookieName },
] = await Promise.all([
  import('../src/app.js'),
  import('mongoose'),
  import('../src/config/db.js'),
  import('../src/utils/authCookie.js'),
])

function createHarness(options = {}) {
  const connection = options.connection ?? new EventEmitter()
  connection.readyState ??= 0

  const timers = []
  const logs = []
  const manager = createDatabaseConnectionManager({
    ...options,
    connection,
    logger: {
      info(message) {
        logs.push(message)
      },
      error(message) {
        logs.push(message)
      },
    },
    schedule(callback, delayMs) {
      const timer = { callback, delayMs, cancelled: false }
      timers.push(timer)
      return timer
    },
    cancel(timer) {
      timer.cancelled = true
    },
  })

  return { connection, logs, manager, timers }
}

function flushPendingWork() {
  return new Promise((resolve) => setImmediate(resolve))
}

test('connection retries use capped exponential backoff and recover', async () => {
  const { connection, logs, manager, timers } = createHarness({
    baseDelayMs: 100,
    maxDelayMs: 250,
    async connect() {
      attempts += 1
      if (attempts < 4) {
        throw new Error('mongodb://private-uri')
      }
      connection.readyState = 1
      connection.emit('connected')
    },
  })
  let attempts = 0

  await manager.connectWithRetry()
  assert.deepEqual(timers.map(({ delayMs }) => delayMs), [100])

  timers[0].callback()
  await flushPendingWork()
  assert.deepEqual(timers.map(({ delayMs }) => delayMs), [100, 200])

  timers[1].callback()
  await flushPendingWork()
  assert.deepEqual(timers.map(({ delayMs }) => delayMs), [100, 200, 250])

  timers[2].callback()
  await flushPendingWork()
  assert.equal(attempts, 4)
  assert.equal(connection.readyState, 1)
  assert.equal(timers.length, 3)
  assert.equal(logs.some((message) => message.includes('private-uri')), false)
  manager.stop()
})

test('shutdown cancels pending retries and prevents future attempts', async () => {
  let attempts = 0
  const { manager, timers } = createHarness({
    async connect() {
      attempts += 1
      throw new Error('unavailable')
    },
  })

  await manager.connectWithRetry()
  assert.equal(timers.length, 1)

  manager.stop()
  assert.equal(timers[0].cancelled, true)
  timers[0].callback()
  await flushPendingWork()
  assert.equal(attempts, 1)
})

test('a later disconnect schedules a reconnection attempt', async () => {
  let attempts = 0
  const { connection, manager, timers } = createHarness({
    async connect() {
      attempts += 1
      connection.readyState = 1
      connection.emit('connected')
    },
  })

  await manager.connectWithRetry()
  assert.equal(attempts, 1)
  connection.readyState = 0
  connection.emit('disconnected')
  assert.equal(timers.length, 1)

  timers[0].callback()
  await flushPendingWork()
  assert.equal(attempts, 2)
  assert.equal(connection.readyState, 1)
  manager.stop()
})

test('liveness stays up while readiness and database-backed routes return 503', async () => {
  const previousReadyState = mongoose.connection.readyState
  mongoose.connection.readyState = 0

  try {
    const liveness = await request(app).get('/api/health/live')
    assert.equal(liveness.status, 200)
    assert.equal((await request(app).get('/api/health')).status, 200)

    const readiness = await request(app).get('/api/health/ready')
    assert.equal(readiness.status, 503)
    assert.deepEqual(readiness.body, { status: 'not_ready' })

    const token = jwt.sign(
      { sub: '64b7abdecf2a4b4f1c2d1234' },
      process.env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '1m' },
    )
    const currentUser = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `${authCookieName}=${token}`)
    assert.equal(currentUser.status, 503)

    const tasks = await request(app)
      .get('/api/tasks')
      .set('Cookie', `${authCookieName}=${token}`)
    assert.equal(tasks.status, 503)

    const unauthenticatedTasks = await request(app).get('/api/tasks')
    assert.equal(unauthenticatedTasks.status, 401)

    const logout = await request(app)
      .post('/api/auth/logout')
      .set('Origin', process.env.CLIENT_URL)
    assert.equal(logout.status, 204)

    mongoose.connection.readyState = 1
    const ready = await request(app).get('/api/health/ready')
    assert.equal(ready.status, 200)
    assert.deepEqual(ready.body, { status: 'ready' })
  } finally {
    mongoose.connection.readyState = previousReadyState
  }
})
