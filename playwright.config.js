import { defineConfig } from '@playwright/test'

const baseURL = process.env.QR_BASE_URL || 'http://127.0.0.1:4186'

export default defineConfig({
  testDir: './tests',
  use: { baseURL, locale: 'en-US' },
  webServer: process.env.QR_BASE_URL ? undefined : {
    command: 'vite preview --host 127.0.0.1 --port 4186 --strictPort',
    url: baseURL,
  },
})
