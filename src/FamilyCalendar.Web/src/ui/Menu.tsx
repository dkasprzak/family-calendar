import { Fragment, useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { Icon, type IconShape } from './Icon'

export type MenuItem = {
  label: string
  icon: IconShape
  /** Takes something away: it stands last, below a line, in red. */
  isDestructive?: boolean
  onSelect: () => void
}

type Props = {
  /** Says what the menu is about to someone who cannot see it, e.g. "Więcej: Zosia". */
  label: string
  items: MenuItem[]
  /** The button that opens the menu, for whoever needs to put the focus back on it. */
  ref?: RefObject<HTMLButtonElement | null>
}

/** Three dots that open a short list of actions below them. */
export function Menu({ label, items, ref }: Props) {
  const own = useRef<HTMLButtonElement>(null)
  const button = ref ?? own
  const list = useRef<HTMLDivElement>(null)
  const id = useId()
  const [isOpen, setIsOpen] = useState(false)

  const close = ({ refocus }: { refocus: boolean }) => {
    setIsOpen(false)
    if (refocus) button.current?.focus()
  }

  useEffect(() => {
    if (!isOpen) return
    list.current?.querySelector('button')?.focus()
    // A tap anywhere else closes the menu, as on the phone's own menus.
    const closeOutside = (event: PointerEvent) => {
      const target = event.target as Node
      if (!list.current?.contains(target) && !button.current?.contains(target)) setIsOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [isOpen, button])

  const handleKeyDown = (event: KeyboardEvent) => {
    const options = [...(list.current?.querySelectorAll('button') ?? [])]
    const at = options.indexOf(document.activeElement as HTMLButtonElement)
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (event.key === 'Escape') {
      event.preventDefault()
      close({ refocus: true })
    } else if (event.key === 'Tab') {
      close({ refocus: false })
    } else if (step) {
      event.preventDefault()
      options[(at + step + options.length) % options.length]?.focus()
    }
  }

  return (
    <div className="menu">
      <button
        ref={button}
        type="button"
        className="button button-text menu-button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? id : undefined}
        onClick={() => setIsOpen(!isOpen)}
      >
        <Icon shape="more" />
      </button>
      {isOpen && (
        <div ref={list} id={id} role="menu" aria-label={label} className="menu-list" onKeyDown={handleKeyDown}>
          {items.map((item) => (
            <Fragment key={item.label}>
              {item.isDestructive && <div role="separator" className="menu-separator" />}
              <button
                type="button"
                role="menuitem"
                tabIndex={-1}
                className={item.isDestructive ? 'destructive' : undefined}
                onClick={() => {
                  close({ refocus: true })
                  item.onSelect()
                }}
              >
                <Icon shape={item.icon} />
                {item.label}
              </button>
            </Fragment>
          ))}
        </div>
      )}
    </div>
  )
}
