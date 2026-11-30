import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 45_000,
  use: {
    baseURL: 'http://127.0.0.1:4178',
    channel: process.env.PLAYWRIGHT_BROWSER_CHANNEL || undefined,
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 4178 --strictPort',
    url: 'http://127.0.0.1:4178',
    env: {
      VITE_CONVEX_URL: 'https://catalogue.example.invalid',
      VITE_WHATSAPP_NUMBER: '12025550123',
      VITE_CONTACT_MOBILE: '12025550124',
      VITE_CONTACT_EMAIL: 'contact@example.invalid',
    },
  },
})
