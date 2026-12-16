import { useEffect, useMemo, useState } from 'react'
import { apiRequest } from './api.js'
import './App.css'

const taskStatuses = [
  { value: 'todo', label: 'To do' },
  { value: 'in-progress', label: 'In progress' },
  { value: 'completed', label: 'Completed' },
]

const statusLabels = Object.fromEntries(taskStatuses.map(({ value, label }) => [value, label]))

function formatDueDate(value) {
  if (!value) return null
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
    .format(new Date(value))
}

function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const isRegistering = mode === 'register'

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function submit(event) {
    event.preventDefault()
    setSubmitting(true)
    setError('')

    try {
      const { user } = await apiRequest(`/auth/${mode}`, {
        method: 'POST',
        body: isRegistering
          ? form
          : { email: form.email, password: form.password },
      })
      onAuthenticated(user)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

  function changeMode(nextMode) {
    setMode(nextMode)
    setForm({ name: '', email: '', password: '' })
    setError('')
  }

  return (
    <main className="auth-layout">
      <section className="auth-intro">
        <div className="brand-mark" aria-hidden="true">P</div>
        <p className="eyebrow">PulseOps workspace</p>
        <h1>Make work move forward.</h1>
        <p className="intro-copy">
          Keep the next step clear, track progress, and bring your work into focus.
        </p>
        <div className="intro-note">
          <span className="note-dot" />
          Your tasks, all in one place
        </div>
      </section>

      <section className="auth-card" aria-labelledby="auth-title">
        <p className="eyebrow">{isRegistering ? 'Create your workspace' : 'Welcome back'}</p>
        <h2 id="auth-title">{isRegistering ? 'Create an account' : 'Sign in to PulseOps'}</h2>
        <p className="muted">
          {isRegistering
            ? 'Start organizing your work today.'
            : 'Enter your details to continue to your tasks.'}
        </p>

        {error && <p className="message error-message" role="alert">{error}</p>}

        <form className="auth-form" onSubmit={submit}>
          {isRegistering && (
            <label>
              Name
              <input
                autoComplete="name"
                maxLength="100"
                name="name"
                onChange={updateField}
                required
                value={form.name}
              />
            </label>
          )}
          <label>
            Email
            <input
              autoComplete="email"
              maxLength="254"
              name="email"
              onChange={updateField}
              required
              type="email"
              value={form.email}
            />
          </label>
          <label>
            Password
            <input
              autoComplete={isRegistering ? 'new-password' : 'current-password'}
              minLength="8"
              name="password"
              onChange={updateField}
              required
              type="password"
              value={form.password}
            />
          </label>
          <button className="button primary-button full-width" disabled={submitting} type="submit">
            {submitting ? 'Please wait…' : isRegistering ? 'Create account' : 'Sign in'}
          </button>
        </form>

        <p className="auth-switch">
          {isRegistering ? 'Already have an account?' : 'New to PulseOps?'}
          {' '}
          <button
            className="text-button"
            onClick={() => changeMode(isRegistering ? 'login' : 'register')}
            type="button"
          >
            {isRegistering ? 'Sign in' : 'Create an account'}
          </button>
        </p>
      </section>
    </main>
  )
}

function TaskCard({ task, onDelete, onStatusChange, updating }) {
  const dueDate = formatDueDate(task.dueDate)

  return (
    <article className="task-card">
      <div className="task-main">
        <span className={`priority-dot priority-${task.priority}`} aria-hidden="true" />
        <div className="task-copy">
          <h3>{task.title}</h3>
          {task.description && <p>{task.description}</p>}
          <div className="task-meta">
            <span className={`priority-label priority-text-${task.priority}`}>
              {task.priority} priority
            </span>
            {dueDate && <span>Due {dueDate}</span>}
          </div>
        </div>
      </div>
      <div className="task-actions">
        <label className="visually-hidden" htmlFor={`status-${task._id}`}>
          Status for {task.title}
        </label>
        <select
          disabled={updating}
          id={`status-${task._id}`}
          onChange={(event) => onStatusChange(task, event.target.value)}
          value={task.status}
        >
          {taskStatuses.map(({ value, label }) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <button
          aria-label={`Delete ${task.title}`}
          className="icon-button delete-button"
          disabled={updating}
          onClick={() => onDelete(task)}
          type="button"
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
    </article>
  )
}

function Dashboard({ user, onLogout }) {
  const [tasks, setTasks] = useState([])
  const [tasksLoading, setTasksLoading] = useState(true)
  const [taskError, setTaskError] = useState('')
  const [filter, setFilter] = useState('all')
  const [submitting, setSubmitting] = useState(false)
  const [updatingTaskId, setUpdatingTaskId] = useState('')
  const [form, setForm] = useState({
    title: '',
    description: '',
    priority: 'medium',
    dueDate: '',
  })

  useEffect(() => {
    let active = true

    async function loadTasks() {
      setTasksLoading(true)
      setTaskError('')
      try {
        const { tasks: results } = await apiRequest('/tasks')
        if (active) setTasks(results)
      } catch (requestError) {
        if (active) setTaskError(requestError.message)
      } finally {
        if (active) setTasksLoading(false)
      }
    }

    void loadTasks()
    return () => {
      active = false
    }
  }, [])

  const counts = useMemo(() => ({
    all: tasks.length,
    todo: tasks.filter((task) => task.status === 'todo').length,
    'in-progress': tasks.filter((task) => task.status === 'in-progress').length,
    completed: tasks.filter((task) => task.status === 'completed').length,
  }), [tasks])

  const visibleTasks = filter === 'all'
    ? tasks
    : tasks.filter((task) => task.status === filter)

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function createTask(event) {
    event.preventDefault()
    setSubmitting(true)
    setTaskError('')

    const body = {
      title: form.title,
      description: form.description,
      priority: form.priority,
    }
    if (form.dueDate) body.dueDate = form.dueDate

    try {
      const { task } = await apiRequest('/tasks', { method: 'POST', body })
      setTasks((current) => [task, ...current])
      setForm({ title: '', description: '', priority: 'medium', dueDate: '' })
    } catch (requestError) {
      setTaskError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

  async function updateTaskStatus(task, status) {
    if (task.status === status) return
    setUpdatingTaskId(task._id)
    setTaskError('')
    try {
      const { task: updatedTask } = await apiRequest(`/tasks/${task._id}`, {
        method: 'PATCH',
        body: { status },
      })
      setTasks((current) => current.map((item) => item._id === updatedTask._id ? updatedTask : item))
    } catch (requestError) {
      setTaskError(requestError.message)
    } finally {
      setUpdatingTaskId('')
    }
  }

  async function deleteTask(task) {
    setUpdatingTaskId(task._id)
    setTaskError('')
    try {
      await apiRequest(`/tasks/${task._id}`, { method: 'DELETE' })
      setTasks((current) => current.filter((item) => item._id !== task._id))
    } catch (requestError) {
      setTaskError(requestError.message)
    } finally {
      setUpdatingTaskId('')
    }
  }

  async function logout() {
    setTaskError('')
    try {
      await apiRequest('/auth/logout', { method: 'POST' })
      onLogout()
    } catch (requestError) {
      setTaskError(requestError.message)
    }
  }

  const filters = [
    { value: 'all', label: 'All tasks' },
    { value: 'todo', label: 'To do' },
    { value: 'in-progress', label: 'In progress' },
    { value: 'completed', label: 'Completed' },
  ]

  return (
    <main className="dashboard-shell">
      <header className="topbar">
        <a aria-label="PulseOps home" className="brand" href="/">
          <span className="brand-mark small-mark" aria-hidden="true">P</span>
          <span>PulseOps</span>
        </a>
        <div className="profile">
          <div className="profile-copy">
            <span className="profile-name">{user.name}</span>
            <span className="profile-role">{user.role}</span>
          </div>
          <button className="button secondary-button" onClick={logout} type="button">
            Sign out
          </button>
        </div>
      </header>

      <section className="welcome-row">
        <div>
          <p className="eyebrow">Your workspace</p>
          <h1>Good work starts with a clear next step.</h1>
          <p className="muted">Here’s what’s moving today.</p>
        </div>
        <span className="today-label">
          {new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
            .format(new Date())}
        </span>
      </section>

      {taskError && <p className="message error-message" role="alert">{taskError}</p>}

      <section aria-label="Task summary" className="summary-grid">
        <SummaryCard label="Total tasks" value={counts.all} tone="violet" />
        <SummaryCard label="To do" value={counts.todo} tone="blue" />
        <SummaryCard label="In progress" value={counts['in-progress']} tone="amber" />
        <SummaryCard label="Completed" value={counts.completed} tone="green" />
      </section>

      <div className="workspace-grid">
        <section aria-labelledby="task-list-title" className="task-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Stay on top of it</p>
              <h2 id="task-list-title">Your tasks</h2>
            </div>
            <span className="task-total">{counts.all} total</span>
          </div>

          <div aria-label="Filter tasks" className="filter-tabs" role="tablist">
            {filters.map(({ value, label }) => (
              <button
                aria-selected={filter === value}
                className={filter === value ? 'filter-tab active' : 'filter-tab'}
                key={value}
                onClick={() => setFilter(value)}
                role="tab"
                type="button"
              >
                {label}
                <span>{counts[value]}</span>
              </button>
            ))}
          </div>

          {tasksLoading ? (
            <p className="state-message">Loading your tasks…</p>
          ) : visibleTasks.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon" aria-hidden="true">✓</span>
              <h3>{filter === 'all' ? 'A clear runway.' : `No ${statusLabels[filter].toLowerCase()} tasks.`}</h3>
              <p>{filter === 'all' ? 'Add your first task to get moving.' : 'Try another filter or update a task status.'}</p>
            </div>
          ) : (
            <div className="task-list">
              {visibleTasks.map((task) => (
                <TaskCard
                  key={task._id}
                  onDelete={deleteTask}
                  onStatusChange={updateTaskStatus}
                  task={task}
                  updating={updatingTaskId === task._id}
                />
              ))}
            </div>
          )}
        </section>

        <section aria-labelledby="create-task-title" className="create-panel">
          <p className="eyebrow">Make it actionable</p>
          <h2 id="create-task-title">Add a task</h2>
          <p className="muted">Capture the next thing that needs your attention.</p>
          <form className="task-form" onSubmit={createTask}>
            <label>
              Task title
              <input
                maxLength="200"
                name="title"
                onChange={updateField}
                placeholder="e.g. Prepare weekly update"
                required
                value={form.title}
              />
            </label>
            <label>
              Description <span className="optional-label">Optional</span>
              <textarea
                maxLength="5000"
                name="description"
                onChange={updateField}
                placeholder="Add a few helpful details"
                rows="4"
                value={form.description}
              />
            </label>
            <div className="form-row">
              <label>
                Priority
                <select name="priority" onChange={updateField} value={form.priority}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </label>
              <label>
                Due date <span className="optional-label">Optional</span>
                <input name="dueDate" onChange={updateField} type="date" value={form.dueDate} />
              </label>
            </div>
            <button className="button primary-button full-width" disabled={submitting} type="submit">
              {submitting ? 'Adding task…' : 'Add task'}
            </button>
          </form>
        </section>
      </div>
    </main>
  )
}

function SummaryCard({ label, value, tone }) {
  return (
    <article className={`summary-card summary-${tone}`}>
      <span className="summary-label">{label}</span>
      <strong>{value}</strong>
      <span className="summary-spark" aria-hidden="true" />
    </article>
  )
}

function App() {
  const [user, setUser] = useState(null)
  const [checkingSession, setCheckingSession] = useState(true)
  const [sessionError, setSessionError] = useState('')

  useEffect(() => {
    let active = true

    async function restoreSession() {
      try {
        const { user: activeUser } = await apiRequest('/auth/me')
        if (active) setUser(activeUser)
      } catch (requestError) {
        if (active && requestError.status !== 401) setSessionError(requestError.message)
      } finally {
        if (active) setCheckingSession(false)
      }
    }

    void restoreSession()
    return () => {
      active = false
    }
  }, [])

  if (checkingSession) {
    return <main className="boot-screen"><span className="loading-mark">P</span>Loading PulseOps…</main>
  }

  if (!user) {
    return (
      <>
        {sessionError && <p className="session-notice" role="status">{sessionError}</p>}
        <AuthScreen onAuthenticated={setUser} />
      </>
    )
  }

  return <Dashboard onLogout={() => setUser(null)} user={user} />
}

export default App
