import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  forbidOnly: true,
  reporter: 'list',
  use: {
    baseURL: process.env.APP_ORIGIN,
    channel: process.env.CHROME_CHANNEL,
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
})
