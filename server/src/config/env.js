import dotenv from 'dotenv'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const serverDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
dotenv.config({ path: resolve(serverDirectory, '.env') })

const port = Number(process.env.PORT ?? 5000)
const mongoUri = process.env.MONGO_URI?.trim()
const mongoTestUri = process.env.MONGO_TEST_URI?.trim()
const clientUrl = process.env.CLIENT_URL?.trim()
const jwtSecret = process.env.JWT_SECRET

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535')
}

if (!mongoUri) {
  throw new Error('MONGO_URI is required')
}

if (!clientUrl) {
  throw new Error('CLIENT_URL is required')
}

if (!jwtSecret || jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters')
}

try {
  new URL(clientUrl)
} catch {
  throw new Error('CLIENT_URL must be a valid URL')
}

export const env = Object.freeze({
  port,
  mongoUri,
  mongoTestUri,
  clientUrl,
  jwtSecret,
  isProduction: process.env.NODE_ENV === 'production',
})
