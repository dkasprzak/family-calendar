import { useEffect, useRef, type ReactNode } from 'react'

/** A step before the Calendar: one heading and what to do about it. */
export function Screen({ title, children }: { title: string; children: ReactNode }) {
  const main = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)

  // Tells a screen reader that the step has changed, unless a field has already taken the focus.
  useEffect(() => {
    if (!main.current?.contains(document.activeElement)) heading.current?.focus()
  }, [])

  return (
    <main className="screen" ref={main}>
      <h1 ref={heading} tabIndex={-1}>
        {title}
      </h1>
      {children}
    </main>
  )
}
