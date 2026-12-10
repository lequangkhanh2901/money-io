import type { UserDatabase } from '../../user'

export type Period = {
  id: string
  start_at: string
  end_at: string | null
  start_value: number
  end_value: number | null
  status: 'active' | 'completed'
  created_at: string
  updated_at: string
}

export async function listPeriods(db: UserDatabase, { page, limit }: { page?: number; limit?: number }) {
  const paginated = page !== undefined && limit !== undefined
  const listSql = 'SELECT * FROM periods ORDER BY rowid DESC'
  const list = paginated
    ? db.prepare(`${listSql} LIMIT ? OFFSET ?`).bind(limit, (page - 1) * limit)
    : db.prepare(listSql).bind()

  const [{ results: periods }, activePeriod, count] = await Promise.all([
    list.all<Period>(),
    db.prepare(`
      SELECT p.*, b.balance AS current_balance
      FROM periods AS p JOIN period_balances AS b ON b.id = p.id
      WHERE p.status = 'active'
    `).bind().first<Period & { current_balance: number }>(),
    paginated ? db.prepare('SELECT COUNT(*) AS total FROM periods').bind().first<{ total: number }>() : null,
  ])
  return { periods, activePeriod, total: count?.total ?? periods.length }
}

export function findPeriod(db: UserDatabase, id: string) {
  return db.prepare('SELECT * FROM periods WHERE id = ?').bind(id).first<Period>()
}

export function startPeriod(db: UserDatabase, id: string) {
  return db.prepare(`
    INSERT INTO periods (id, start_value, status)
    SELECT ?, COALESCE((SELECT end_value FROM periods ORDER BY rowid DESC LIMIT 1), 0), 'active'
    WHERE NOT EXISTS (SELECT 1 FROM periods WHERE status = 'active')
    RETURNING *
  `).bind(id).first<Period>()
}

export function finishPeriod(db: UserDatabase, id: string) {
  return db.prepare(`
    UPDATE periods
    SET status = 'completed',
        end_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
        end_value = (SELECT balance FROM period_balances WHERE id = ?)
    WHERE id = ? AND status = 'active'
    RETURNING *
  `).bind(id, id).first<Period>()
}
