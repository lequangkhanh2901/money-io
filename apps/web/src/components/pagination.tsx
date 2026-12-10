import * as stylex from '@stylexjs/stylex'
import { styles } from '../features/management-styles'
import { Button } from './form-controls'

export function Pagination({ label, itemName, page, pageSize, total, disabled, onPageChange }: {
  label: string
  itemName: string
  page: number
  pageSize: number
  total: number
  disabled?: boolean
  onPageChange(page: number): void
}) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  return (
    <nav aria-label={label} {...stylex.props(styles.pagination)}>
      <span>{total} {itemName}</span>
      <div {...stylex.props(styles.actions)}>
        <Button disabled={disabled || page <= 1} onClick={() => onPageChange(page - 1)}>Previous</Button>
        <span>Page {page} of {pageCount}</span>
        <Button disabled={disabled || page >= pageCount} onClick={() => onPageChange(page + 1)}>Next</Button>
      </div>
    </nav>
  )
}
