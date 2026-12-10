import { Button, Input, Select, Textarea } from '../../components/form-controls'
import * as stylex from '@stylexjs/stylex'
import type { InferResponseType } from 'hono/client'
import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { apiClient } from '../../services/api-client'
import { calendarDate, readError, type ListedInvoice, type Period } from '../ledger'
import { styles } from '../management-styles'

const listUsers = apiClient.api.users.$get
type UserList = InferResponseType<typeof listUsers, 200>
type SelectedUser = { id: string; fullname: string }

function IncomeUserPicker({ selected, onSelect }: {
  selected: SelectedUser | null
  onSelect(user: SelectedUser): void
}) {
  const [search, setSearch] = useState({ q: '', page: 1 })
  const [list, setList] = useState<UserList | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    setList(null)
    setError('')
    listUsers({ query: { q: search.q, page: String(search.page) } }, { init: { signal: controller.signal } })
      .then(async response => {
        if (!response.ok) throw new Error()
        const users = await response.json()
        if (!controller.signal.aborted) setList(users)
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('Could not load users.')
      })
    return () => controller.abort()
  }, [search])

  return (
    <fieldset {...stylex.props(styles.form)}>
      <legend>Income user</legend>
      <label {...stylex.props(styles.label)}>Search by name or email
        <Input type="search" maxLength={254} value={search.q}
          onChange={event => setSearch({ q: event.target.value, page: 1 })} />
      </label>
      <label {...stylex.props(styles.label)}>User
        <Select required value={selected?.id ?? ''} onChange={event => {
          const user = list?.users.find(candidate => candidate.id === event.target.value)
          if (user) onSelect(user)
        }}>
          <option value="" disabled>{list ? 'Select a user' : 'Loading users…'}</option>
          {selected && !list?.users.some(user => user.id === selected.id) && <option value={selected.id}>{selected.fullname}</option>}
          {list?.users.map(user => <option key={user.id} value={user.id}>{user.fullname} ({user.email})</option>)}
        </Select>
      </label>
      {error && <span role="alert">{error}</span>}
      {list?.users.length === 0 && <span>No matching users.</span>}
      <div {...stylex.props(styles.actions)}>
        <Button disabled={!list || search.page === 1}
          onClick={() => setSearch({ ...search, page: search.page - 1 })}>Previous users</Button>
        <Button disabled={!list || search.page * list.limit >= list.total}
          onClick={() => setSearch({ ...search, page: search.page + 1 })}>Next users</Button>
      </div>
    </fieldset>
  )
}

export function InvoiceForm({ period, invoice, isAdmin, onClose, onSaved, onConflict }: {
  period: Period
  invoice?: ListedInvoice
  isAdmin: boolean
  onClose(): void
  onSaved(): void
  onConflict(message: string): void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [type, setType] = useState(invoice?.type ?? 'in')
  const [user, setUser] = useState<SelectedUser | null>(invoice?.user_id
    ? { id: invoice.user_id, fullname: invoice.user_name ?? invoice.user_id }
    : null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const today = calendarDate(new Date())

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const form = new FormData(event.currentTarget)
    const json = {
      type,
      amount: Number(form.get('amount')),
      invoice_date: String(form.get('invoice_date')),
      note: String(form.get('note')),
      user_id: isAdmin && type === 'in' ? user?.id : undefined,
    }
    setPending(true)
    setError('')
    try {
      const response = invoice
        ? await apiClient.api.invoices[':id'].$patch({ param: { id: invoice.id }, json })
        : await apiClient.api.invoices.$post({ json: { ...json, period_id: period.id } })
      if (response.ok) {
        onSaved()
        return
      }
      const message = await readError(response, 'Could not save the invoice.')
      const status: number = response.status
      if (status === 409 || status === 404) onConflict(message)
      else setError(message)
    } catch {
      setError('Could not save the invoice. Please try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="invoice-form-title" onCancel={event => {
      event.preventDefault()
      if (!pending) onClose()
    }} {...stylex.props(styles.dialog)}>
      <h2 id="invoice-form-title" {...stylex.props(styles.dialogTitle)}>{invoice ? 'Edit invoice' : 'Create invoice'}</h2>
      <form onSubmit={submit} aria-busy={pending} {...stylex.props(styles.form)}>
        <label {...stylex.props(styles.label)}>Type
          <Select value={type} onChange={event => setType(event.target.value === 'out' ? 'out' : 'in')}>
            <option value="in">Income</option>
            <option value="out">Expense</option>
          </Select>
        </label>
        <label {...stylex.props(styles.label)}>Amount
          <Input name="amount" type="number" required min={1} max={Number.MAX_SAFE_INTEGER} step={1}
            defaultValue={invoice?.amount} />
        </label>
        <label {...stylex.props(styles.label)}>Invoice date
          <Input name="invoice_date" type="date" required min={calendarDate(period.start_at)} max={today}
            defaultValue={invoice?.invoice_date ?? today} />
        </label>
        <label {...stylex.props(styles.label)}>Note (optional)
          <Textarea name="note" rows={3} maxLength={1000} defaultValue={invoice?.note ?? ''} />
        </label>
        {isAdmin && type === 'in' && <IncomeUserPicker selected={user} onSelect={setUser} />}
        {error && <p role="alert" {...stylex.props(styles.error)}>{error}</p>}
        <div {...stylex.props(styles.actions)}>
          <Button disabled={pending} onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={pending} primary>
            {pending ? 'Saving…' : 'Save invoice'}
          </Button>
        </div>
      </form>
    </dialog>
  )
}
