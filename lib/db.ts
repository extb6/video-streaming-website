import 'server-only'
import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'

const connectionString = process.env.DATABASE_URL
if (!connectionString) {
  throw new Error('DATABASE_URL is required to connect to Neon')
}

const databaseUrl = new URL(connectionString)
const sslMode = databaseUrl.searchParams.get('sslmode')
if (sslMode === 'prefer' || sslMode === 'require' || sslMode === 'verify-ca') {
  databaseUrl.searchParams.set('sslmode', 'verify-full')
}

export const pool = new Pool({ connectionString: databaseUrl.toString(), max: 5 })
export const db = drizzle(pool)
