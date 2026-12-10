import type { InferResponseType } from 'hono/client'
import { apiClient } from '../services/api-client'

export type Period = InferResponseType<typeof apiClient.api.periods.$get, 200>['periods'][number]
export type ListedInvoice = InferResponseType<typeof apiClient.api.invoices.$get, 200>['invoices'][number]

export const invoicePageSize = 20
export const periodPageSize = 20

const businessDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export function calendarDate(value: Date | string) {
  return businessDate.format(typeof value === 'string' ? new Date(value) : value)
}

export async function readError(response: Pick<Response, 'json'>, fallback: string) {
  const body = await response.json().catch(() => null)
  return typeof body?.error === 'string' ? body.error : fallback
}

export const periodStartTime = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'medium',
})
