import type { UserDatabase } from '../../user'

export type InvoiceFields = {
  type: 'in' | 'out'
  amount: number
  user_id: string | null
  invoice_date: string
  note: string | null
}

export type Invoice = InvoiceFields & {
  id: string
  period_id: string
  created_at: string
  updated_at: string
}

const activePeriod = "SELECT id FROM periods WHERE status = 'active'"

export async function listInvoices(db: UserDatabase, { period_id, page, limit }: {
  period_id?: string
  page: number
  limit: number
}) {
  const where = period_id ? 'WHERE i.period_id = ?' : ''
  const filters = period_id ? [period_id] : []
  const [rows, count] = await Promise.all([
    db.prepare(`SELECT i.*, u.fullname AS user_name FROM invoices AS i
      LEFT JOIN users AS u ON u.id = i.user_id ${where}
      ORDER BY i.invoice_date DESC, i.created_at DESC, i.id DESC LIMIT ? OFFSET ?`)
      .bind(...filters, limit, (page - 1) * limit).all<Invoice & { user_name: string | null }>(),
    db.prepare(`SELECT COUNT(*) AS total FROM invoices AS i ${where}`)
      .bind(...filters).first<{ total: number }>(),
  ])
  return { invoices: rows.results, total: count?.total ?? 0 }
}

export function findInvoice(db: UserDatabase, id: string) {
  return db.prepare('SELECT * FROM invoices WHERE id = ?').bind(id).first<Invoice>()
}

export function insertInvoice(db: UserDatabase, id: string, periodId: string, fields: InvoiceFields) {
  return db.prepare(`
    INSERT INTO invoices (id, period_id, type, amount, user_id, invoice_date, note)
    SELECT ?, id, ?, ?, NULLIF(?, ''), ?, NULLIF(?, '') FROM (${activePeriod}) WHERE id = ?
    RETURNING *
  `).bind(id, fields.type, fields.amount, fields.user_id ?? '', fields.invoice_date, fields.note ?? '', periodId).first<Invoice>()
}

export function updateInvoice(db: UserDatabase, previous: Invoice, fields: InvoiceFields) {
  return db.prepare(`
    UPDATE invoices
    SET type = ?, amount = ?, user_id = NULLIF(?, ''), invoice_date = ?, note = NULLIF(?, ''),
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE id = ? AND period_id IN (${activePeriod})
      AND type = ? AND amount = ? AND user_id IS NULLIF(?, '') AND invoice_date = ?
      AND note IS NULLIF(?, '')
    RETURNING *
  `).bind(
    fields.type, fields.amount, fields.user_id ?? '', fields.invoice_date, fields.note ?? '',
    previous.id, previous.type, previous.amount, previous.user_id ?? '', previous.invoice_date, previous.note ?? '',
  ).first<Invoice>()
}

export function deleteInvoice(db: UserDatabase, id: string) {
  return db.prepare(`
    DELETE FROM invoices WHERE id = ? AND period_id IN (${activePeriod}) RETURNING id
  `).bind(id).first<{ id: string }>()
}
