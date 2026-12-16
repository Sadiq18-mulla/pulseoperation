function idOf(value) {
  return value == null ? null : value.toString()
}

export function authorize(...allowedRoles) {
  const roles = new Set(allowedRoles)

  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: { message: 'Authentication required' } })
    }

    if (!roles.has(req.user.role)) {
      return res.status(403).json({ error: { message: 'Forbidden' } })
    }

    return next()
  }
}

export function canAccessTask(user, task) {
  if (!user || !task) return false
  if (user.role === 'admin') return true

  const userId = idOf(user._id)
  return userId !== null && (
    idOf(task.createdBy) === userId ||
    idOf(task.assignedTo) === userId
  )
}

export function authorizeTaskAccess(req, res, next) {
  if (!req.task) {
    return res.status(404).json({ error: { message: 'Task not found' } })
  }

  if (!canAccessTask(req.user, req.task)) {
    return res.status(404).json({ error: { message: 'Task not found' } })
  }

  return next()
}
