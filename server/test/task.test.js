import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { afterEach, test } from 'node:test'
import jwt from 'jsonwebtoken'
import request from 'supertest'

process.env.MONGO_URI ||= 'mongodb://127.0.0.1:1/pulseops_task_test'
process.env.CLIENT_URL ||= 'http://localhost:5173'
process.env.JWT_SECRET ||= randomBytes(32).toString('hex')

const [
  { default: app },
  { default: mongoose },
  { default: User },
  { default: Task },
  { authCookieName },
  { env },
] = await Promise.all([
  import('../src/app.js'),
  import('mongoose'),
  import('../src/models/User.js'),
  import('../src/models/Task.js'),
  import('../src/utils/authCookie.js'),
  import('../src/config/env.js'),
])

const ownerId = '64b7abdecf2a4b4f1c2d1234'
const otherUserId = '64b7abdecf2a4b4f1c2d5678'
const taskId = '64b7abdecf2a4b4f1c2d9999'
const owner = { _id: ownerId, role: 'employee' }
const otherUser = { _id: otherUserId, role: 'employee' }
const admin = { _id: '64b7abdecf2a4b4f1c2d0001', role: 'admin' }
const previousReadyState = mongoose.connection.readyState

afterEach(() => {
  mongoose.connection.readyState = previousReadyState
})

function cookieFor(user) {
  const token = jwt.sign(
    { sub: user._id },
    env.jwtSecret,
    { algorithm: 'HS256', expiresIn: '1m' },
  )
  return `${authCookieName}=${token}`
}

test('authenticated users can perform task CRUD without losing server-owned fields', async (t) => {
  mongoose.connection.readyState = 1
  const users = new Map([
    [ownerId, owner],
    [otherUserId, otherUser],
    [admin._id, admin],
  ])
  const task = {
    _id: taskId,
    title: 'Release checklist',
    description: '',
    status: 'todo',
    priority: 'medium',
    createdBy: ownerId,
    assignedTo: null,
    saveCalls: 0,
    deleteCalls: 0,
    async save() {
      this.saveCalls += 1
      return this
    },
    async deleteOne() {
      this.deleteCalls += 1
    },
  }
  let listFilter
  let createInput

  t.mock.method(User, 'findById', async (id) => users.get(id))
  t.mock.method(Task, 'find', (filter) => {
    listFilter = filter
    return { sort: async () => [task] }
  })
  t.mock.method(Task, 'create', async (input) => {
    createInput = input
    Object.assign(task, input, { _id: taskId })
    return task
  })
  t.mock.method(Task, 'findById', async (id) => id === taskId ? task : null)

  try {
    const listed = await request(app)
      .get('/api/tasks')
      .set('Cookie', cookieFor(owner))
    assert.equal(listed.status, 200)
    assert.deepEqual(listFilter, {
      $or: [{ createdBy: ownerId }, { assignedTo: ownerId }],
    })

    const created = await request(app)
      .post('/api/tasks')
      .set('Cookie', cookieFor(owner))
      .send({ title: 'Release checklist', status: 'todo' })
    assert.equal(created.status, 201)
    assert.equal(createInput.createdBy, ownerId)

    const fetched = await request(app)
      .get(`/api/tasks/${taskId}`)
      .set('Cookie', cookieFor(owner))
    assert.equal(fetched.status, 200)
    assert.equal(fetched.body.task.createdBy, ownerId)

    const updated = await request(app)
      .patch(`/api/tasks/${taskId}`)
      .set('Cookie', cookieFor(owner))
      .send({ status: 'completed' })
    assert.equal(updated.status, 200)
    assert.equal(updated.body.task.status, 'completed')
    assert.equal(task.saveCalls, 1)

    const deleted = await request(app)
      .delete(`/api/tasks/${taskId}`)
      .set('Cookie', cookieFor(owner))
    assert.equal(deleted.status, 204)
    assert.equal(task.deleteCalls, 1)

    const adminList = await request(app)
      .get('/api/tasks')
      .set('Cookie', cookieFor(admin))
    assert.equal(adminList.status, 200)
    assert.deepEqual(listFilter, {})
  } finally {
    mongoose.connection.readyState = previousReadyState
  }
})

test('task API rejects unauthenticated, invalid, cross-user, and mass-assignment requests', async (t) => {
  mongoose.connection.readyState = 1
  let saveCalls = 0
  let deleteCalls = 0
  let createCalls = 0
  const task = {
    _id: taskId,
    createdBy: ownerId,
    assignedTo: null,
    async save() {
      saveCalls += 1
    },
    async deleteOne() {
      deleteCalls += 1
    },
  }

  t.mock.method(User, 'findById', async (id) => {
    if (id === ownerId) return owner
    if (id === otherUserId) return otherUser
    return null
  })
  t.mock.method(Task, 'findById', async (id) => id === taskId ? task : null)
  t.mock.method(Task, 'create', async () => {
    createCalls += 1
    return task
  })

  try {
    const unauthenticated = await request(app)
      .post('/api/tasks')
      .send({ title: 'No session' })
    assert.equal(unauthenticated.status, 401)

    const invalidId = await request(app)
      .get('/api/tasks/not-an-object-id')
      .set('Cookie', cookieFor(owner))
    assert.equal(invalidId.status, 400)

    const injectedOwnership = await request(app)
      .post('/api/tasks')
      .set('Cookie', cookieFor(owner))
      .send({ title: 'Injected', createdBy: otherUserId })
    assert.equal(injectedOwnership.status, 400)

    const injectedAssignment = await request(app)
      .patch(`/api/tasks/${taskId}`)
      .set('Cookie', cookieFor(owner))
      .send({ assignedTo: otherUserId })
    assert.equal(injectedAssignment.status, 400)

    const otherUsersTaskGet = await request(app)
      .get(`/api/tasks/${taskId}`)
      .set('Cookie', cookieFor(otherUser))
    assert.equal(otherUsersTaskGet.status, 404)

    const otherUsersTask = await request(app)
      .patch(`/api/tasks/${taskId}`)
      .set('Cookie', cookieFor(otherUser))
      .send({ status: 'completed' })
    assert.equal(otherUsersTask.status, 404)

    const forbiddenDelete = await request(app)
      .delete(`/api/tasks/${taskId}`)
      .set('Cookie', cookieFor(otherUser))
    assert.equal(forbiddenDelete.status, 404)

    const missingTask = await request(app)
      .get('/api/tasks/64b7abdecf2a4b4f1c2dffff')
      .set('Cookie', cookieFor(otherUser))
    assert.equal(missingTask.status, 404)
    assert.deepEqual(otherUsersTaskGet.body, missingTask.body)
    assert.deepEqual(otherUsersTask.body, missingTask.body)

    assert.equal(createCalls, 0)
    assert.equal(saveCalls, 0)
    assert.equal(deleteCalls, 0)
  } finally {
    mongoose.connection.readyState = previousReadyState
  }
})
