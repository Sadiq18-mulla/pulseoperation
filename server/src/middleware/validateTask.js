const taskFields = new Set(['title', 'description', 'status', 'priority', 'dueDate'])
const statuses = new Set(['todo', 'in-progress', 'completed'])
const priorities = new Set(['low', 'medium', 'high'])

export function validateTaskBody({ partial = false } = {}) {
  return (req, res, next) => {
    const body = req.body
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return res.status(400).json({ error: { message: 'A JSON object is required' } })
    }

    const fields = Object.keys(body)
    if (fields.some((field) => !taskFields.has(field))) {
      return res.status(400).json({ error: { message: 'Request contains unsupported fields' } })
    }
    if (fields.length === 0 || (!partial && !Object.hasOwn(body, 'title'))) {
      return res.status(400).json({
        error: { message: partial ? 'At least one task field is required' : 'Task title is required' },
      })
    }

    if (Object.hasOwn(body, 'title')) {
      if (typeof body.title !== 'string' || body.title.trim().length < 1 || body.title.trim().length > 200) {
        return res.status(400).json({ error: { message: 'Task title must be between 1 and 200 characters' } })
      }
      body.title = body.title.trim()
    }

    if (Object.hasOwn(body, 'description')) {
      if (typeof body.description !== 'string' || body.description.length > 5000) {
        return res.status(400).json({ error: { message: 'Description cannot exceed 5000 characters' } })
      }
      body.description = body.description.trim()
    }

    if (Object.hasOwn(body, 'status') && !statuses.has(body.status)) {
      return res.status(400).json({ error: { message: 'Status must be todo, in-progress, or completed' } })
    }

    if (Object.hasOwn(body, 'priority') && !priorities.has(body.priority)) {
      return res.status(400).json({ error: { message: 'Priority must be low, medium, or high' } })
    }

    if (Object.hasOwn(body, 'dueDate') && body.dueDate !== null) {
      if (typeof body.dueDate !== 'string' || Number.isNaN(Date.parse(body.dueDate))) {
        return res.status(400).json({ error: { message: 'Due date must be a valid date or null' } })
      }
      body.dueDate = new Date(body.dueDate)
    }

    return next()
  }
}
