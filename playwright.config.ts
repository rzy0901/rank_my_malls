import { defineConfig } from '@playwright/test'
const baseURL = process.env.TEST_URL || 'http://127.0.0.1:5173/'
export default defineConfig({
  testDir: './tests',
  testMatch: /.*\.spec\.ts/,
  timeout: 100000,
  workers: 1,
  use: {
    baseURL,
    viewport: { width: 1366, height: 850 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
  },
  webServer: process.env.TEST_URL
    ? undefined
    : {
        command: 'npm run dev -- --host 127.0.0.1 --port 5173 --strictPort',
        url: baseURL,
        reuseExistingServer: true,
      },
})
