import * as stylex from '@stylexjs/stylex'
import type { ComponentProps } from 'react'
import { styles } from '../features/management-styles'

export function Button({ primary, type = 'button', ...props }: ComponentProps<'button'> & { primary?: boolean }) {
  return <button {...props} type={type} {...stylex.props(styles.button, primary && styles.primary)} />
}

export function Input({ toolbarSearch, ...props }: ComponentProps<'input'> & { toolbarSearch?: boolean }) {
  return <input {...props} {...stylex.props(styles.field, toolbarSearch && styles.search)} />
}

export function Select(props: ComponentProps<'select'>) {
  return <select {...props} {...stylex.props(styles.field)} />
}

export function Textarea(props: ComponentProps<'textarea'>) {
  return <textarea {...props} {...stylex.props(styles.field)} />
}
