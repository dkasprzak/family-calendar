import '@fontsource-variable/roboto'
import { QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { App } from './App'
import { createQueryClient } from './me'
import './styles.css'

export function AppRoot() {
  const [client] = useState(createQueryClient)
  return (
    <QueryClientProvider client={client}>
      <App />
    </QueryClientProvider>
  )
}
