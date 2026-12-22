import { useRef } from 'react'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'

/** Always in reach at the top of the Calendar; searches while somebody types. */
export function SearchBar({ text, onChange }: { text: string; onChange: (text: string) => void }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <form
      className="search"
      role="search"
      onSubmit={(event) => {
        event.preventDefault()
        // The results are already there; only the phone's keyboard covers them.
        input.current?.blur()
      }}
    >
      <label>
        <Icon shape="search" />
        <input
          ref={input}
          type="search"
          aria-label="Szukaj"
          placeholder="Szukaj, np. lekarz"
          enterKeyHint="search"
          autoComplete="off"
          value={text}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
      {text && (
        <Button
          kind="text"
          onClick={() => {
            onChange('')
            input.current?.focus()
          }}
        >
          Wyczyść
        </Button>
      )}
    </form>
  )
}
