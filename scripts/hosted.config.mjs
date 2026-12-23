import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: '../tests/browser',
  testMatch: 'journey.spec.ts',
  timeout: 180000,
  expect: { timeout: 25000 },
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'https://morrow-health-yuuze2.wayback654.chatgpt.site',
    actionTimeout: 30000,
    navigationTimeout: 40000,
    screenshot: 'only-on-failure',
    trace: 'off',
    video: 'off',
  },
})
