import { defineConfig, devices } from '@playwright/test'

const port = 4175
const prefix = '/pathophysiology-study/'
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  timeout: 45_000,
  fullyParallel: true,
  workers: 3,
  use: {
    ...devices['Desktop Chrome'], baseURL: `http://127.0.0.1:${port}${prefix}`, colorScheme: 'light', reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `npm run preview -- --host 127.0.0.1 --port ${port} --strictPort --base ${prefix}`,
    url: `http://127.0.0.1:${port}${prefix}`,
    reuseExistingServer: false,
  },
})
