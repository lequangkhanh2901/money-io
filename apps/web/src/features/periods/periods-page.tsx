import { Pagination } from '../../components/pagination'
import { Button } from '../../components/form-controls'
import * as stylex from '@stylexjs/stylex'
import { getRouteApi, Link, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { apiClient } from '../../services/api-client'
import { calendarDate, periodPageSize, readError } from '../ledger'
import { styles } from '../management-styles'

const route = getRouteApi('/_app/periods')

export function PeriodsPage() {
  const { currentUser } = route.useRouteContext()
  const { periods, activePeriod, total } = route.useLoaderData()
  const { page = 1 } = route.useSearch()
  const navigate = route.useNavigate()
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function changePeriod() {
    if (pending) return
    if (activePeriod && !window.confirm('Finish this period? Its invoices will become read-only.')) return
    setPending(true)
    setError('')
    try {
      const response = activePeriod
        ? await apiClient.api.periods[':id'].finish.$post({ param: { id: activePeriod.id } })
        : await apiClient.api.periods.start.$post()
      if (!response.ok) setError(await readError(response, 'Could not change the period.'))
      await router.invalidate()
    } catch {
      setError('Could not change the period. Please try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <section aria-labelledby="periods-title" {...stylex.props(styles.page)}>
      <header {...stylex.props(styles.heading)}>
        <div>
          <h1 id="periods-title" {...stylex.props(styles.title)}>Periods</h1>
          <Link to="/invoices" search={{ page: 1 }}>Invoices</Link>
        </div>
        {currentUser?.role === 'super_admin' && (
          <Button disabled={pending} onClick={() => void changePeriod()} primary>
            {activePeriod ? 'Finish period' : 'Start period'}
          </Button>
        )}
      </header>
      {error && <p role="alert" {...stylex.props(styles.error)}>{error}</p>}
      {activePeriod && (
        <section aria-labelledby="current-balance-title" {...stylex.props(styles.panel, balanceStyles.summary)}>
          <h2 id="current-balance-title" {...stylex.props(balanceStyles.label)}>Current balance</h2>
          <p {...stylex.props(balanceStyles.amount)}>{activePeriod.current_balance.toLocaleString()}</p>
        </section>
      )}
      <div {...stylex.props(styles.panel)} aria-busy={pending}>
        <div role="region" aria-label="Periods table" tabIndex={0} {...stylex.props(styles.tableScroll)}>
          <table aria-label="Periods" {...stylex.props(styles.table)}>
            <thead><tr>
              {['Opened', 'Closed', 'Status', 'Opening balance', 'Closing balance', 'Invoices'].map(column =>
                <th key={column} scope="col" {...stylex.props(styles.cell, styles.tableHead)}>{column}</th>,
              )}
            </tr></thead>
            <tbody>
              {periods.length === 0 && <tr><td colSpan={6} {...stylex.props(styles.empty)}>{total === 0 ? 'No periods yet.' : 'No periods on this page.'}</td></tr>}
              {periods.map(period => <tr key={period.id}>
                <th scope="row" {...stylex.props(styles.cell)}><time dateTime={period.start_at}>{calendarDate(period.start_at)}</time></th>
                <td {...stylex.props(styles.cell)}>{period.end_at ? <time dateTime={period.end_at}>{calendarDate(period.end_at)}</time> : '—'}</td>
                <td {...stylex.props(styles.cell)}>
                  <span {...stylex.props(styles.status, period.status === 'active' ? styles.active : styles.inactive)}>
                    {period.status === 'active' ? 'Active' : 'Completed'}
                  </span>
                </td>
                <td {...stylex.props(styles.cell)}>{period.start_value.toLocaleString()}</td>
                <td {...stylex.props(styles.cell)}>{period.end_value?.toLocaleString() ?? '—'}</td>
                <td {...stylex.props(styles.cell)}><Link to="/invoices" search={{ period: period.id, page: 1 }}>View invoices</Link></td>
              </tr>)}
            </tbody>
          </table>
        </div>
        <Pagination label="Period pagination" itemName="periods" page={page} pageSize={periodPageSize}
          total={total} disabled={pending} onPageChange={page => void navigate({ search: { page } })} />
      </div>
    </section>
  )
}

const balanceStyles = stylex.create({
  summary: { padding: { default: 24, '@media (max-width: 640px)': 16 } },
  label: { margin: 0, fontSize: 16 },
  amount: {
    margin: '4px 0 0',
    fontSize: 'clamp(22px, 6vw, 32px)',
    fontWeight: 750,
    overflowWrap: 'anywhere',
  },
})
