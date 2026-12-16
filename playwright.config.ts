import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  use: {
    baseURL: 'http://127.0.0.1:4287',
    viewport: {width: 1280, height: 800},
    channel: process.env.PW_CHANNEL || undefined,
    launchOptions: { executablePath: process.env.PW_EXECUTABLE },
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run build && npm run preview -- --port 4287 --strictPort --host 127.0.0.1',
    url: 'http://127.0.0.1:4287',
    reuseExistingServer: !process.env.CI,
  },
})
