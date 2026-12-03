import { defineConfig, devices } from '@playwright/test'

/**
 * End-to-end tests against the real Django API and PostgreSQL database.
 *
 * Global setup re-seeds the demo data (seed_demo --reset), so the run starts
 * from a known state. Tests share one database, so they run one at a time.
 *
 * Playwright starts its own servers on ports 8001/5174 (Django, and the
 * production build via `vite preview`) so your dev servers are untouched. Only there is the login rate limit raised (the suite signs in
 * ~30 times a minute); the limit itself is covered by the backend tests.
 */
export default defineConfig({
  testDir: './e2e',
  outputDir: './e2e/.output',
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { outputFolder: './e2e/.report', open: 'never' }]],
  use: {
    baseURL: 'http://localhost:5174',
    // Campus time zone, the same zone the server uses for curfew rules.
    timezoneId: 'Asia/Karachi',
    locale: 'en-GB',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: '.venv/bin/python manage.py runserver 127.0.0.1:8001 --noreload',
      cwd: '../backend',
      url: 'http://127.0.0.1:8001/api/health/',
      env: {
        DJANGO_LOGIN_RATE: '300/min',
        DJANGO_CSRF_TRUSTED_ORIGINS: 'http://localhost:5174',
      },
      reuseExistingServer: false,
      stdout: 'ignore',
      timeout: 60_000,
    },
    {
      // The real production bundle, served by `vite preview` (same /api proxy).
      command: 'npm run build && npx vite preview --port 5174 --strictPort',
      url: 'http://localhost:5174',
      env: { VITE_DEV_BACKEND_URL: 'http://127.0.0.1:8001' },
      reuseExistingServer: false,
      stdout: 'ignore',
      timeout: 180_000,
    },
  ],
})
