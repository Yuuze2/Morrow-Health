import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  forbidOnly: true,
  outputDir: 'test-results/playwright',
  reporter: process.env.SUITE_REPORT
    ? [['list'], ['json', { outputFile: process.env.SUITE_REPORT }]]
    : 'list',
  use: {
    baseURL: process.env.APP_ORIGIN,
    channel: process.env.CHROME_CHANNEL,
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
})
