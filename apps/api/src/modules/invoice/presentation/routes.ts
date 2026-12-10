import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { uuidV7 } from '../../../shared/uuid-v7'
import { requireAuthentication, requireSuperAdmin, type ProtectedEnv } from '../../auth/presentation/middleware'
import { findPeriod } from '../../period/infrastructure/periods'
import { findUserById } from '../../user'
import { invoiceDate, validInvoiceDate } from '../application/invoice-date'
import { deleteInvoice, findInvoice, insertInvoice, listInvoices, updateInvoice } from '../infrastructure/invoices'
import { validateCreate, validateInvoiceList, validateUpdate } from './validators'

const inactive = { error: 'This period is no longer active. Check the current period and try again.' }
const invalidDate = { error: 'Enter a date from the opening day of the active period through today.' }
const invalidUser = { error: 'Select an existing user for this income.' }
const missingInvoice = { error: 'Invoice not found.' }

export const invoiceRoutes = new Hono<ProtectedEnv>()
  .use('*', requireAuthentication)
  .onError((error, c) => {
    if (/Unsafe period balance|integer overflow/i.test(error.message)) {
      return c.json({ error: 'The resulting balance is outside the supported range.' }, 400)
    }
    if (/Inactive invoice period/i.test(error.message)) return c.json(inactive, 409)
    throw error
  })
  .get('/', validateInvoiceList, async c => {
    c.header('Cache-Control', 'no-store')
    return c.json(await listInvoices(c.env.DB!, c.req.valid('query')), 200)
  })
  .post('/', bodyLimit({ maxSize: 8192 }), validateCreate, async c => {
    const db = c.env.DB!
    const actor = c.get('authenticatedUser')
    const { period_id, type, amount, invoice_date, user_id, note } = c.req.valid('json')
    const period = await findPeriod(db, period_id)
    if (period?.status !== 'active') return c.json(inactive, 409)

    const today = invoiceDate(new Date())
    const date = invoice_date ?? today
    if (!validInvoiceDate(date, period.start_at, today)) return c.json(invalidDate, 400)

    const assignedUser = type === 'out' ? null : actor.role === 'super_admin' ? user_id : actor.id
    if (type === 'in' && (!assignedUser || (actor.role === 'super_admin' && !(await findUserById(db, assignedUser))))) {
      return c.json(invalidUser, 400)
    }
    const invoice = await insertInvoice(db, uuidV7(), period_id, {
      type, amount, user_id: assignedUser ?? null, invoice_date: date, note: note?.trim() || null,
    })
    if (!invoice) return c.json(inactive, 409)
    return c.json({ invoice }, 201)
  })
  .patch('/:id', requireSuperAdmin, bodyLimit({ maxSize: 8192 }), validateUpdate, async c => {
    const db = c.env.DB!
    const previous = await findInvoice(db, c.req.param('id'))
    if (!previous) return c.json(missingInvoice, 404)
    const period = await findPeriod(db, previous.period_id)
    if (period?.status !== 'active') return c.json(inactive, 409)

    const {
      type = previous.type, amount = previous.amount, invoice_date = previous.invoice_date,
      user_id = previous.user_id, note = previous.note,
    } = c.req.valid('json')
    if (!validInvoiceDate(invoice_date, period.start_at, invoiceDate(new Date()))) return c.json(invalidDate, 400)

    const assignedUser = type === 'out' ? null : user_id
    if (type === 'in' && (!assignedUser || !(await findUserById(db, assignedUser)))) return c.json(invalidUser, 400)

    const invoice = await updateInvoice(db, previous, {
      type, amount, user_id: assignedUser, invoice_date, note: note?.trim() || null,
    })
    if (!invoice) return c.json({ error: 'The invoice or period changed. Refresh and try again.' }, 409)
    return c.json({ invoice }, 200)
  })
  .delete('/:id', requireSuperAdmin, async c => {
    const db = c.env.DB!
    const id = c.req.param('id')
    if (await deleteInvoice(db, id)) return c.body(null, 204)
    if (!(await findInvoice(db, id))) return c.json(missingInvoice, 404)
    return c.json(inactive, 409)
  })
