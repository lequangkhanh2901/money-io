import { Hono } from 'hono'
import { validator } from 'hono/validator'
import { uuidV7 } from '../../../shared/uuid-v7'
import { requireAuthentication, requireSuperAdmin, type ProtectedEnv } from '../../auth/presentation/middleware'
import { findPeriod, finishPeriod, listPeriods, startPeriod } from '../infrastructure/periods'

export const periodRoutes = new Hono<ProtectedEnv>()
  .use('*', requireAuthentication)
  .get('/', validator('query', (query: { page?: string; limit?: string }, c) => {
    if (query.page === undefined && query.limit === undefined) return {}
    const { page = '1', limit = '20' } = query
    const pageNumber = Number(page)
    const pageSize = Number(limit)
    if (!/^\d+$/.test(page) || !/^\d+$/.test(limit)
      || !Number.isSafeInteger(pageNumber * pageSize) || pageNumber < 1 || pageSize < 1 || pageSize > 100) {
      return c.json({ error: 'Invalid period pagination.' }, 400)
    }
    return { page: pageNumber, limit: pageSize }
  }), async c => {
    c.header('Cache-Control', 'no-store')
    return c.json(await listPeriods(c.env.DB!, c.req.valid('query')), 200)
  })
  .post('/start', requireSuperAdmin, async c => {
    const period = await startPeriod(c.env.DB!, uuidV7())
    if (!period) return c.json({ error: 'A period is already active.' }, 409)
    return c.json({ period }, 201)
  })
  .post('/:id/finish', requireSuperAdmin, async c => {
    const id = c.req.param('id')
    const period = await finishPeriod(c.env.DB!, id)
    if (period) return c.json({ period }, 200)
    if (!(await findPeriod(c.env.DB!, id))) return c.json({ error: 'Period not found.' }, 404)
    return c.json({ error: 'This period is already completed.' }, 409)
  })
