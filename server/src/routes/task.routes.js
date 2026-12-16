import { Router } from 'express'
import {
  createTask,
  deleteTask,
  getTask,
  listTasks,
  loadTask,
  updateTask,
} from '../controllers/task.controller.js'
import { authenticate } from '../middleware/authenticate.js'
import { authorizeTaskAccess } from '../middleware/authorize.js'
import { requireDatabase } from '../middleware/databaseReady.js'
import { validateTaskBody } from '../middleware/validateTask.js'

const router = Router()
const asyncRoute = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next)
}

router.use(authenticate, requireDatabase)
router.get('/', asyncRoute(listTasks))
router.post('/', validateTaskBody(), asyncRoute(createTask))
router.get('/:id', asyncRoute(loadTask), authorizeTaskAccess, getTask)
router.patch('/:id', asyncRoute(loadTask), authorizeTaskAccess, validateTaskBody({ partial: true }), asyncRoute(updateTask))
router.delete('/:id', asyncRoute(loadTask), authorizeTaskAccess, asyncRoute(deleteTask))

export default router
