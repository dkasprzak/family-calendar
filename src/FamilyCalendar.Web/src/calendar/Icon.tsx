const shapes = {
  previous: 'M14.5 6 8.5 12l6 6',
  next: 'm9.5 6 6 6-6 6',
  plus: 'M12 5v14M5 12h14',
}

export const Icon = ({ shape }: { shape: keyof typeof shapes }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden>
    <path d={shapes[shape]} />
  </svg>
)
