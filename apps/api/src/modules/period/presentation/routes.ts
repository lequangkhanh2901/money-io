import { Hono } from 'hono'
import { uuidV7 } from '../../../shared/uuid-v7'
import { requireAuthentication, requireSuperAdmin, type ProtectedEnv } from '../../auth/presentation/middleware'
import { findPeriod, finishPeriod, listPeriods, startPeriod } from '../infrastructure/periods'

export const periodRoutes = new Hono<ProtectedEnv>()
  .use('*', requireAuthentication)
  .get('/', async c => {
    c.header('Cache-Control', 'no-store')
    return c.json(await listPeriods(c.env.DB!), 200)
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
