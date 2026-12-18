import { useEffect } from 'react'

export const FONT_SIZES = [['Mała', 0.875], ['Standardowa', 1], ['Duża', 1.2], ['Bardzo duża', 1.45]] as const

type Props = {
  variants: { key: string; name: string }[]
  current: string
  onChange: (key: string) => void
  font: number
  onFont: (i: number) => void
}

export function PrototypeSwitcher({ variants, current, onChange, font, onFont }: Props) {
  const i = variants.findIndex(v => v.key === current)
  const go = (step: number) => onChange(variants[(i + step + variants.length) % variants.length].key)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) return
      if (e.key === 'ArrowLeft') go(-1)
      if (e.key === 'ArrowRight') go(1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!import.meta.env.DEV) return null
  return (
    <nav className="proto-bar" aria-label="Przełącznik prototypu">
      <button onClick={() => go(-1)} aria-label="Poprzedni wariant">◀</button>
      <span>{current}: {variants[i].name}</span>
      <button onClick={() => go(1)} aria-label="Następny wariant">▶</button>
      <button className="proto-font" onClick={() => onFont((font + 1) % FONT_SIZES.length)}>
        Tekst: {FONT_SIZES[font][0]}
      </button>
    </nav>
  )
}
