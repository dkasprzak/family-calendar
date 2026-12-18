import type { ComponentProps } from 'react'

type Props = ComponentProps<'button'> & {
  kind?: 'filled' | 'text'
  /** Waiting for the API: says so and ignores further taps. */
  busy?: boolean
}

export function Button({ kind = 'filled', busy = false, type = 'button', onClick, children, ...rest }: Props) {
  return (
    <button
      {...rest}
      type={type}
      className={`button button-${kind}`}
      aria-disabled={busy || undefined}
      onClick={(event) => (busy ? event.preventDefault() : onClick?.(event))}
    >
      {busy ? 'Chwileczkę…' : children}
    </button>
  )
}
