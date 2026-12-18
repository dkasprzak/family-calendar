import react from '@vitejs/plugin-react'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  // Holds the service worker that stands in for the API; it must never ship with the app.
  publicDir: 'test/public',
  test: {
    include: ['test/**/*.test.tsx'],
    setupFiles: ['test/setup.ts'],
    testTimeout: 10_000,
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      viewport: { width: 360, height: 740 },
      instances: [{ browser: 'chromium' }],
    },
  },
})
