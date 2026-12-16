
import http from 'node:http'
import mongoose from 'mongoose'
import app from './app.js'
import { createDatabaseConnectionManager } from './config/db.js'
import { env } from './config/env.js'

const server = http.createServer(app)
const database = createDatabaseConnectionManager()

let shuttingDown = false

// Start HTTP server independently of MongoDB.
server.listen(env.port, () => {
  console.info(`PulseOps API listening on port ${env.port}`)

  // Connect to MongoDB in the background.
  void database.connectWithRetry()
})

async function shutdown(signal) {
  if (shuttingDown) return

  shuttingDown = true
  console.info(`Received ${signal}; shutting down`)
  database.stop()

  try {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve())
    })

    await mongoose.disconnect()

    console.info('PulseOps shut down successfully')
    process.exitCode = 0
  } catch (error) {
    console.error(`Shutdown failed: ${error.message}`)
    process.exitCode = 1
  }
}

process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))
