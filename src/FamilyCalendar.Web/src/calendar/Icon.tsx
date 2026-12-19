const shapes = {
  previous: 'M14.5 6 8.5 12l6 6',
  next: 'm9.5 6 6 6-6 6',
  plus: 'M12 5v14M5 12h14',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13M15.5 15.5 20 20',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6M18.5 14.5a6.5 6.5 0 0 1 3 5.5',
}

export const Icon = ({ shape }: { shape: keyof typeof shapes }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden>
    <path d={shapes[shape]} />
  </svg>
)
