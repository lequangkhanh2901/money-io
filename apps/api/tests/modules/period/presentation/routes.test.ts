import { expect, test } from 'bun:test'
import { ledgerFixture, userId } from '../../../support/ledger-db'

test('periods close atomically, carry a signed balance and reject stale actions', async () => {
  const { request, sqlite } = await ledgerFixture()
  try {
    expect((await request('/periods', 'GET', undefined, null)).status).toBe(401)
    expect((await request('/periods/start', 'POST', undefined, userId)).status).toBe(403)
    const starts = await Promise.all([request('/periods/start', 'POST'), request('/periods/start', 'POST')])
    expect(starts.map(response => response.status).sort()).toEqual([201, 409])
    const { period } = await starts.find(response => response.status === 201)!.json()
    expect(period.start_value).toBe(0)
    expect((await (await request('/periods')).json()).activePeriod.current_balance).toBe(0)
    expect((await request('/invoices', 'POST', { period_id: period.id, type: 'out', amount: 5 })).status).toBe(201)
    expect((await (await request('/periods')).json()).activePeriod.current_balance).toBe(-5)
    expect((await request(`/periods/${period.id}/finish`, 'POST', undefined, userId)).status).toBe(403)
    const [invoice, finish] = await Promise.all([
      request('/invoices', 'POST', { period_id: period.id, type: 'out', amount: 15 }),
      request(`/periods/${period.id}/finish`, 'POST'),
    ])
    expect([201, 409]).toContain(invoice.status)
    expect(finish.status).toBe(200)
    const balance = invoice.status === 201 ? -20 : -5
    expect((await finish.json()).period.end_value).toBe(balance)
    expect((await request('/periods')).status).toBe(200)
    expect((await (await request('/periods')).json()).activePeriod).toBeNull()
    const next = await (await request('/periods/start', 'POST')).json()
    expect(next.period.start_value).toBe(balance)
    expect((await request(`/periods/${period.id}/finish`, 'POST')).status).toBe(409)
    expect((await (await request('/periods', 'GET', undefined, userId)).json()).activePeriod.id).toBe(next.period.id)
    expect((await request('/invoices', 'POST', { period_id: next.period.id, type: 'in', amount: 25, user_id: userId })).status).toBe(201)
    expect((await (await request(`/periods/${next.period.id}/finish`, 'POST')).json()).period.end_value).toBe(balance + 25)
    expect((await (await request('/periods/start', 'POST')).json()).period.start_value).toBe(balance + 25)
  } finally {
    sqlite.close()
  }
})

test('periods paginate newest first and return the active period outside the page', async () => {
  const { request, sqlite } = await ledgerFixture()
  try {
    const first = await (await request('/periods/start', 'POST')).json()
    expect((await request(`/periods/${first.period.id}/finish`, 'POST')).status).toBe(200)
    const second = await (await request('/periods/start', 'POST')).json()
    expect((await request('/invoices', 'POST', { period_id: second.period.id, type: 'in', amount: 25, user_id: userId })).status).toBe(201)

    const response = await request('/periods?page=2&limit=1')
    expect(response.status).toBe(200)
    const { periods, activePeriod, total } = await response.json()
    expect(periods.map((period: { id: string }) => period.id)).toEqual([first.period.id])
    expect(activePeriod.id).toBe(second.period.id)
    expect(activePeriod.current_balance).toBe(25)
    expect(total).toBe(2)
    expect((await (await request('/periods')).json()).periods).toHaveLength(2)
    expect((await request('/periods?page=0')).status).toBe(400)
  } finally {
    sqlite.close()
  }
})
