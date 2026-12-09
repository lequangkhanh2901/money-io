import * as stylex from '@stylexjs/stylex'
import { getRouteApi, Link, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { apiClient } from '../../services/api-client'
import { invoicePageSize, periodStartTime, readError, type ListedInvoice, type Period } from '../ledger'
import { styles } from '../management-styles'
import { InvoiceForm } from './invoice-form'

const route = getRouteApi('/_app/invoices')

export function InvoicesPage() {
  const { currentUser } = route.useRouteContext()
  const { activePeriod, periods, invoices, total } = route.useLoaderData()
  const { page, period } = route.useSearch()
  const navigate = route.useNavigate()
  const router = useRouter()
  const isAdmin = currentUser?.role === 'super_admin'
  const [form, setForm] = useState<{ period: Period; invoice?: ListedInvoice } | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const pageCount = Math.max(1, Math.ceil(total / invoicePageSize))

  async function remove(invoice: ListedInvoice) {
    if (deleting || !window.confirm('Delete this invoice?')) return
    setDeleting(true)
    setError('')
    try {
      const response = await apiClient.api.invoices[':id'].$delete({ param: { id: invoice.id } })
      if (!response.ok) setError(await readError(response, 'Could not delete the invoice.'))
      else if (invoices.length === 1 && page > 1) await navigate({ search: { period, page: page - 1 } })
      await router.invalidate()
    } catch {
      setError('Could not delete the invoice. Please try again.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <section aria-labelledby="invoices-title" {...stylex.props(styles.page)}>
      <header {...stylex.props(styles.heading)}>
        <div>
          <h1 id="invoices-title" {...stylex.props(styles.title)}>Invoices</h1>
          <Link to="/periods">Periods</Link>
        </div>
        <button type="button" disabled={!activePeriod} onClick={() => {
          if (activePeriod) {
            setError('')
            setForm({ period: activePeriod })
          }
        }} {...stylex.props(styles.button, styles.primary)}>Create invoice</button>
      </header>
      {error && <p role="alert" {...stylex.props(styles.error)}>{error}</p>}
      <div {...stylex.props(styles.panel)} aria-busy={deleting}>
        <div {...stylex.props(styles.toolbar)}>
          <label {...stylex.props(styles.label)}>Period
            <select value={period ?? ''} onChange={event => void navigate({
              search: { period: event.target.value || undefined, page: 1 },
            })} {...stylex.props(styles.field)}>
              <option value="">All periods</option>
              {period && !periods.some(item => item.id === period) && <option value={period}>Unknown period</option>}
              {periods.map(item => <option key={item.id} value={item.id}>
                {periodStartTime.format(new Date(item.start_at))}{item.status === 'active' ? ' · Active' : ''}
              </option>)}
            </select>
          </label>
          {!activePeriod && <p>No active period. Invoice creation is paused.</p>}
        </div>
        <div {...stylex.props(styles.tableScroll)}>
          <table aria-label="Invoices" {...stylex.props(styles.table)}>
            <thead><tr>
              {['Date', 'Type', 'Amount', 'User', 'Period', ...(isAdmin ? ['Actions'] : [])].map(column =>
                <th key={column} scope="col" {...stylex.props(styles.cell, styles.tableHead)}>{column}</th>,
              )}
            </tr></thead>
            <tbody>
              {invoices.length === 0 && <tr><td colSpan={isAdmin ? 6 : 5} {...stylex.props(styles.empty)}>No invoices found.</td></tr>}
              {invoices.map(invoice => {
                const entryPeriod = periods.find(item => item.id === invoice.period_id)
                return <tr key={invoice.id}>
                  <th scope="row" {...stylex.props(styles.cell)}><time dateTime={invoice.invoice_date}>{invoice.invoice_date}</time></th>
                  <td {...stylex.props(styles.cell)}>{invoice.type === 'in' ? 'Income' : 'Expense'}</td>
                  <td {...stylex.props(styles.cell)}>{invoice.amount.toLocaleString()}</td>
                  <td {...stylex.props(styles.cell)}>{invoice.user_name ?? '—'}</td>
                  <td {...stylex.props(styles.cell)}>{entryPeriod ? periodStartTime.format(new Date(entryPeriod.start_at)) : '—'}</td>
                  {isAdmin && <td {...stylex.props(styles.cell)}>
                    {activePeriod?.id === invoice.period_id && <div {...stylex.props(styles.actions)}>
                      <button type="button" disabled={deleting} onClick={() => {
                        setError('')
                        setForm({ period: activePeriod, invoice })
                      }} {...stylex.props(styles.button)}>Edit</button>
                      <button type="button" disabled={deleting} onClick={() => void remove(invoice)} {...stylex.props(styles.button)}>Delete</button>
                    </div>}
                  </td>}
                </tr>
              })}
            </tbody>
          </table>
        </div>
        <nav aria-label="Invoice pagination" {...stylex.props(styles.pagination)}>
          <span>{total} invoices</span>
          <div {...stylex.props(styles.actions)}>
            <button type="button" disabled={page <= 1} onClick={() => void navigate({ search: { period, page: page - 1 } })}
              {...stylex.props(styles.button)}>Previous</button>
            <span>Page {page} of {pageCount}</span>
            <button type="button" disabled={page >= pageCount} onClick={() => void navigate({ search: { period, page: page + 1 } })}
              {...stylex.props(styles.button)}>Next</button>
          </div>
        </nav>
      </div>
      {form && <InvoiceForm {...form} isAdmin={isAdmin} onClose={() => setForm(null)} onSaved={() => {
        setForm(null)
        void router.invalidate()
      }} onConflict={message => {
        setForm(null)
        setError(message)
        void router.invalidate()
      }} />}
    </section>
  )
}
