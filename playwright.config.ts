import { defineConfig, devices } from '@playwright/test';

// End-to-end tests against a mocked API (e2e/mock-api.ts). The app runs in the `e2e` Vite mode, which swaps Auth0 for
// a test login; production builds never contain it.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  retries: 0,
  use: { baseURL: 'http://localhost:5174', locale: 'pl-PL', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'pnpm exec vite --mode e2e --port 5174 --strictPort',
    url: 'http://localhost:5174',
    reuseExistingServer: true,
    // The mocked API answers relative paths; a developer's .env must not send the app elsewhere (process env wins in Vite).
    env: { VITE_API_BASE_URL: '' },
  },
});
