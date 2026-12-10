import { expect, test } from 'bun:test'
import { invoiceDate } from '../../../../src/modules/invoice/application/invoice-date'
import { adminId, ledgerFixture, userId } from '../../../support/ledger-db'

test('invoice assignment, backdating, listing and closed-period protection', async () => {
  const { request, sqlite } = await ledgerFixture()
  try {
    expect((await request('/invoices', 'POST', { period_id: adminId, type: 'out', amount: 1 })).status).toBe(409)
    const { period } = await (await request('/periods/start', 'POST')).json()
    sqlite.run("UPDATE periods SET start_at = '2024-02-29T10:00:00.000Z' WHERE id = ?", [period.id])
    const income = { period_id: period.id, type: 'in', amount: 10 }
    for (const input of [
      { ...income, user_id: adminId, amount: 1.5 },
      { ...income, user_id: adminId, invoice_date: '2024-02-30' },
      { ...income, user_id: adminId, invoice_date: '2024-02-28' },
      { ...income, user_id: adminId, invoice_date: '9999-12-31' },
      income,
      { ...income, user_id: period.id },
    ]) {
      expect((await request('/invoices', 'POST', input)).status).toBe(400)
    }

    const defaulted = await request('/invoices', 'POST', { ...income, user_id: adminId }, userId)
    expect(defaulted.status).toBe(201)
    const { invoice: personal } = await defaulted.json()
    expect(personal.user_id).toBe(userId)
    expect(personal.note).toBeNull()
    expect(personal.invoice_date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    const backdated = await request('/invoices', 'POST', { ...income, user_id: adminId, invoice_date: '2024-02-29' })
    expect(backdated.status).toBe(201)
    const { invoice: assigned } = await backdated.json()
    expect(assigned.user_id).toBe(adminId)
    expect(assigned.invoice_date).toBe('2024-02-29')

    const assignedPath = `/invoices/${assigned.id}`
    expect((await request(assignedPath, 'PATCH', { amount: 1 }, userId)).status).toBe(403)
    expect((await request(assignedPath, 'DELETE', undefined, userId)).status).toBe(403)
    const edited = await request(assignedPath, 'PATCH', { type: 'out' })
    expect(edited.status).toBe(200)
    expect((await edited.json()).invoice.user_id).toBeNull()
    expect((await request(assignedPath, 'PATCH', { type: 'in' })).status).toBe(400)
    expect((await request('/invoices/missing', 'DELETE')).status).toBe(404)
    expect((await request(assignedPath, 'DELETE')).status).toBe(204)

    await request(`/periods/${period.id}/finish`, 'POST')
    await request('/periods/start', 'POST')
    expect((await request('/invoices', 'POST', income, userId)).status).toBe(409)
    expect((await request(`/invoices/${personal.id}`, 'PATCH', { amount: 1 })).status).toBe(409)
    expect((await request(`/invoices/${personal.id}`, 'DELETE')).status).toBe(409)
    const list = await request(`/invoices?period_id=${period.id}&limit=1`, 'GET', undefined, userId)
    expect(list.status).toBe(200)
    expect(await list.json()).toEqual({ invoices: [{ ...personal, user_name: 'User' }], total: 1 })
  } finally {
    sqlite.close()
  }
})

test('invoice notes can be added, edited, and cleared', async () => {
  const { request, sqlite } = await ledgerFixture()
  try {
    const { period } = await (await request('/periods/start', 'POST')).json()
    const input = { period_id: period.id, type: 'out', amount: 10 }
    expect((await request('/invoices', 'POST', { ...input, note: 42 })).status).toBe(400)
    expect((await request('/invoices', 'POST', { ...input, note: 'a'.repeat(1001) })).status).toBe(400)
    const created = await request('/invoices', 'POST', { ...input, note: 'Office supplies' }, userId)
    expect(created.status).toBe(201)
    const { invoice } = await created.json()
    expect(invoice.note).toBe('Office supplies')
    const path = `/invoices/${invoice.id}`
    expect((await request(path, 'PATCH', { note: false })).status).toBe(400)
    for (const [patch, note] of [
      [{ note: 'Printer paper' }, 'Printer paper'],
      [{ amount: 20 }, 'Printer paper'],
      [{ note: ' ' }, null],
      [{ note: 'Receipts attached' }, 'Receipts attached'],
      [{ note: null }, null],
    ] as const) {
      const updated = await request(path, 'PATCH', patch)
      expect(updated.status).toBe(200)
      expect((await updated.json()).invoice.note).toBe(note)
      const listed = await request('/invoices')
      expect(listed.status).toBe(200)
      expect((await listed.json()).invoices[0].note).toBe(note)
    }
  } finally {
    sqlite.close()
  }
})

test('unsafe writes are rejected without changing the period balance', async () => {
  const { request, sqlite } = await ledgerFixture()
  try {
    const { period } = await (await request('/periods/start', 'POST')).json()
    const create = (type: 'in' | 'out', amount: number) =>
      request('/invoices', 'POST', { period_id: period.id, type, amount }, userId)
    expect((await create('in', Number.MAX_SAFE_INTEGER)).status).toBe(201)
    expect((await create('in', 1)).status).toBe(400)
    const offset = await create('out', 1)
    expect(offset.status).toBe(201)
    const { invoice } = await offset.json()
    expect((await create('in', 1)).status).toBe(201)
    expect((await request(`/invoices/${invoice.id}`, 'DELETE')).status).toBe(400)
    const finished = await request(`/periods/${period.id}/finish`, 'POST')
    expect(finished.status).toBe(200)
    expect((await finished.json()).period.end_value).toBe(Number.MAX_SAFE_INTEGER)
  } finally {
    sqlite.close()
  }
})

test('invoice dates roll over at midnight in Vietnam', () => {
  expect(invoiceDate(new Date('2024-02-29T16:59:59.999Z'))).toBe('2024-02-29')
  expect(invoiceDate(new Date('2024-02-29T17:00:00.000Z'))).toBe('2024-03-01')
})

test('large offsetting invoices can close at a safe balance', async () => {
  const { request, sqlite } = await ledgerFixture()
  try {
    const { period } = await (await request('/periods/start', 'POST')).json()
    sqlite.exec("UPDATE periods SET start_at = '2024-02-28T10:00:00.000Z'")
    const insert = sqlite.query(`
      INSERT INTO invoices (id, period_id, type, amount, user_id, invoice_date)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    for (let i = 0; i < 1024; i++) {
      insert.run(`income-${i}`, period.id, 'in', Number.MAX_SAFE_INTEGER, userId, '2024-02-29')
      insert.run(`expense-${i}`, period.id, 'out', Number.MAX_SAFE_INTEGER, null, '2024-02-28')
    }
    const response = await request('/invoices', 'POST', { period_id: period.id, type: 'in', amount: Number.MAX_SAFE_INTEGER }, userId)
    expect(response.status).toBe(201)
    const finished = await request(`/periods/${period.id}/finish`, 'POST')
    expect(finished.status).toBe(200)
    expect((await finished.json()).period.end_value).toBe(Number.MAX_SAFE_INTEGER)
  } finally {
    sqlite.close()
  }
})
