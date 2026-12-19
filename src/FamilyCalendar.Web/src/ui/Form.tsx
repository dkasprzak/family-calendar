import { useEffect, useId, useRef, type ComponentProps, type ReactNode } from 'react'

type FormProps = {
  /** A new object after every failed attempt moves the focus to the first wrong field. */
  errors: object
  busy: boolean
  onSubmit: () => void
  children: ReactNode
}

export function Form({ errors, busy, onSubmit, children }: FormProps) {
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    form.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus()
  }, [errors])

  return (
    <form
      ref={form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        if (!busy) onSubmit()
      }}
    >
      {children}
    </form>
  )
}

type FieldProps = Omit<ComponentProps<'input'>, 'onChange'> & {
  label: string
  error?: string | undefined
  onChange: (value: string) => void
}

export function Field({ label, error, onChange, ...input }: FieldProps) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        {...input}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  )
}

type TextAreaProps = Omit<ComponentProps<'textarea'>, 'onChange'> & {
  label: string
  hint: string
  onChange: (value: string) => void
}

export function TextArea({ label, hint, onChange, ...textarea }: TextAreaProps) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <p className="soft" id={`${id}-hint`}>
        {hint}
      </p>
      <textarea
        {...textarea}
        id={id}
        aria-describedby={`${id}-hint`}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}

type CheckboxProps = {
  checked: boolean
  error?: string | undefined
  onChange: (checked: boolean) => void
  children: ReactNode
}

export function Checkbox({ checked, error, onChange, children }: CheckboxProps) {
  const id = useId()
  return (
    <div className="checkbox">
      <label>
        <input
          type="checkbox"
          checked={checked}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span>{children}</span>
      </label>
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  )
}

function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p className="error" id={id}>
      {children}
    </p>
  )
}

/** A failure that no single field is to blame for. */
export function FormError({ children }: { children: ReactNode }) {
  return (
    <p className="error" role="alert">
      {children}
    </p>
  )
}
