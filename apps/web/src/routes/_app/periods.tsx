import { createFileRoute } from '@tanstack/react-router'
import { PeriodsPage } from '../../features/periods/periods-page'
import { apiClient } from '../../services/api-client'

export const Route = createFileRoute('/_app/periods')({
  async loader({ abortController }) {
    const response = await apiClient.api.periods.$get(undefined, { init: { signal: abortController.signal } })
    if (!response.ok) throw new Error('Could not load periods.')
    return response.json()
  },
  component: PeriodsPage,
})
