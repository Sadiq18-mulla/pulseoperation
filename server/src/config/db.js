import mongoose from 'mongoose'
import { env } from './env.js'

export async function connectDatabase() {
  await mongoose.connect(env.mongoUri)
}

export function createDatabaseConnectionManager({
  connect = connectDatabase,
  connection = mongoose.connection,
  logger = console,
  schedule = setTimeout,
  cancel = clearTimeout,
  baseDelayMs = 1000,
  maxDelayMs = 30000,
} = {}) {
  let retryAttempt = 0
  let retryTimer = null
  let connecting = false
  let stopped = false
  let wasConnected = connection.readyState === 1

  function clearRetry() {
    if (retryTimer !== null) {
      cancel(retryTimer)
      retryTimer = null
    }
  }

  function scheduleRetry() {
    if (stopped || connecting || retryTimer !== null) return

    const delayMs = Math.min(baseDelayMs * (2 ** retryAttempt), maxDelayMs)
    retryAttempt += 1
    logger.info(`Retrying MongoDB connection in ${delayMs} ms...`)
    retryTimer = schedule(() => {
      retryTimer = null
      void connectWithRetry()
    }, delayMs)
  }

  function onConnected() {
    wasConnected = true
    retryAttempt = 0
    clearRetry()
  }

  function onDisconnected() {
    if (!wasConnected || stopped) return

    wasConnected = false
    scheduleRetry()
  }

  async function connectWithRetry() {
    if (
      stopped ||
      connection.readyState === 1 ||
      connection.readyState === 2 ||
      connecting
    ) {
      return
    }

    connecting = true
    let failed = false
    try {
      logger.info('Connecting to MongoDB...')
      await connect()
      if (stopped) return

      onConnected()
      logger.info('MongoDB connected successfully')
    } catch (error) {
      failed = true
      const errorType = typeof error?.name === 'string' ? error.name : 'UnknownError'
      logger.error(`MongoDB connection attempt failed (${errorType})`)
    } finally {
      connecting = false
      if (failed) scheduleRetry()
    }
  }

  connection.on?.('connected', onConnected)
  connection.on?.('disconnected', onDisconnected)

  function stop() {
    stopped = true
    clearRetry()
    connection.off?.('connected', onConnected)
    connection.off?.('disconnected', onDisconnected)
  }

  return { connectWithRetry, stop }
}
