import mongoose from 'mongoose'
import Task from '../models/Task.js'

export async function listTasks(req, res) {
  const filter = req.user.role === 'admin'
    ? {}
    : { $or: [{ createdBy: req.user._id }, { assignedTo: req.user._id }] }
  const tasks = await Task.find(filter).sort({ updatedAt: -1 })
  return res.status(200).json({ tasks })
}

export async function createTask(req, res) {
  const task = await Task.create({
    ...req.body,
    createdBy: req.user._id,
  })
  return res.status(201).json({ task })
}

export async function loadTask(req, res, next) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: { message: 'Invalid task ID' } })
  }

  try {
    req.task = await Task.findById(req.params.id)
    if (!req.task) {
      return res.status(404).json({ error: { message: 'Task not found' } })
    }
    return next()
  } catch (error) {
    return next(error)
  }
}

export function getTask(req, res) {
  return res.status(200).json({ task: req.task })
}

export async function updateTask(req, res) {
  Object.assign(req.task, req.body)
  await req.task.save()
  return res.status(200).json({ task: req.task })
}

export async function deleteTask(req, res) {
  await req.task.deleteOne()
  return res.status(204).end()
}
