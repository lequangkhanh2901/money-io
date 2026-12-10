import { createFileRoute } from '@tanstack/react-router'
import { invoicePageSize } from '../../features/ledger'
import { InvoicesPage } from '../../features/invoices/invoices-page'
import { apiClient } from '../../services/api-client'

export const Route = createFileRoute('/_app/invoices')({
  validateSearch: (search: Record<string, unknown>): { period?: string; page: number } => {
    const page = search.page
    return {
      period: typeof search.period === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(search.period) ? search.period : undefined,
      page: typeof page === 'number' && Number.isInteger(page) && Number.isSafeInteger(page * invoicePageSize) && page > 0 ? page : 1,
    }
  },
  loaderDeps: ({ search }) => search,
  async loader({ deps, abortController }) {
    const options = { init: { signal: abortController.signal } }
    const [periods, invoices] = await Promise.all([
      apiClient.api.periods.$get({ query: {} }, options),
      apiClient.api.invoices.$get({ query: { period_id: deps.period, page: String(deps.page), limit: String(invoicePageSize) } }, options),
    ])
    if (!periods.ok || !invoices.ok) throw new Error('Could not load invoices.')
    return { ...await periods.json(), ...await invoices.json() }
  },
  component: InvoicesPage,
})
