// Copies the accounts and saved desks from this machine's database
// (data/studywme.db) into the Turso database the live site uses.
//
//   PowerShell:  $env:TURSO_DATABASE_URL="libsql://..."; $env:TURSO_AUTH_TOKEN="..."; node scripts/copy-to-turso.ts
//   Add --dry-run to see what would be copied without writing anything.
//
// Accounts whose email already exists online are skipped, never overwritten.
// Sessions and Spotify links are not copied: sign in again online, and
// reconnect Spotify there if you use it.
import { resolve } from 'node:path'
import { createClient } from '@libsql/client'
import { createClient as createRemoteClient } from '@libsql/client/web'
import { SCHEMA } from '../server/db.ts'

const dryRun = process.argv.includes('--dry-run')
const remoteUrl = process.env.TURSO_DATABASE_URL ?? ''
const authToken = process.env.TURSO_AUTH_TOKEN ?? ''
if (!remoteUrl.startsWith('libsql://') && !remoteUrl.startsWith('https://')) {
  console.error('Set TURSO_DATABASE_URL (libsql://...) and TURSO_AUTH_TOKEN first. See the comment at the top of this file.')
  process.exit(1)
}

const localPath = resolve(import.meta.dirname, '..', process.env.DATABASE_PATH ?? 'data/studywme.db')
const local = createClient({ url: `file:${localPath.replaceAll('\\', '/')}` })
const remote = createRemoteClient({ url: remoteUrl.replace(/^libsql:/, 'https:'), authToken })

await remote.executeMultiple(SCHEMA)

const users = (await local.execute('SELECT id, name, email, password_hash, created_at FROM users')).rows
let copied = 0
for (const user of users) {
  const taken = (await remote.execute({ sql: 'SELECT 1 FROM users WHERE email = ? OR id = ?', args: [user.email, user.id] })).rows.length > 0
  if (taken) {
    console.log(`skip  ${user.email} (already online)`)
    continue
  }
  const data = (await local.execute({ sql: 'SELECT name, json, updated_at FROM user_data WHERE user_id = ?', args: [user.id] })).rows
  console.log(`${dryRun ? 'would copy' : 'copy'}  ${user.email} with ${data.length} saved item${data.length === 1 ? '' : 's'}`)
  if (dryRun) continue
  await remote.batch(
    [
      { sql: 'INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)', args: [user.id, user.name, user.email, user.password_hash, user.created_at] },
      ...data.map((row) => ({
        sql: 'INSERT INTO user_data (user_id, name, json, updated_at) VALUES (?, ?, ?, ?)',
        args: [user.id, row.name, row.json, row.updated_at],
      })),
    ],
    'write',
  )
  copied++
}
console.log(dryRun ? 'Dry run: nothing was written.' : `Done: ${copied} account${copied === 1 ? '' : 's'} copied. Sign in online with the same email and password.`)
local.close()
remote.close()
