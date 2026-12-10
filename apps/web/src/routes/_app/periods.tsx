import { createFileRoute } from '@tanstack/react-router'
import { periodPageSize } from '../../features/ledger'
import { PeriodsPage } from '../../features/periods/periods-page'
import { apiClient } from '../../services/api-client'

export const Route = createFileRoute('/_app/periods')({
  validateSearch: (search: Record<string, unknown>): { page?: number } => {
    const { page } = search
    return typeof page === 'number' && Number.isInteger(page) && page > 0 && Number.isSafeInteger(page * periodPageSize)
      ? { page }
      : {}
  },
  loaderDeps: ({ search }) => ({ page: search.page ?? 1 }),
  async loader({ deps: { page }, abortController }) {
    const response = await apiClient.api.periods.$get({
      query: { page: String(page), limit: String(periodPageSize) },
    }, { init: { signal: abortController.signal } })
    if (!response.ok) throw new Error('Could not load periods.')
    return response.json()
  },
  component: PeriodsPage,
})
