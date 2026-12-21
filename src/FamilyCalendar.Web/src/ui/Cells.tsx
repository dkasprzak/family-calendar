import { useId, useLayoutEffect, useRef, type ComponentProps, type ReactNode } from 'react'
import { FieldError } from './Form'

/** A grey block of fields that belong together, one per row. */
export const Cells = ({ children }: { children: ReactNode }) => <div className="cells">{children}</div>

type CellProps<Element extends 'input' | 'textarea'> = Omit<ComponentProps<Element>, 'onChange'> & {
  label: string
  error?: string | undefined
  onChange: (value: string) => void
}

const problem = (id: string, error: string | undefined) => ({
  'aria-invalid': error ? true : undefined,
  'aria-describedby': error ? `${id}-error` : undefined,
})

/** Text under its label. */
export function TextCell({ label, error, onChange, ...input }: CellProps<'input'>) {
  const id = useId()
  return (
    <div className="cell text-cell">
      <label htmlFor={id}>{label}</label>
      <input {...input} {...problem(id, error)} id={id} onChange={(event) => onChange(event.target.value)} />
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  )
}

export function LongTextCell({ label, hint, onChange, ...textarea }: CellProps<'textarea'> & { hint: string }) {
  const id = useId()
  return (
    <div className="cell text-cell">
      <label htmlFor={id}>{label}</label>
      <textarea
        {...textarea}
        id={id}
        aria-describedby={`${id}-hint`}
        onChange={(event) => onChange(event.target.value)}
      />
      <p className="soft" id={`${id}-hint`}>
        {hint}
      </p>
    </div>
  )
}

type PickerCellProps = Omit<CellProps<'input'>, 'value' | 'defaultValue' | 'type'> & {
  type: 'time' | 'date'
  /** "10:00" or "2026-12-27", or empty. */
  value: string
  /** Stands where the value would be; phones would show "--:--" or, like the iPhone, nothing. */
  whenEmpty: string
}

/** An hour or a day opposite its label; a tap anywhere in the row opens the phone's own picker. */
export function PickerCell({ label, whenEmpty, value, error, onChange, ...input }: PickerCellProps) {
  const id = useId()
  const cell = useRef<HTMLDivElement>(null)
  // Not a controlled input: React would keep the current hour in the HTML attribute, and that is what "Reset"
  // in the iPhone picker brings back, so the button would do nothing.
  useLayoutEffect(() => {
    const field = cell.current?.querySelector('input')
    if (field && field.value !== value) field.value = value
  }, [value])

  return (
    <div className="cell time-cell" ref={cell}>
      <label htmlFor={id}>{label}</label>
      <input
        {...input}
        {...problem(id, error)}
        {...(!error && !value && { 'aria-describedby': `${id}-empty` })}
        id={id}
        onChange={(event) => onChange(event.target.value)}
      />
      {!value && (
        <span id={`${id}-empty`} aria-hidden>
          {whenEmpty}
        </span>
      )}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  )
}
