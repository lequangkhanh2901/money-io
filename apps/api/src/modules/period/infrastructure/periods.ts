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

export async function listPeriods(db: UserDatabase) {
  const { results: periods } = await db.prepare('SELECT * FROM periods ORDER BY rowid DESC').bind().all<Period>()
  return { periods, activePeriod: periods.find(period => period.status === 'active') ?? null }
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
