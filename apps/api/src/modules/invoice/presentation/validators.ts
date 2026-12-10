import { validator } from 'hono/validator'
import type { InvoiceFields } from '../infrastructure/invoices'

type WriteFields = Partial<Omit<InvoiceFields, 'user_id'>> & { user_id?: string }
type CreateFields = WriteFields & Pick<InvoiceFields, 'type' | 'amount'> & { period_id: string }
const uuidV7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

function validFields(value: WriteFields) {
  return (value.type === undefined || value.type === 'in' || value.type === 'out')
    && (value.amount === undefined || (Number.isSafeInteger(value.amount) && value.amount > 0))
    && (value.user_id === undefined || (typeof value.user_id === 'string' && uuidV7.test(value.user_id)))
    && (value.invoice_date === undefined || typeof value.invoice_date === 'string')
    && (value.note == null || (typeof value.note === 'string' && value.note.length <= 1000))
}

export const validateCreate = validator('json', (input: CreateFields, c) => {
  if (!input || typeof input !== 'object' || Array.isArray(input) || !validFields(input)
    || input.type === undefined || input.amount === undefined
    || typeof input.period_id !== 'string' || !uuidV7.test(input.period_id)) {
    return c.json({ error: 'Provide a valid period, invoice type, amount and optional date, user and note (up to 1,000 characters).' }, 400)
  }
  return input
})

export const validateUpdate = validator('json', (input: WriteFields, c) => {
  if (!input || typeof input !== 'object' || Array.isArray(input)
    || !validFields(input) || !Object.keys(input).length
    || Object.keys(input).some(key => !['type', 'amount', 'user_id', 'invoice_date', 'note'].includes(key))) {
    return c.json({ error: 'Provide at least one valid invoice field.' }, 400)
  }
  return input
})

export const validateInvoiceList = validator('query', (query: {
  period_id?: string
  page?: string
  limit?: string
}, c) => {
  const { period_id, page = '1', limit = '20' } = query
  const pageNumber = Number(page)
  const pageSize = Number(limit)
  if ((period_id !== undefined && !uuidV7.test(period_id)) || !/^\d+$/.test(page) || !/^\d+$/.test(limit)
    || !Number.isSafeInteger(pageNumber * pageSize) || pageNumber < 1 || pageSize < 1 || pageSize > 100) {
    return c.json({ error: 'Invalid invoice filters or pagination.' }, 400)
  }
  return { period_id, page: pageNumber, limit: pageSize }
})
