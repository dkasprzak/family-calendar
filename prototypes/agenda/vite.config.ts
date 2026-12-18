import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// host: true exposes the prototype on the LAN so it can be tried on a real phone.
export default defineConfig({
  plugins: [react()],
  server: { host: true, port: 5199, strictPort: true },
})
