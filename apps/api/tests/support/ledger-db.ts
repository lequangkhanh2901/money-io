import { Database } from 'bun:sqlite'
import { sign } from 'hono/jwt'
import app from '../../src'

const secret = 'ledger-test-secret-long-enough-for-hs256'
export const adminId = '01900000-0000-7000-8000-000000000001'
export const userId = '01900000-0000-7000-8000-000000000002'

export async function ledgerFixture() {
  const sqlite = new Database()
  sqlite.run('PRAGMA foreign_keys = ON')
  for (const migration of ['0001_create_users.sql', '0002_create_invoices_and_periods.sql', '0003_add_invoice_note.sql']) {
    sqlite.exec(await Bun.file(new URL(`../../migrations/${migration}`, import.meta.url)).text())
  }
  const insert = sqlite.query('INSERT INTO users (id, fullname, email, password, role) VALUES (?, ?, ?, ?, ?)')
  insert.run(adminId, 'Admin', 'admin@example.test', 'unused', 'super_admin')
  insert.run(userId, 'User', 'user@example.test', 'unused', 'user')
  const DB = {
    prepare(sql: string) {
      const query = sqlite.query(sql)
      return {
        async first(column: string) {
          return (query.get() as Record<string, unknown> | null)?.[column]
        },
        bind(...values: (string | number)[]) {
          return {
            async first<T>() { return query.get(...values) as T | null },
            async all<T>() { return { results: query.all(...values) as T[] } },
          }
        },
      }
    },
  }
  async function request(path: string, method = 'GET', body?: object, actor: string | null = adminId) {
    const headers = new Headers()
    if (actor) {
      const token = await sign({ sub: actor, token_use: 'access', exp: Math.floor(Date.now() / 1000) + 60 }, secret)
      headers.set('Cookie', `access_token=${token}`)
    }
    if (body) headers.set('Content-Type', 'application/json')
    return app.request(`/api${path}`, { method, headers, body: body && JSON.stringify(body) }, { DB, JWT_ACCESS_SECRET: secret })
  }
  return { sqlite, request }
}
